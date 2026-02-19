import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase/client";
import type { FunctionResponse } from "@premade/types";

export async function callFunction<T>(
  name: string,
  data?: unknown
): Promise<FunctionResponse<T>> {
  const fn = httpsCallable<unknown, FunctionResponse<T>>(functions, name);
  const result = await fn(data ?? {});
  return result.data;
}
