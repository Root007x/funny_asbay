import * as THREE from 'three';
import type { Person } from '../characters/Person';
import type { GameContext } from '../core/context';
import { SHOW_LENS } from '../core/Stage';
import { LEADERS } from '../dialogue/leaders';
import type { Speaker } from '../effects/SpeechBubbles';
import { FONT_FAMILY } from '../world/fonts';
import type { GameScene } from './types';

/** The studio floats high over the street, out of everybody's sight. */
const HIGH = 60;
/** Seconds before the first line, between lines, and after the last; and the longest a clip is waited for. */
const FIRST_AFTER = 0.7;
const BREATH = 0.5;
const LAST_AFTER = 0.9;
const PATIENCE = 2.5;

function backdrop(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const g = canvas.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#12245c');
  sky.addColorStop(1, '#3a1150');
  g.fillStyle = sky;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.strokeStyle = 'rgb(255 255 255 / 12%)';
  g.lineWidth = 3;
  for (let r = 90; r < 620; r += 70) {
    g.beginPath();
    g.arc(512, 330, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = 'rgb(255 255 255 / 30%)';
  g.font = `800 46px "${FONT_FAMILY}", sans-serif`;
  g.textAlign = 'center';
  for (let y = 80; y < canvas.height; y += 150) for (const x of [296, 728]) g.fillText('গুজব টিভি ২৪', x, y);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A wall with the channel's name, a desk and its microphones. */
function studio(): THREE.Group {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const paint = (color: string) => new THREE.MeshLambertMaterial({ color });
  add(new THREE.PlaneGeometry(15, 9.4), new THREE.MeshBasicMaterial({ map: backdrop() }), 0, 2, -2.4);
  add(new THREE.BoxGeometry(3.6, 0.86, 0.7), paint('#8c1c33'), 0, 0.43, 0.85);
  add(new THREE.BoxGeometry(3.8, 0.12, 0.9), paint('#f4d35e'), 0, 0.92, 0.85);
  for (const [x, color] of [
    [-0.55, '#e63946'],
    [0.05, '#2a9d8f'],
    [0.6, '#f4a261'],
  ] as const) {
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), paint('#22222a'), x, 1.09, 1.05);
    add(new THREE.BoxGeometry(0.17, 0.17, 0.17), paint(color), x, 1.23, 1.05);
  }
  group.position.y = HIGH;
  return group;
}

/** Before the chase: she is on the television, saying that she is coming. */
export class IntroScene implements GameScene {
  private set: THREE.Group | null = null;
  private body: Person | null = null;
  private readonly speaker: Speaker = { kind: 'apa', bubble: null, mouth: new THREE.Vector3(0, HIGH + 2.4, 0) };
  private line = 0;
  private time = 0;
  private quiet = 0;

  constructor(private readonly game: GameContext) {}

  enter(): void {
    const { game } = this;
    game.reset();
    game.clearStreet();
    // The hero waits in the street below; the frame is never without him.
    game.player.enter({ x: 0, z: 0 }, 0);
    if (!this.set) {
      this.set = studio();
      game.stage.scene.add(this.set);
    }
    this.set.visible = true;
    const body = game.people.borrow('apa');
    body.root.position.set(0, HIGH, 0);
    body.root.rotation.y = 0;
    // The channel names her; the card over her head would only be in the way.
    body.root.traverse((o) => {
      if (o instanceof THREE.Sprite) o.visible = false;
    });
    body.play('orate', 0);
    body.mood('angry');
    this.body = body;
    this.line = 0;
    this.time = 0;
    this.quiet = FIRST_AFTER;
  }

  leave(): void {
    if (this.set) this.set.visible = false;
    if (this.body) {
      this.body.root.traverse((o) => {
        o.visible = o instanceof THREE.Sprite ? true : o.visible;
      });
      this.game.people.giveBack(this.body);
    }
    this.body = null;
    this.game.speech.stop();
  }

  update(dt: number): void {
    const { run, bubbles, speech, sound, input } = this.game;
    run.t += dt;
    this.time += dt;
    this.body?.update(dt);
    bubbles.step(dt);
    if (input.pressed('start')) {
      this.game.start();
      return;
    }
    if (speech.speaking(this.speaker)) return;
    this.quiet -= dt;
    if (this.quiet > 0) return;
    const words = LEADERS.tv.lines[this.line];
    if (!words) {
      this.game.start();
      return;
    }
    // The clip may still be on its way, right after the first press.
    if (!sound.muted && !sound.lineLength(words, 'apa') && this.time < PATIENCE) return;
    this.game.say(this.speaker, words, 2.2, { range: Infinity, unmarked: true });
    this.line++;
    this.quiet = this.line < LEADERS.tv.lines.length ? BREATH : LAST_AFTER;
  }

  aimCamera(): void {
    const { stage } = this.game;
    const { camera, sun } = stage;
    stage.setLens(SHOW_LENS.fov, SHOW_LENS.near);
    const head = HIGH + (this.body?.height ?? 2.4) - 0.6;
    camera.position.set(0, head, camera.aspect < 1 ? 8.2 : 5.4);
    camera.lookAt(0, head - 0.4, 0);
    sun.target.position.set(0, HIGH, 0);
  }

  dispose(): void {
    this.set?.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const { geometry, material } = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      geometry.dispose();
      material.map?.dispose();
      material.dispose();
    });
    this.set?.removeFromParent();
    this.set = null;
  }
}
