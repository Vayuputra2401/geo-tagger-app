// Small synchronous key-value store on the phone.
import Storage from 'expo-sqlite/kv-store';

export const kv = {
  get: (key: string) => Storage.getItemSync(key),
  set: (key: string, value: string) => { Storage.setItemSync(key, value); },
  remove: (key: string) => { Storage.removeItemSync(key); },
  keys: () => Storage.getAllKeysSync()
};
