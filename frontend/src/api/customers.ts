import { api } from "./client";
import type { Customer, CustomerInput } from "@/types";

export const customersApi = {
  list: () => api.get<Customer[]>("/api/customers/"),
  get: (id: number) => api.get<Customer>(`/api/customers/${id}`),
  create: (input: CustomerInput) => api.post<Customer>("/api/customers/", input),
  update: (id: number, input: Partial<CustomerInput>) =>
    api.patch<Customer>(`/api/customers/${id}`, input),
  remove: (id: number) => api.delete<void>(`/api/customers/${id}`),
};
