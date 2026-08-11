export type UserRole = "SUPER_ADMIN" | "ADMIN" | "SALES" | "INVENTORY";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  created_by_id: number | null;
  created_at: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string | null;
  price: string;
  stock_quantity: number;
  min_reorder_level: number;
  created_at: string;
}

export interface ProductInput {
  sku: string;
  name: string;
  description?: string | null;
  price: string;
  stock_quantity: number;
  min_reorder_level?: number;
}

export interface Customer {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  created_at: string;
}

export interface CustomerInput {
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
}

export type OrderStatus = "PENDING" | "APPROVED" | "CANCELLED" | "COMPLETED";

export interface OrderItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: string;
  subtotal: string;
}

export interface SalesOrder {
  id: number;
  customer_id: number;
  status: OrderStatus;
  total_amount: string;
  created_at: string;
  items: OrderItem[];
}

export interface OrderItemInput {
  product_id: number;
  quantity: number;
}

export interface SalesOrderInput {
  customer_id: number;
  items: OrderItemInput[];
}

export interface DashboardSummary {
  total_products: number;
  total_customers: number;
  total_orders: number;
  low_stock_count: number;
  orders_by_status: Record<OrderStatus, number>;
  completed_revenue: string;
  recent_orders: SalesOrder[];
}

export interface ApiError {
  detail: string;
}
