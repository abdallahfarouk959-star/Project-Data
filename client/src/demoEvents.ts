const listeners = new Set<() => void>();
let revision = 0;
export function subscribeDemo(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }
export function demoRevision() { return revision; }
export function changed() { revision++; for (const listener of listeners) listener(); }
