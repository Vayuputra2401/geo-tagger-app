// Browser preview only. The app ships for iOS and Android.
export const kv = {
  get: (key: string) => localStorage.getItem(key),
  set: (key: string, value: string) => { localStorage.setItem(key, value); },
  remove: (key: string) => { localStorage.removeItem(key); },
  keys: () => Object.keys(localStorage)
};
