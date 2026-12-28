import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { InterfaceLayout } from '../game/Game';
import { useGame } from './useGame';

/** Tells the game where an element is, so that speech bubbles keep clear of it. */
export function useLayoutReport<K extends keyof InterfaceLayout, E extends HTMLElement>(
  key: K,
  ref: RefObject<E | null>,
  measure: (element: E) => InterfaceLayout[K],
): void {
  const { layout } = useGame();
  const report = useRef(() => {});

  // After every render, since new words can change the size.
  useLayoutEffect(() => {
    report.current = () => {
      if (ref.current) layout[key] = measure(ref.current);
    };
    report.current();
  });

  useEffect(() => {
    const element = ref.current;
    const update = () => report.current();
    const observer = new ResizeObserver(update);
    if (element) observer.observe(element);
    addEventListener('resize', update);
    return () => {
      observer.disconnect();
      removeEventListener('resize', update);
      Object.assign(layout, { [key]: null });
    };
  }, [key, layout, ref]);
}
