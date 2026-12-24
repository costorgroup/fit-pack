import { parsePlanIntent, planIntentQuery, type TPlanIntent } from '@fitpack/contracts';

const STORAGE_KEY = 'fp-plan-choice';
const MAX_AGE_MS = 7 * 86_400_000;

/**
 * The package picked on the website. Kept in this browser from the sign-up link until the package
 * step is saved, because the e-mail confirmation and login come in between (ADR 043).
 */
export const savePlanIntent = (query: { get: (key: string) => string | null }) => {
  const intent = parsePlanIntent(query);
  if (!intent) return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ choice: planIntentQuery(intent), at: Date.now() }),
    );
  } catch {
    // Without storage the customer simply answers the questions.
  }
};

export const readPlanIntent = (): TPlanIntent | null => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as {
      choice?: string;
      at?: number;
    } | null;
    if (!saved?.choice || !saved.at || Date.now() - saved.at > MAX_AGE_MS) {
      clearPlanIntent();
      return null;
    }
    return parsePlanIntent(new URLSearchParams(saved.choice));
  } catch {
    return null;
  }
};

export const clearPlanIntent = () => {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored.
  }
};
