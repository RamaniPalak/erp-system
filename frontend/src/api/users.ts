import { api } from "./client";
import type { User, UserRole } from "@/types";

export interface CreateUserInput {
  full_name: string;
  email: string;
  password: string;
  role: UserRole;
}

export const usersApi = {
  list: () => api.get<User[]>("/api/users/"),
  create: (input: CreateUserInput) => api.post<User>("/api/users/", input),
  updateRole: (id: number, role: UserRole) => api.patch<User>(`/api/users/${id}/role`, { role }),
};
