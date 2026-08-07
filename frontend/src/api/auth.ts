import { api } from "./client";
import type { User } from "@/types";

export interface LoginResponse {
  access_token: string;
  token_type: string;
}

export function login(email: string, password: string) {
  const form = new URLSearchParams();
  form.set("username", email);
  form.set("password", password);
  return api.postForm<LoginResponse>("/api/auth/login", form);
}

export function fetchCurrentUser() {
  return api.get<User>("/api/auth/me");
}

export interface RegisterInput {
  full_name: string;
  email: string;
  password: string;
  role: User["role"];
}

export function register(input: RegisterInput) {
  return api.post<User>("/api/auth/register", input);
}

export function checkBootstrapStatus() {
  return api.get<{ is_first_user: boolean }>("/api/auth/bootstrap-status");
}
