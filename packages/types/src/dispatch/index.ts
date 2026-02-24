import type { FirestoreTimestamp } from "../common";

export interface DispatchEntry {
  id: string;
  projectId: string;
  productId: string;
  variableId: string;
  date: string;
  quantity: number;
  dispatchMode: "complete" | "panels";
  housesDispatched?: number;
  destination?: string;
  guideNumber?: string;
  invoiced?: boolean;
  notes?: string;
  createdBy: string;
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateDispatchEntryRequest {
  projectId: string;
  productId: string;
  variableId: string;
  date: string;
  quantity: number;
  dispatchMode?: "complete" | "panels";
  housesDispatched?: number;
  destination?: string;
  guideNumber?: string;
  invoiced?: boolean;
  notes?: string;
}

export interface BulkDispatchItem {
  variableId: string;
  quantity: number;
}

export interface BulkCreateDispatchRequest {
  projectId: string;
  productId: string;
  date: string;
  mode: "complete" | "panels";
  /** For "complete" mode: number of complete houses to dispatch */
  houses?: number;
  /** For "panels" mode: individual panel quantities */
  items?: BulkDispatchItem[];
  destination?: string;
  guideNumber?: string;
  invoiced?: boolean;
  notes?: string;
}
