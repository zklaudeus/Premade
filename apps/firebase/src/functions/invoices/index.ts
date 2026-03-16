import { HttpsError, onCall } from "firebase-functions/v2/https";
import { getUserRole } from "../users/handlers.ts";
import { createInvoice, deleteInvoice, getInvoices, updateInvoiceStatus } from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const createInvoiceFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  const role = getUserRole(request.auth.token);
  if (role !== "admin") {
    throw new HttpsError("permission-denied", "Solo administradores pueden crear facturas");
  }
  return createInvoice(request.data, request.auth.uid);
});

export const getInvoicesFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getInvoices(request.data);
});

export const updateInvoiceStatusFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  const role = getUserRole(request.auth.token);
  if (role !== "admin") {
    throw new HttpsError(
      "permission-denied",
      "Solo administradores pueden cambiar estado de facturas"
    );
  }
  return updateInvoiceStatus(request.data);
});

export const deleteInvoiceFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  const role = getUserRole(request.auth.token);
  if (role !== "admin") {
    throw new HttpsError("permission-denied", "Solo administradores pueden eliminar facturas");
  }
  return deleteInvoice(request.data);
});
