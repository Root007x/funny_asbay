import * as THREE from 'three';
import { inkMat, skinMat } from '../../characters/materials';
import type { Parts } from '../../characters/shapes';
import { paintPanel, penOf, type PanelStyle } from '../../world/paint';
import type { PaintedFace, Prop, PropName, PropParts } from './types';

export interface FaceStyle extends PanelStyle {
  /** Height of the canvas in pixels. */
  px?: number;
  /** Tilt back. */
  rx?: number;
}

/** What the props are made with. */
export interface PropKit {
  /** Adds a solid shape, with its dark outline unless ink is false. */
  solid: (shape: Parts | THREE.BufferGeometry, parent: THREE.Object3D, ink?: boolean) => THREE.Mesh;
  /** Adds a point that things can turn around. */
  joint: (parent: THREE.Object3D, x?: number, y?: number, z?: number) => THREE.Group;
  /** Adds a flat painted face whose words can change. */
  face: (
    parent: THREE.Object3D,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    style?: FaceStyle,
  ) => PaintedFace;
  /** Builds a shape the first time and shares it after that. */
  once: (key: string, build: () => Parts) => THREE.BufferGeometry;
  /** Puts `count` of a prop in stock. */
  make: <K extends PropName>(
    name: K,
    count: number,
    build: (parts: PropParts[K], body: THREE.Group, index: number) => void,
  ) => void;
}

/** Every prop, built once at the start and hidden until an event borrows it. */
export class PropStock {
  readonly kit: PropKit;
  private readonly stock = new Map<PropName, Prop[]>();
  private readonly faces: PaintedFace[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly shadows: boolean,
  ) {
    this.kit = this.createKit();
  }

  take<K extends PropName>(name: K): Prop<K> {
    const prop = this.stock.get(name)?.find((p) => !p.busy) as Prop<K> | undefined;
    if (!prop) throw new Error(`There is no free ${name}.`);
    prop.busy = true;
    prop.group.visible = true;
    prop.body.position.set(0, 0, 0);
    prop.body.rotation.set(0, 0, 0);
    prop.body.scale.setScalar(1);
    return prop;
  }

  give(prop: Prop): void {
    prop.busy = false;
    prop.group.visible = false;
  }

  /** Paints every face again, once the game's own Bengali font has loaded. */
  repaint(): void {
    for (const face of this.faces) face.repaint();
  }

  get borrowed(): PropName[] {
    return [...this.stock.values()].flat().flatMap((p) => (p.busy ? [p.name] : []));
  }

  private createKit(): PropKit {
    const { scene, shadows, stock, faces } = this;
    const shared = new Map<string, THREE.BufferGeometry>();

    const joint: PropKit['joint'] = (parent, x = 0, y = 0, z = 0) => {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      parent.add(group);
      return group;
    };

    return {
      joint,
      solid(shape, parent, ink = true) {
        const geometry = shape instanceof THREE.BufferGeometry ? shape : shape.build();
        const mesh = new THREE.Mesh(geometry, skinMat);
        mesh.castShadow = shadows;
        mesh.renderOrder = 2;
        parent.add(mesh);
        if (ink) {
          const outline = new THREE.Mesh(geometry, inkMat);
          outline.renderOrder = 2;
          parent.add(outline);
        }
        return mesh;
      },
      face(parent, w, h, x, y, z, style = {}) {
        const canvas = document.createElement('canvas');
        canvas.height = style.px ?? 96;
        canvas.width = Math.round((canvas.height * w) / h);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
        mesh.position.set(x, y, z);
        mesh.rotation.x = style.rx ?? 0;
        mesh.renderOrder = 2;
        parent.add(mesh);

        let shown = '';
        let last: PanelStyle = {};
        const paint = () => {
          paintPanel(penOf(canvas), canvas.width, canvas.height, { flowers: false, ...style, ...last });
          texture.needsUpdate = true;
        };
        const face: PaintedFace = {
          mesh,
          write(words, more = {}) {
            const key = words + (more.bg ?? '');
            if (key === shown) return;
            shown = key;
            last = { ...more, words };
            paint();
          },
          repaint: paint,
        };
        last = { words: style.words ?? '' };
        shown = last.words ?? '';
        paint();
        faces.push(face);
        return face;
      },
      once(key, build) {
        const known = shared.get(key);
        if (known) return known;
        const geometry = build().build();
        shared.set(key, geometry);
        return geometry;
      },
      make(name, count, build) {
        const props: Prop[] = [];
        for (let i = 0; i < count; i++) {
          const group = new THREE.Group();
          const body = joint(group);
          group.visible = false;
          // Filled in by build, which must set every part its type names.
          const parts = {} as PropParts[typeof name];
          build(parts, body, i);
          scene.add(group);
          props.push({ name, group, body, parts, busy: false });
        }
        stock.set(name, props);
      },
    };
  }
}
