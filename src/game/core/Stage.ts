import * as THREE from 'three';

const SKY = '#ffd9a0';
/** The lens of the scenes that only show people: the title and the line-up. */
export const SHOW_LENS = { fov: 42, near: 0.5 } as const;
/** Frames measured before deciding whether the device is struggling. */
const SAMPLE_FRAMES = 90;
/** A mean frame slower than this many milliseconds asks for less work. */
const SLOW_FRAME = 23;

export interface StageOptions {
  cheap: boolean;
  touchDevice: boolean;
  /** Whether to lower the quality on slow devices. */
  adaptive: boolean;
}

/** The renderer, camera and lights, and how sharp they may be on this device. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(SHOW_LENS.fov, 1, SHOW_LENS.near, 130);
  readonly renderer: THREE.WebGLRenderer;
  readonly sun = new THREE.DirectionalLight('#ffe2ad', 2.5);
  readonly shadows: boolean;
  /** Pulls the camera back on tall screens. */
  wide = 1;

  private pixelRatio: number;
  private slowSum = 0;
  private slowCount = 0;

  constructor(
    container: HTMLElement,
    private readonly options: StageOptions,
  ) {
    const { cheap, touchDevice } = options;
    this.shadows = !cheap;
    this.renderer = new THREE.WebGLRenderer({ antialias: !cheap, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = this.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'game-canvas';
    container.append(this.renderer.domElement);

    this.scene.background = new THREE.Color(SKY);
    this.scene.fog = new THREE.Fog(SKY, 38, 85);
    this.scene.add(new THREE.HemisphereLight('#fff1d6', '#8a7fb5', 1.75));

    const { sun } = this;
    const mapSize = touchDevice ? 1024 : 2048;
    sun.castShadow = this.shadows;
    sun.shadow.mapSize.set(mapSize, mapSize);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -20, near: 1, far: 70 });
    this.scene.add(sun, sun.target);

    this.pixelRatio = cheap ? 0.5 : Math.min(devicePixelRatio || 1, touchDevice ? 1.6 : 2);
    this.resize();
    addEventListener('resize', this.resize);
  }

  readonly resize = () => {
    const { camera, renderer } = this;
    renderer.setPixelRatio(this.pixelRatio);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    this.wide = camera.aspect < 1 ? 1.25 + (1 - camera.aspect) * 0.35 : 1;
    camera.updateProjectionMatrix();
  };

  /** Sets the lens for a scene. fov: degrees from top to bottom; near: how close things may come. */
  setLens(fov: number, near: number): void {
    const { camera } = this;
    if (camera.fov === fov && camera.near === near) return;
    camera.fov = fov;
    camera.near = near;
    camera.updateProjectionMatrix();
  }

  /** Slow device: lower the resolution first, then drop the shadows. Looks only, never the rules. */
  noteFrame(ms: number): void {
    if (!this.options.adaptive || ms > 250) return;
    this.slowSum += ms;
    if (++this.slowCount < SAMPLE_FRAMES) return;
    const mean = this.slowSum / this.slowCount;
    this.slowSum = this.slowCount = 0;
    if (mean < SLOW_FRAME) return;
    if (this.pixelRatio > 1) this.setPixelRatio(Math.max(1, this.pixelRatio - 0.35));
    else if (this.sun.castShadow) this.sun.castShadow = false;
    else if (this.pixelRatio > 0.7) this.setPixelRatio(0.7);
  }

  render(): void {
    const { sun, camera } = this;
    sun.position.set(sun.target.position.x - 14, 26, sun.target.position.z + 13);
    camera.updateMatrixWorld();
    this.renderer.render(this.scene, camera);
  }

  dispose(): void {
    removeEventListener('resize', this.resize);
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = o as THREE.Mesh;
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) {
        if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
        m.dispose();
      }
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    });
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private setPixelRatio(ratio: number): void {
    this.pixelRatio = ratio;
    this.resize();
  }
}
