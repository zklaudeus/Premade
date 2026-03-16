import type { FirestoreTimestamp } from "../common";

export type InvoiceStatus = "paid" | "unpaid";

export interface InvoiceLineItem {
  dispatchEntryId: string;
  variableId: string;
  variableName: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  projectId: string;
  invoiceNumber: string;
  date: string;
  clientName: string;
  items: InvoiceLineItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  status: InvoiceStatus;
  notes?: string;
  guideNumbers: string[];
  createdBy: string;
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateInvoiceRequest {
  projectId: string;
  invoiceNumber: string;
  date: string;
  clientName: string;
  dispatchEntryIds: string[];
  taxRate?: number;
  notes?: string;
  paid?: boolean;
}

export interface UpdateInvoiceStatusRequest {
  invoiceId: string;
  status: InvoiceStatus;
}
