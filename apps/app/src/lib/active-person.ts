/** Header the API reads on household routes (ADR 019). */
export const PERSON_HEADER = 'x-fp-person';
const STORAGE_KEY = 'fp-active-person';

/**
 * Who the app is showing and editing: null = the signed-in customer, otherwise a household
 * member's id. Kept per device; the server checks the customer manages that person.
 */
let activePerson: string | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  try {
    activePerson = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    activePerson = null;
  }
}

export const getActivePerson = () => activePerson;

export const setActivePerson = (id: string | null) => {
  activePerson = id;
  try {
    if (id) window.localStorage.setItem(STORAGE_KEY, id);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Still applies for this tab.
  }
  listeners.forEach((l) => l());
};

export const subscribeActivePerson = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
