import type { FirestoreTimestamp } from "../common";

export interface Project {
  id: string;
  name: string;
  code: string;
  client: string;
  status: "active" | "paused" | "completed";
  totalHouses: number;
  startDate: string;
  targetEndDate: string;
  createdAt: FirestoreTimestamp;
  updatedAt: FirestoreTimestamp;
}

export interface CreateProjectRequest {
  name: string;
  code: string;
  client: string;
  totalHouses: number;
  startDate: string;
  targetEndDate: string;
}

export interface UpdateProjectRequest {
  id: string;
  name?: string;
  code?: string;
  client?: string;
  status?: "active" | "paused" | "completed";
  totalHouses?: number;
  startDate?: string;
  targetEndDate?: string;
}
