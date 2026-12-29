import type * as THREE from 'three';
import { disposeTree } from '../core/disposeTree';
import type { CharacterKind } from './cast';
import type { Figure } from './Figure';
import { Person } from './Person';
import { simpleFigure } from './simpleFigure';

/** Lends out people and takes them back, so a new face never costs a new model for long. */
export class PersonPool {
  private readonly idle = new Map<CharacterKind, Person[]>();
  private readonly everybody: Person[] = [];
  /** Kinds that look other than the simple figure. */
  private readonly looks = new Map<CharacterKind, () => Figure>();
  private readonly hidden = new Set<CharacterKind>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly shadows: boolean,
  ) {}

  borrow(kind: CharacterKind): Person {
    const person = this.idle.get(kind)?.pop() ?? this.make(kind);
    person.refresh();
    person.hidden = this.hidden.has(kind);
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

  /** Changes the looks of everybody of a kind, also of those who are out on the street. */
  dress(kind: CharacterKind, look: () => Figure): void {
    // All of them first: when one fails, nobody has changed.
    const changes = this.all(kind).map((person) => ({ person, figure: look() }));
    this.looks.set(kind, look);
    this.hidden.delete(kind);
    for (const { person, figure } of changes) person.wear(figure);
  }

  /** Keeps a kind out of the picture until its looks are known. */
  hide(kind: CharacterKind, hidden: boolean): void {
    if (hidden) this.hidden.add(kind);
    else this.hidden.delete(kind);
    for (const person of this.all(kind)) person.hidden = hidden;
  }

  dispose(): void {
    for (const person of this.everybody) {
      // Those who wait for their next part are not in the scene, so nobody else would free them.
      disposeTree(person.root);
      person.dispose();
    }
  }

  private all(kind: CharacterKind): Person[] {
    return this.everybody.filter((person) => person.kind === kind);
  }

  private make(kind: CharacterKind): Person {
    const person = new Person(kind, this.looks.get(kind)?.() ?? simpleFigure(kind, this.shadows));
    person.hidden = this.hidden.has(kind);
    this.everybody.push(person);
    return person;
  }
}
