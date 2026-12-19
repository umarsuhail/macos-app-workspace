/** Undo and redo for the scene. Pure, so the store can keep it beside the scene. */

export type History<T> = { past: T[]; future: T[]; lastKey: string | null; lastAt: number };

const LIMIT = 100;
// Changes to the same setting this close together are one step, such as a slider drag.
const MERGE_MS = 1000;

export const emptyHistory = <T>(): History<T> => ({ past: [], future: [], lastKey: null, lastAt: 0 });

/** Records the value from before a change. `key` names what changed; null never merges. */
export function record<T>(history: History<T>, before: T, key: string | null, now: number): History<T> {
  if (key !== null && key === history.lastKey && now - history.lastAt < MERGE_MS) return { ...history, future: [], lastAt: now };
  return { past: [...history.past, before].slice(-LIMIT), future: [], lastKey: key, lastAt: now };
}

export function undo<T>(history: History<T>, current: T): { history: History<T>; value: T } | null {
  if (!history.past.length) return null;
  return { value: history.past.at(-1)!, history: { past: history.past.slice(0, -1), future: [current, ...history.future], lastKey: null, lastAt: 0 } };
}

export function redo<T>(history: History<T>, current: T): { history: History<T>; value: T } | null {
  if (!history.future.length) return null;
  return { value: history.future[0], history: { past: [...history.past, current].slice(-LIMIT), future: history.future.slice(1), lastKey: null, lastAt: 0 } };
}
