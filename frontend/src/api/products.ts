import { api } from "./client";
import type { Product, ProductInput } from "@/types";

export const productsApi = {
  list: () => api.get<Product[]>("/api/products/"),
  lowStock: () => api.get<Product[]>("/api/products/low-stock"),
  get: (id: number) => api.get<Product>(`/api/products/${id}`),
  create: (input: ProductInput) => api.post<Product>("/api/products/", input),
  update: (id: number, input: Partial<ProductInput>) =>
    api.patch<Product>(`/api/products/${id}`, input),
  remove: (id: number) => api.delete<void>(`/api/products/${id}`),
};
