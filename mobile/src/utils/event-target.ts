// terrastamp has classes that extend EventTarget. React Native provides it, but a missing one would
// crash the app at launch, so make sure there is something to extend.
const g = globalThis as Record<string, unknown>;
g.EventTarget ??= class { addEventListener() {} removeEventListener() {} dispatchEvent() { return true; } };
export {};
