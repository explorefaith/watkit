import type { OrderItem, InvoiceItem } from "@/types";
import { lineTotal } from "./calc";

/** Editable line item used inside the order / invoice forms. Numbers are
 * kept as strings so the inputs can be cleared while typing. */
export interface DraftLineItem {
  key: string;
  product_id: string | null;
  name: string;
  quantity: string;
  unit_price: string;
}

let keyCounter = 0;

export function draftKey(): string {
  keyCounter += 1;
  return `line-${Date.now()}-${keyCounter}`;
}

export function emptyDraftItem(product_id: string | null = null): DraftLineItem {
  return {
    key: draftKey(),
    product_id,
    name: "",
    quantity: "1",
    unit_price: "0",
  };
}

export function itemsToDraft(items: (OrderItem | InvoiceItem)[]): DraftLineItem[] {
  return items.map((it) => ({
    key: draftKey(),
    product_id: "product_id" in it ? (it.product_id ?? null) : null,
    name: "name" in it ? it.name : (it as InvoiceItem).description,
    quantity: String(it.quantity ?? 1),
    unit_price: String(it.unit_price ?? 0),
  }));
}

export function draftToPayload(items: DraftLineItem[]) {
  return items
    .filter((it) => it.name.trim().length > 0)
    .map((it) => ({
      product_id: it.product_id,
      name: it.name.trim(),
      quantity: Number(it.quantity) || 0,
      unit_price: Number(it.unit_price) || 0,
    }));
}

export function draftToInvoicePayload(items: DraftLineItem[]) {
  return items
    .filter((it) => it.name.trim().length > 0)
    .map((it) => ({
      description: it.name.trim(),
      quantity: Number(it.quantity) || 0,
      unit_price: Number(it.unit_price) || 0,
    }));
}

export function draftSubtotal(items: DraftLineItem[]): number {
  return items.reduce(
    (acc, it) => acc + lineTotal(Number(it.quantity) || 0, Number(it.unit_price) || 0),
    0,
  );
}
