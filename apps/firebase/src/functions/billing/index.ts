import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  deleteBillingEntry,
  generateBillingReport,
  generateMonthlyBillingReport,
  generateWorkerBillingReport,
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
  return updateBillingStatus(request.data, request.auth.uid);
});

export const generateWorkerBillingFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return generateWorkerBillingReport(request.data, request.auth.uid);
});

export const deleteBillingEntryFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return deleteBillingEntry(request.data, request.auth.uid);
});
