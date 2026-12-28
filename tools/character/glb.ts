/** Writes a binary glTF 2.0 file: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html */
const TYPES = { 1: 'SCALAR', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4' } as const;
const COMPONENT = new Map<unknown, number>([
  [Int8Array, 5120],
  [Int16Array, 5122],
  [Uint8Array, 5121],
  [Uint16Array, 5123],
  [Float32Array, 5126],
]);
type Numbers = Int8Array | Int16Array | Uint8Array | Uint16Array | Float32Array;

export class Buffers {
  readonly accessors: object[] = [];
  readonly bufferViews: object[] = [];
  private readonly chunks: Uint8Array[] = [];
  private length = 0;

  /** size: numbers per entry. Returns the accessor's index. */
  add(
    data: Numbers,
    size: keyof typeof TYPES,
    o: { target?: number; normalized?: boolean; bounds?: boolean } = {},
  ): number {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4);
    padded.set(bytes);
    this.bufferViews.push({
      buffer: 0,
      byteOffset: this.length,
      byteLength: bytes.length,
      ...(o.target && { target: o.target }),
    });
    this.chunks.push(padded);
    this.length += padded.length;
    const limit = (pick: (...v: number[]) => number) =>
      Array.from({ length: size }, (_, c) => {
        let best = data[c];
        for (let i = c; i < data.length; i += size) best = pick(best, data[i]);
        return best;
      });
    this.accessors.push({
      bufferView: this.bufferViews.length - 1,
      componentType: COMPONENT.get(data.constructor),
      count: data.length / size,
      type: TYPES[size],
      ...(o.normalized && { normalized: true }),
      ...(o.bounds && { min: limit(Math.min), max: limit(Math.max) }),
    });
    return this.accessors.length - 1;
  }

  /** json: everything but the buffers. */
  pack(json: object): Uint8Array {
    const { accessors, bufferViews, length } = this;
    let text = new TextEncoder().encode(
      JSON.stringify({ ...json, accessors, bufferViews, buffers: [{ byteLength: length }] }),
    );
    const spaces = (4 - (text.length % 4)) % 4;
    if (spaces) text = new Uint8Array([...text, ...new Array<number>(spaces).fill(0x20)]);
    const total = 12 + 8 + text.length + 8 + length;
    const out = new Uint8Array(total);
    const view = new DataView(out.buffer);
    [0x46546c67, 2, total, text.length, 0x4e4f534a].forEach((v, i) => view.setUint32(i * 4, v, true));
    out.set(text, 20);
    let at = 20 + text.length;
    view.setUint32(at, length, true);
    view.setUint32(at + 4, 0x004e4942, true);
    at += 8;
    for (const chunk of this.chunks) {
      out.set(chunk, at);
      at += chunk.length;
    }
    return out;
  }
}
