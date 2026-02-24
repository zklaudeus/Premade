import type { FirestoreTimestamp } from "../common";

export interface ProductionEntry {
  id: string;
  projectId: string;
  productId: string;
  variableId: string;
  crewId: string;
  workTypeId?: string;
  date: string;
  quantity: number;
  notes?: string;
  createdBy: string;
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateProductionEntryRequest {
  projectId: string;
  productId: string;
  variableId: string;
  crewId: string;
  workTypeId?: string;
  date: string;
  quantity: number;
  notes?: string;
}

export interface BulkProductionItem {
  variableId: string;
  quantity: number;
}

export interface BulkCreateProductionEntryRequest {
  projectId: string;
  productId: string;
  crewId: string;
  workTypeId?: string;
  date: string;
  items: BulkProductionItem[];
  notes?: string;
}
