import { onCall, HttpsError } from "firebase-functions/v2/https";
import { generateBillingReport, getBillingEntries, updateBillingStatus } from "./handlers.ts";

export const generateBillingReportFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return generateBillingReport(request.data, request.auth.uid);
});

export const getBillingEntriesFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getBillingEntries(request.data);
});

export const updateBillingStatusFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return updateBillingStatus(request.data, request.auth.uid);
});
