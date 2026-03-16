import { HttpsError, onCall } from "firebase-functions/v2/https";
import { getUserRole } from "../users/handlers.ts";
import {
  deleteBillingEntry,
  generateBillingReport,
  generateMonthlyBillingReport,
  getBillingEntries,
  updateBillingStatus,
} from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const generateBillingReportFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return generateBillingReport(request.data, request.auth.uid);
});

export const generateMonthlyBillingFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return generateMonthlyBillingReport(request.data, request.auth.uid);
});

export const getBillingEntriesFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getBillingEntries(request.data);
});

export const updateBillingStatusFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  // Only admins can approve/pay billing
  const role = getUserRole(request.auth.token);
  if (role !== "admin") {
    throw new HttpsError(
      "permission-denied",
      "Solo administradores pueden cambiar estado de facturación"
    );
  }
  return updateBillingStatus(request.data, request.auth.uid);
});

export const deleteBillingEntryFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  const role = getUserRole(request.auth.token);
  if (role !== "admin") {
    throw new HttpsError("permission-denied", "Solo administradores pueden eliminar facturaciones");
  }
  return deleteBillingEntry(request.data, request.auth.uid);
});
