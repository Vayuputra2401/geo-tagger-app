import { useSyncExternalStore } from 'react';

/** A value that lives outside React and re-renders whoever reads it. */
export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const get = () => value;
  const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
  return {
    get,
    set(next: T) { value = next; listeners.forEach(fn => fn()); },
    use: () => useSyncExternalStore(subscribe, get, get)
  };
}
