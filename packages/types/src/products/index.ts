import type { FirestoreTimestamp } from "../common";

export interface Product {
  id: string;
  name: string;
  code: string;
  quantity: number;
  status: "active" | "completed";
  createdAt: FirestoreTimestamp;
}

export interface CreateProductRequest {
  projectId: string;
  name: string;
  code: string;
  quantity: number;
}

export interface UpdateProductRequest {
  projectId: string;
  productId: string;
  name?: string;
  code?: string;
  quantity?: number;
  status?: "active" | "completed";
}

export interface Variable {
  id: string;
  name: string;
  code: string;
  requiredPerUnit: number;
  unitCost: number;
  unit: string;
  workTypeIds: string[];
  createdAt: FirestoreTimestamp;
}

export interface CreateVariableRequest {
  projectId: string;
  productId: string;
  name: string;
  code: string;
  requiredPerUnit: number;
  unitCost: number;
  unit: string;
  workTypeIds: string[];
}

export interface UpdateVariableRequest {
  projectId: string;
  productId: string;
  variableId: string;
  name?: string;
  code?: string;
  requiredPerUnit?: number;
  unitCost?: number;
  unit?: string;
  workTypeIds?: string[];
}
