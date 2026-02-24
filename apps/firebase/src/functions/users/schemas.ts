import { z } from "zod";

export const setUserRoleSchema = z.object({
  targetUserId: z.string().min(1, "Se requiere el ID del usuario"),
  role: z.enum(["admin", "operator"], {
    message: "Rol debe ser 'admin' u 'operator'",
  }),
});

export const getUsersSchema = z.object({}).optional();
