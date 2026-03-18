import { auth, functions } from "@/lib/firebase/client";
import type { FunctionResponse } from "@premade/types";
import type { FirebaseError } from "firebase/app";
import { httpsCallable } from "firebase/functions";

/**
 * Ensures the Firebase auth token is fresh before calling a function.
 * In production, there can be a race between onAuthStateChanged resolving
 * and the internal token being ready for httpsCallable.
 */
async function ensureAuthToken(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    // Force-refresh the token so httpsCallable sends a valid one
    await user.getIdToken(/* forceRefresh */ false);
  } catch {
    // If refresh fails, let the actual call surface the auth error
  }
}

export async function callFunction<T>(name: string, data?: unknown): Promise<FunctionResponse<T>> {
  // Guard: if no authenticated user, return error immediately (no network call)
  if (!auth.currentUser) {
    console.warn(`[callFunction] No auth user when calling "${name}". Skipping.`);
    return { data: null, error: "No has iniciado sesión" };
  }

  // Make sure the auth token is ready
  await ensureAuthToken();

  try {
    const fn = httpsCallable<unknown, FunctionResponse<T>>(functions, name);
    const result = await fn(data ?? {});
    return result.data;
  } catch (err: unknown) {
    const firebaseError = err as FirebaseError;
    const code = firebaseError?.code ?? "";
    const message = firebaseError?.message ?? String(err);

    // Log the real error for debugging
    console.error(`[callFunction] "${name}" failed:`, JSON.stringify({ code, message }));
    console.error("[callFunction] raw error:", err);

    // Retry once on auth errors or empty errors (stale emulator token)
    const shouldRetry =
      code === "functions/unauthenticated" || code === "functions/not-found" || (!code && !message); // empty error = likely stale token after emulator restart

    if (shouldRetry && auth.currentUser) {
      try {
        await auth.currentUser.getIdToken(/* forceRefresh */ true);
        const retryFn = httpsCallable<unknown, FunctionResponse<T>>(functions, name);
        const result = await retryFn(data ?? {});
        return result.data;
      } catch (retryErr) {
        console.error(`[callFunction] Retry "${name}" also failed:`, retryErr);
      }
    }

    // Return a structured error so stores don't need to catch exceptions
    if (code === "functions/unauthenticated") {
      return { data: null, error: "Sesión expirada. Recarga la página." };
    }
    if (code === "functions/not-found") {
      return {
        data: null,
        error: `Función "${name}" no encontrada. Verifica que las funciones estén desplegadas.`,
      };
    }
    if (code === "functions/unavailable" || code === "functions/deadline-exceeded") {
      return { data: null, error: "Servidor no disponible. Intenta de nuevo." };
    }
    if (code === "functions/internal") {
      return { data: null, error: "Error interno del servidor." };
    }

    // Generic fallback — still returns structured response instead of throwing
    return { data: null, error: message || "Error de conexión con el servidor" };
  }
}
