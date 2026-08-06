import { api } from "./client";
import type { SalesOrder, SalesOrderInput, OrderStatus } from "@/types";

export const ordersApi = {
  list: () => api.get<SalesOrder[]>("/api/orders/"),
  get: (id: number) => api.get<SalesOrder>(`/api/orders/${id}`),
  create: (input: SalesOrderInput) => api.post<SalesOrder>("/api/orders/", input),
  updateItems: (id: number, items: SalesOrderInput["items"]) =>
    api.put<SalesOrder>(`/api/orders/${id}/items`, { items }),
  updateStatus: (id: number, status: OrderStatus) =>
    api.patch<SalesOrder>(`/api/orders/${id}/status`, { status }),
};
