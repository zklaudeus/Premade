export type FunctionResponse<T> = {
  data: T | null;
  error: string | null;
};

/** Compatible with firebase/firestore Timestamp without requiring the dependency */
export interface FirestoreTimestamp {
  seconds: number;
  nanoseconds: number;
  toDate(): Date;
  toMillis(): number;
}
