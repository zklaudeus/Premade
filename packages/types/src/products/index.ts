import type { FirestoreTimestamp } from "../common";

export interface Product {
  id: string;
  name: string;
  code: string;
  quantity: number;
  /** Global price per unit (CLP). If set, applies to all variables unless overridden. */
  price?: number;
  /** Cost per m² (CLP) for this tipología */
  costPerM2?: number;
  status: "active" | "completed";
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateProductRequest {
  projectId: string;
  name: string;
  code: string;
  quantity: number;
  price?: number;
  costPerM2?: number;
}

export interface UpdateProductRequest {
  projectId: string;
  productId: string;
  name?: string;
  code?: string;
  quantity?: number;
  price?: number;
  costPerM2?: number;
  status?: "active" | "completed";
}

export interface Variable {
  id: string;
  /** "component" (default) or "material" — materials have no m² or workTypes */
  kind: "component" | "material";
  name: string;
  code: string;
  requiredPerUnit: number;
  unitCost?: number;
  /** Area in m² per panel (components only) */
  m2?: number;
  /** Per-variable price override (CLP) */
  price?: number;
  unit: string;
  /** Work types required (components only) */
  workTypeIds: string[];
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateVariableRequest {
  projectId: string;
  productId: string;
  kind?: "component" | "material";
  name: string;
  code: string;
  requiredPerUnit: number;
  unitCost?: number;
  m2?: number;
  price?: number;
  unit: string;
  workTypeIds: string[];
}

export interface UpdateVariableRequest {
  projectId: string;
  productId: string;
  variableId: string;
  kind?: "component" | "material";
  name?: string;
  code?: string;
  requiredPerUnit?: number;
  unitCost?: number;
  m2?: number;
  price?: number;
  unit?: string;
  workTypeIds?: string[];
}
