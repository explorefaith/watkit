"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Order, OrderItem, OrderStatus, Product } from "@/types";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { ContactSelect, type ContactOption } from "./contact-select";
import { LineItemsEditor } from "./line-items-editor";
import {
  draftSubtotal,
  draftToPayload,
  emptyDraftItem,
  itemsToDraft,
  type DraftLineItem,
} from "@/lib/business/draft-items";
import { ORDER_STATUSES, orderTotals } from "@/lib/business/calc";
import { formatCurrency, CURRENCIES } from "@/lib/currency";

interface OrderFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: Order | null;
  contacts: ContactOption[];
  products: Product[];
  onSaved: () => void;
}

export function OrderForm({
  open,
  onOpenChange,
  order,
  contacts,
  products,
  onSaved,
}: OrderFormProps) {
  const t = useTranslations("Business.orders");
  const tCommon = useTranslations("Business.common");
  const supabase = createClient();
  const { accountId, defaultCurrency } = useAuth();

  const [contactId, setContactId] = useState("");
  const [status, setStatus] = useState<OrderStatus>("draft");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [discount, setDiscount] = useState("0");
  const [expectedDelivery, setExpectedDelivery] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftLineItem[]>([emptyDraftItem()]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [saving, setSaving] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setContactId(order?.contact_id ?? "");
    setStatus(order?.status ?? "draft");
    setCurrency(order?.currency || defaultCurrency);
    setDiscount(String(order?.discount ?? 0));
    setExpectedDelivery(order?.expected_delivery ?? "");
    setNotes(order?.notes ?? "");
    if (!order) {
      setItems([emptyDraftItem()]);
    }
  }, [open, order, defaultCurrency]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!open || !order) return;
    let cancelled = false;
    (async () => {
      setLoadingItems(true);
      const { data } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", order.id)
        .order("created_at");
      if (cancelled) return;
      const rows = (data ?? []) as OrderItem[];
      setItems(rows.length > 0 ? itemsToDraft(rows) : [emptyDraftItem()]);
      setLoadingItems(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, order, supabase]);

  const payloadItems = draftToPayload(items);
  const totals = orderTotals(
    items.map((it) => ({
      quantity: Number(it.quantity) || 0,
      unit_price: Number(it.unit_price) || 0,
    })),
    Number(discount) || 0,
  );

  async function handleSave() {
    if (payloadItems.length === 0) {
      toast.error(t("toastNoItems"));
      return;
    }
    setSaving(true);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user || !accountId) {
      toast.error(tCommon("notSignedIn"));
      setSaving(false);
      return;
    }

    const header = {
      contact_id: contactId || null,
      status,
      currency,
      subtotal: totals.subtotal,
      discount: totals.discount,
      total: totals.total,
      expected_delivery: expectedDelivery || null,
      notes: notes.trim() || null,
    };

    if (order) {
      const { error } = await supabase
        .from("orders")
        .update(header)
        .eq("id", order.id);
      if (error) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
      const { error: delErr } = await supabase
        .from("order_items")
        .delete()
        .eq("order_id", order.id);
      if (delErr) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
      const { error: insErr } = await supabase
        .from("order_items")
        .insert(payloadItems.map((it) => ({ ...it, order_id: order.id })));
      if (insErr) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
    } else {
      const { data: created, error } = await supabase
        .from("orders")
        .insert({ ...header, user_id: user.id, account_id: accountId })
        .select("id")
        .single();
      if (error || !created) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
      const { error: insErr } = await supabase
        .from("order_items")
        .insert(payloadItems.map((it) => ({ ...it, order_id: created.id })));
      if (insErr) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    toast.success(order ? tCommon("updated") : tCommon("created"));
    onOpenChange(false);
    onSaved();
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full border-border bg-popover p-0 text-popover-foreground sm:max-w-lg"
      >
        <div className="flex h-full flex-col">
          <SheetHeader className="border-b border-border/50 p-4">
            <SheetTitle className="text-popover-foreground">
              {order ? t("editOrder", { number: order.order_number }) : t("newOrder")}
            </SheetTitle>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div className="grid gap-2">
              <Label className="text-muted-foreground">{tCommon("contact")}</Label>
              <ContactSelect
                contacts={contacts}
                value={contactId}
                onChange={setContactId}
                placeholder={tCommon("noContact")}
                searchPlaceholder={tCommon("searchContacts")}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("status")}</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrderStatus)}
                  className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {tCommon(`statuses.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("currency")}</Label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary"
                >
                  {(CURRENCIES.some((c) => c.code === currency)
                    ? CURRENCIES
                    : [{ code: currency, label: currency, symbol: currency }, ...CURRENCIES]
                  ).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label className="text-muted-foreground">
                  {tCommon("expectedDelivery")}
                </Label>
                <Input
                  type="date"
                  value={expectedDelivery}
                  onChange={(e) => setExpectedDelivery(e.target.value)}
                  className="border-border bg-muted text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("discount")}</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="border-border bg-muted text-foreground"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label className="text-muted-foreground">{tCommon("items")}</Label>
              {loadingItems ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <LineItemsEditor
                  items={items}
                  onChange={setItems}
                  currency={currency}
                  products={products}
                />
              )}
            </div>

            <div className="grid gap-2">
              <Label className="text-muted-foreground">{tCommon("notes")}</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[80px] border-border bg-muted text-foreground"
              />
            </div>

            <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>{tCommon("subtotal")}</span>
                <span>{formatCurrency(totals.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>{tCommon("discount")}</span>
                <span>-{formatCurrency(totals.discount, currency)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-1 font-semibold text-foreground">
                <span>{tCommon("total")}</span>
                <span>{formatCurrency(totals.total, currency)}</span>
              </div>
            </div>
          </div>

          <div className="flex gap-2 border-t border-border/50 bg-popover/80 p-4">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 border-border bg-transparent text-muted-foreground hover:bg-muted"
            >
              {tCommon("cancel")}
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || draftSubtotal(items) < 0}
              className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              {saving ? tCommon("saving") : order ? tCommon("saveChanges") : t("createOrder")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
