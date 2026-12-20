"use client";

import { useTranslations } from "next-intl";
import type { Product } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import {
  emptyDraftItem,
  type DraftLineItem,
} from "@/lib/business/draft-items";
import { lineTotal } from "@/lib/business/calc";

interface LineItemsEditorProps {
  items: DraftLineItem[];
  onChange: (items: DraftLineItem[]) => void;
  currency: string;
  products?: Product[];
}

export function LineItemsEditor({
  items,
  onChange,
  currency,
  products,
}: LineItemsEditorProps) {
  const t = useTranslations("Business.items");

  function update(key: string, patch: Partial<DraftLineItem>) {
    onChange(items.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  }

  function pickProduct(key: string, productId: string) {
    if (!productId) {
      update(key, { product_id: null });
      return;
    }
    const product = products?.find((p) => p.id === productId);
    if (!product) return;
    update(key, {
      product_id: product.id,
      name: product.name,
      unit_price: String(product.price ?? 0),
    });
  }

  function remove(key: string) {
    onChange(items.filter((it) => it.key !== key));
  }

  const subtotal = items.reduce(
    (acc, it) => acc + lineTotal(Number(it.quantity) || 0, Number(it.unit_price) || 0),
    0,
  );

  return (
    <div className="space-y-2">
      <div className="hidden grid-cols-[minmax(0,1fr)_64px_88px_84px_28px] gap-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground sm:grid">
        <span>{t("item")}</span>
        <span>{t("qty")}</span>
        <span>{t("unitPrice")}</span>
        <span className="text-right">{t("total")}</span>
        <span />
      </div>

      {items.length === 0 && (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
          {t("empty")}
        </p>
      )}

      {items.map((it) => (
        <div
          key={it.key}
          className="grid grid-cols-[minmax(0,1fr)_64px_88px_28px] gap-2 rounded-lg border border-border/60 bg-muted/30 p-2 sm:grid-cols-[minmax(0,1fr)_64px_88px_84px_28px] sm:border-0 sm:bg-transparent sm:p-0"
        >
          <div className="col-span-3 space-y-1.5 sm:col-span-1">
            {products && (
              <select
                value={it.product_id ?? ""}
                onChange={(e) => pickProduct(it.key, e.target.value)}
                className="h-8 w-full rounded-md border border-border bg-muted px-2 text-xs text-foreground outline-none focus:border-primary"
                aria-label={t("pickProduct")}
              >
                <option value="">{t("customItem")}</option>
                {products
                  .filter((p) => p.is_active || p.id === it.product_id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            )}
            <Input
              value={it.name}
              onChange={(e) => update(it.key, { name: e.target.value })}
              placeholder={t("itemPlaceholder")}
              className="h-8 border-border bg-muted text-sm text-foreground"
            />
          </div>
          <Input
            type="number"
            min="0"
            step="any"
            value={it.quantity}
            onChange={(e) => update(it.key, { quantity: e.target.value })}
            aria-label={t("qty")}
            className="h-8 border-border bg-muted px-2 text-sm text-foreground"
          />
          <Input
            type="number"
            min="0"
            step="0.01"
            value={it.unit_price}
            onChange={(e) => update(it.key, { unit_price: e.target.value })}
            aria-label={t("unitPrice")}
            className="h-8 border-border bg-muted px-2 text-sm text-foreground"
          />
          <span className="hidden items-center justify-end text-xs font-medium text-foreground sm:flex">
            {formatCurrency(
              lineTotal(Number(it.quantity) || 0, Number(it.unit_price) || 0),
              currency,
            )}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => remove(it.key)}
            aria-label={t("remove")}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}

      <div className="flex items-center justify-between gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...items, emptyDraftItem()])}
          className="border-border text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-3.5" />
          {t("addItem")}
        </Button>
        <span className="text-xs text-muted-foreground">
          {t("subtotal")}:{" "}
          <span className="font-medium text-foreground">
            {formatCurrency(subtotal, currency)}
          </span>
        </span>
      </div>
    </div>
  );
}
