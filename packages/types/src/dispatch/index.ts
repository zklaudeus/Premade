import type { FirestoreTimestamp } from "../common";

export interface DispatchEntry {
  id: string;
  projectId: string;
  productId: string;
  variableId: string;
  date: string;
  quantity: number;
  destination?: string;
  notes?: string;
  createdBy: string;
  createdAt: FirestoreTimestamp;
}

export interface CreateDispatchEntryRequest {
  projectId: string;
  productId: string;
  variableId: string;
  date: string;
  quantity: number;
  destination?: string;
  notes?: string;
}
