import AsyncStorage from '@react-native-async-storage/async-storage';

/** Header the API reads on household routes (ADR 019). */
export const PERSON_HEADER = 'x-fp-person';
const STORAGE_KEY = 'fp-active-person';

/**
 * Who the app is showing and editing: null = the signed-in customer, otherwise a household
 * member's id. Kept on the device; the server checks the customer manages that person.
 */
let activePerson: string | null = null;
const listeners = new Set<() => void>();

/** Loads the stored choice once at start (before the first household request). */
export const loadActivePerson = async () => {
  try {
    activePerson = await AsyncStorage.getItem(STORAGE_KEY);
  } catch {
    activePerson = null;
  }
  listeners.forEach((l) => l());
};

export const getActivePerson = () => activePerson;

export const setActivePerson = (id: string | null) => {
  activePerson = id;
  (id ? AsyncStorage.setItem(STORAGE_KEY, id) : AsyncStorage.removeItem(STORAGE_KEY)).catch(
    () => undefined,
  );
  listeners.forEach((l) => l());
};

export const subscribeActivePerson = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
