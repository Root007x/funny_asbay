import type * as THREE from 'three';
import type { CharacterKind } from './cast';
import { Person } from './Person';

/** Lends out people and takes them back, so a new face never costs a new model for long. */
export class PersonPool {
  private readonly idle = new Map<CharacterKind, Person[]>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly shadows: boolean,
  ) {}

  borrow(kind: CharacterKind): Person {
    const person = this.idle.get(kind)?.pop() ?? new Person(kind, this.shadows);
    person.refresh();
    this.scene.add(person.root);
    return person;
  }

  giveBack(person: Person): void {
    person.root.visible = false;
    this.scene.remove(person.root);
    const idle = this.idle.get(person.kind);
    if (idle) idle.push(person);
    else this.idle.set(person.kind, [person]);
  }
}
