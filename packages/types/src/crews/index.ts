import type { FirestoreTimestamp } from "../common";

export interface CrewMember {
  workerId: string;
  /** First active day (inclusive) */
  startDate: string;
  /** Last active day (inclusive). Undefined = still active */
  endDate?: string;
}

export interface Crew {
  id: string;
  name: string;
  status: "active" | "inactive";
  members?: CrewMember[];
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateCrewRequest {
  name: string;
}

export interface UpdateCrewRequest {
  id: string;
  name?: string;
  status?: "active" | "inactive";
}

export interface AddCrewMemberRequest {
  crewId: string;
  workerId: string;
  startDate: string;
}

export interface RemoveCrewMemberRequest {
  crewId: string;
  workerId: string;
}
