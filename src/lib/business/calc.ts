// ============================================================
// Business management — pure calculation + shared constants.
// No I/O, usable from client pages and unit tests.
// ============================================================

import type {
  AppointmentStatus,
  InvoiceStatus,
  OrderStatus,
  TaskPriority,
} from "@/types";

export interface LineItemInput {
  quantity: number;
  unit_price: number;
}

export function lineTotal(qty: number, unitPrice: number): number {
  const q = Number(qty) || 0;
  const p = Number(unitPrice) || 0;
  return Math.round(q * p * 100) / 100;
}

export function sumItems(items: LineItemInput[]): number {
  return Math.round(
    items.reduce((acc, it) => acc + lineTotal(it.quantity, it.unit_price), 0) * 100,
  ) / 100;
}

export function orderTotals(
  items: LineItemInput[],
  discount: number,
): { subtotal: number; discount: number; total: number } {
  const subtotal = sumItems(items);
  const safeDiscount = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  return {
    subtotal,
    discount: round2(safeDiscount),
    total: round2(subtotal - safeDiscount),
  };
}

export function invoiceTotals(
  items: LineItemInput[],
  tax: number,
): { subtotal: number; tax: number; total: number } {
  const subtotal = sumItems(items);
  const safeTax = Math.max(Number(tax) || 0, 0);
  return {
    subtotal,
    tax: round2(safeTax),
    total: round2(subtotal + safeTax),
  };
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function invoiceBalance(total: number, amountPaid: number): number {
  return round2(Math.max(0, (Number(total) || 0) - (Number(amountPaid) || 0)));
}

/** Derive the payment status implied by the paid amount. */
export function paymentStatus(total: number, amountPaid: number): InvoiceStatus {
  const t = Number(total) || 0;
  const p = Number(amountPaid) || 0;
  if (t > 0 && p >= t) return "paid";
  if (p > 0) return "partial";
  return "sent";
}

export const ORDER_STATUSES: OrderStatus[] = [
  "draft",
  "confirmed",
  "processing",
  "delivered",
  "cancelled",
];

export const INVOICE_STATUSES: InvoiceStatus[] = [
  "draft",
  "sent",
  "partial",
  "paid",
  "cancelled",
];

export const TASK_PRIORITIES: TaskPriority[] = ["low", "medium", "high"];

export const APPOINTMENT_STATUSES: AppointmentStatus[] = [
  "scheduled",
  "completed",
  "cancelled",
  "no_show",
];

export const STATUS_TONES: Record<string, string> = {
  draft: "border-border bg-muted text-muted-foreground",
  confirmed: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  processing: "border-amber-500/30 bg-amber-500/10 text-amber-500",
  delivered: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500",
  cancelled: "border-red-500/30 bg-red-500/10 text-red-500",
  sent: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  partial: "border-amber-500/30 bg-amber-500/10 text-amber-500",
  paid: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500",
  open: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  done: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500",
  scheduled: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500",
  no_show: "border-amber-500/30 bg-amber-500/10 text-amber-500",
  low: "border-border bg-muted text-muted-foreground",
  medium: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  high: "border-red-500/30 bg-red-500/10 text-red-500",
};
