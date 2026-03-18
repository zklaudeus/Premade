/**
 * Strips undefined values from an object before writing to Firestore.
 * Firestore rejects `undefined` values, but Zod `.optional()` produces them.
 */
export function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
