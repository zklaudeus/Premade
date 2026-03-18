import type { FunctionResponse, Invoice } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import {
  createInvoiceSchema,
  deleteInvoiceSchema,
  getInvoicesSchema,
  updateInvoiceStatusSchema,
} from "./schemas.ts";

const COLLECTION = "invoices";

const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  unpaid: ["paid"],
  paid: ["unpaid"],
  // Legacy statuses — allow transitioning out
  draft: ["paid", "unpaid"],
  sent: ["paid", "unpaid"],
};

export async function createInvoice(
  data: unknown,
  userId: string
): Promise<FunctionResponse<Invoice>> {
  const parsed = createInvoiceSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, invoiceNumber, date, clientName, dispatchEntryIds, taxRate, notes, paid } =
    parsed.data;

  try {
    const projectDoc = await db.collection("projects").doc(projectId).get();
    if (!projectDoc.exists) return { data: null, error: "Proyecto no encontrado" };

    // Check invoice number uniqueness within project
    const existingInvoice = await db
      .collection(COLLECTION)
      .where("projectId", "==", projectId)
      .where("invoiceNumber", "==", invoiceNumber)
      .limit(1)
      .get();
    if (!existingInvoice.empty) {
      return {
        data: null,
        error: `Ya existe una factura con número "${invoiceNumber}" en este proyecto`,
      };
    }

    const dispatchDocs = await Promise.all(
      dispatchEntryIds.map((id) => db.collection("dispatchEntries").doc(id).get())
    );

    // Pre-load all variables for this project (O(products × 1) instead of O(dispatches × products))
    const productsSnap = await db.collection(`projects/${projectId}/products`).get();
    const variableMap = new Map<string, { name: string; price: number }>();
    const varSnapPromises = productsSnap.docs.map(async (prodDoc) => {
      const varsSnap = await db
        .collection(`projects/${projectId}/products/${prodDoc.id}/variables`)
        .get();
      for (const varDoc of varsSnap.docs) {
        const varData = varDoc.data();
        variableMap.set(varDoc.id, {
          name: varData.name ?? varDoc.id,
          price: varData.price ?? 0,
        });
      }
    });
    await Promise.all(varSnapPromises);

    const items: Array<{
      dispatchEntryId: string;
      variableId: string;
      variableName: string;
      quantity: number;
      unitPrice: number;
      total: number;
    }> = [];
    const guideNumbers = new Set<string>();

    for (const doc of dispatchDocs) {
      if (!doc.exists) return { data: null, error: `Despacho ${doc.id} no encontrado` };
      const entry = doc.data()!;
      if (entry.projectId !== projectId) {
        return { data: null, error: `Despacho ${doc.id} no pertenece a este proyecto` };
      }
      if (entry.invoiced) return { data: null, error: `Despacho ${doc.id} ya está facturado` };

      const variable = variableMap.get(entry.variableId);
      const variableName = variable?.name ?? entry.variableId;
      const unitPrice = variable?.price ?? 0;

      items.push({
        dispatchEntryId: doc.id,
        variableId: entry.variableId,
        variableName,
        quantity: entry.quantity,
        unitPrice,
        total: entry.quantity * unitPrice,
      });

      if (entry.guideNumber) guideNumbers.add(entry.guideNumber);
    }

    const subtotal = items.reduce((s, i) => s + i.total, 0);
    const taxAmount = Math.round(subtotal * ((taxRate ?? 19) / 100));
    const total = subtotal + taxAmount;

    const docRef = db.collection(COLLECTION).doc();
    const invoice = {
      id: docRef.id,
      projectId,
      invoiceNumber,
      date,
      clientName,
      items,
      subtotal,
      taxRate,
      taxAmount,
      total,
      status: paid ? "paid" : "unpaid",
      notes: notes ?? "",
      guideNumbers: [...guideNumbers],
      createdBy: userId,
      createdAt: FieldValue.serverTimestamp(),
    };

    const batch = db.batch();
    batch.set(docRef, invoice);
    for (const id of dispatchEntryIds) {
      batch.update(db.collection("dispatchEntries").doc(id), {
        invoiced: true,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();

    return { data: { ...invoice, createdAt: new Date() } as unknown as Invoice, error: null };
  } catch (err) {
    console.error("createInvoice error:", err);
    return { data: null, error: "Error al crear factura" };
  }
}

export async function getInvoices(data: unknown): Promise<FunctionResponse<Invoice[]>> {
  const parsed = getInvoicesSchema.safeParse(data ?? {});
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    let query: FirebaseFirestore.Query = db.collection(COLLECTION);
    if (parsed.data.projectId) query = query.where("projectId", "==", parsed.data.projectId);
    query = query.orderBy("date", "desc").limit(500);

    const snapshot = await query.get();
    return {
      data: snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id })) as unknown as Invoice[],
      error: null,
    };
  } catch (err) {
    console.error("getInvoices error:", err);
    return { data: null, error: "Error al obtener facturas" };
  }
}

export async function updateInvoiceStatus(data: unknown): Promise<FunctionResponse<Invoice>> {
  const parsed = updateInvoiceStatusSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { invoiceId, status } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(invoiceId);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Factura no encontrada" };

    const current = doc.data()!;
    const allowed = VALID_STATUS_TRANSITIONS[current.status] ?? [];
    if (!allowed.includes(status)) {
      return {
        data: null,
        error: `No se puede cambiar de "${current.status}" a "${status}"`,
      };
    }

    await docRef.update({ status, updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as Invoice, error: null };
  } catch (err) {
    console.error("updateInvoiceStatus error:", err);
    return { data: null, error: "Error al actualizar estado" };
  }
}

export async function deleteInvoice(data: unknown): Promise<FunctionResponse<{ id: string }>> {
  const parsed = deleteInvoiceSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc(parsed.data.invoiceId);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Factura no encontrada" };

    const invoice = doc.data()!;
    if (invoice.status === "paid") {
      return { data: null, error: "No se puede eliminar una factura pagada" };
    }

    const batch = db.batch();
    batch.delete(docRef);
    for (const item of invoice.items ?? []) {
      if (item.dispatchEntryId) {
        const dispDoc = await db.collection("dispatchEntries").doc(item.dispatchEntryId).get();
        if (dispDoc.exists) {
          batch.update(dispDoc.ref, {
            invoiced: false,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      }
    }
    await batch.commit();

    return { data: { id: parsed.data.invoiceId }, error: null };
  } catch (err) {
    console.error("deleteInvoice error:", err);
    return { data: null, error: "Error al eliminar factura" };
  }
}
