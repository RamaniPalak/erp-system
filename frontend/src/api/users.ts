import { api } from "./client";
import type { User, UserRole } from "@/types";

export const usersApi = {
  list: () => api.get<User[]>("/api/users/"),
  updateRole: (id: number, role: UserRole) => api.patch<User>(`/api/users/${id}/role`, { role }),
};
