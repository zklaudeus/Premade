import type { FunctionResponse } from "@premade/types";
import { auth } from "../../lib/firebase.ts";
import { setUserRoleSchema } from "./schemas.ts";

export type UserRole = "admin" | "operator";

/** Extract role from custom claims (defaults to "admin" — all users are admins) */
export function getUserRole(token: Record<string, unknown>): UserRole {
  if (token.role === "operator") return "operator";
  return "admin";
}

export async function setUserRole(
  data: unknown,
  _callerUid: string
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = setUserRoleSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { targetUserId, role } = parsed.data;

  // Prevent admin from demoting themselves
  if (targetUserId === _callerUid && role !== "admin") {
    return { data: null, error: "No puedes quitarte el rol de administrador a ti mismo" };
  }

  try {
    await auth.setCustomUserClaims(targetUserId, { role });
    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("setUserRole error:", err);
    return { data: null, error: "Error al asignar rol" };
  }
}

export async function getUsers(): Promise<
  FunctionResponse<Array<{ uid: string; email: string; role: UserRole }>>
> {
  try {
    const users: Array<{ uid: string; email: string; role: UserRole }> = [];
    let pageToken: string | undefined;
    do {
      const listResult = await auth.listUsers(1000, pageToken);
      for (const u of listResult.users) {
        users.push({
          uid: u.uid,
          email: u.email ?? "",
          role: getUserRole(u.customClaims ?? {}),
        });
      }
      pageToken = listResult.pageToken;
    } while (pageToken);
    return { data: users, error: null };
  } catch (err) {
    console.error("getUsers error:", err);
    return { data: null, error: "Error al obtener usuarios" };
  }
}
