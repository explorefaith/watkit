"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type {
  Invoice,
  InvoiceItem,
  InvoiceKind,
  InvoiceStatus,
  Product,
} from "@/types";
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
  draftToInvoicePayload,
  emptyDraftItem,
  itemsToDraft,
  type DraftLineItem,
} from "@/lib/business/draft-items";
import { INVOICE_STATUSES, invoiceTotals } from "@/lib/business/calc";
import { formatCurrency, CURRENCIES } from "@/lib/currency";

interface InvoiceFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice | null;
  contacts: ContactOption[];
  products: Product[];
  onSaved: () => void;
}

export function InvoiceForm({
  open,
  onOpenChange,
  invoice,
  contacts,
  products,
  onSaved,
}: InvoiceFormProps) {
  const t = useTranslations("Business.invoices");
  const tCommon = useTranslations("Business.common");
  const supabase = createClient();
  const { accountId, defaultCurrency } = useAuth();

  const [kind, setKind] = useState<InvoiceKind>("invoice");
  const [contactId, setContactId] = useState("");
  const [status, setStatus] = useState<InvoiceStatus>("draft");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [issuedAt, setIssuedAt] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [tax, setTax] = useState("0");
  const [amountPaid, setAmountPaid] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftLineItem[]>([emptyDraftItem()]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [saving, setSaving] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    const today = new Date().toISOString().slice(0, 10);
    setKind(invoice?.kind ?? "invoice");
    setContactId(invoice?.contact_id ?? "");
    setStatus(invoice?.status ?? "draft");
    setCurrency(invoice?.currency || defaultCurrency);
    setIssuedAt(invoice?.issued_at ?? today);
    setDueDate(invoice?.due_date ?? "");
    setTax(String(invoice?.tax ?? 0));
    setAmountPaid(String(invoice?.amount_paid ?? 0));
    setNotes(invoice?.notes ?? "");
    if (!invoice) {
      setItems([emptyDraftItem()]);
    }
  }, [open, invoice, defaultCurrency]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!open || !invoice) return;
    let cancelled = false;
    (async () => {
      setLoadingItems(true);
      const { data } = await supabase
        .from("invoice_items")
        .select("*")
        .eq("invoice_id", invoice.id)
        .order("created_at");
      if (cancelled) return;
      const rows = (data ?? []) as InvoiceItem[];
      setItems(rows.length > 0 ? itemsToDraft(rows) : [emptyDraftItem()]);
      setLoadingItems(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, invoice, supabase]);

  const payloadItems = draftToInvoicePayload(items);
  const totals = invoiceTotals(
    items.map((it) => ({
      quantity: Number(it.quantity) || 0,
      unit_price: Number(it.unit_price) || 0,
    })),
    Number(tax) || 0,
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
      kind,
      contact_id: contactId || null,
      status,
      currency,
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
      amount_paid: Number(amountPaid) || 0,
      issued_at: issuedAt || new Date().toISOString().slice(0, 10),
      due_date: dueDate || null,
      notes: notes.trim() || null,
    };

    if (invoice) {
      const { error } = await supabase
        .from("invoices")
        .update(header)
        .eq("id", invoice.id);
      if (error) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
      await supabase.from("invoice_items").delete().eq("invoice_id", invoice.id);
      const { error: insErr } = await supabase
        .from("invoice_items")
        .insert(payloadItems.map((it) => ({ ...it, invoice_id: invoice.id })));
      if (insErr) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
    } else {
      const { data: created, error } = await supabase
        .from("invoices")
        .insert({ ...header, user_id: user.id, account_id: accountId })
        .select("id")
        .single();
      if (error || !created) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
      const { error: insErr } = await supabase
        .from("invoice_items")
        .insert(payloadItems.map((it) => ({ ...it, invoice_id: created.id })));
      if (insErr) {
        toast.error(tCommon("saveFailed"));
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    toast.success(invoice ? tCommon("updated") : tCommon("created"));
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
              {invoice
                ? t("editInvoice", { number: invoice.invoice_number })
                : t("newInvoice")}
            </SheetTitle>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("type")}</Label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as InvoiceKind)}
                  disabled={!!invoice}
                  className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary disabled:opacity-60"
                >
                  <option value="invoice">{tCommon("kinds.invoice")}</option>
                  <option value="quotation">{tCommon("kinds.quotation")}</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("status")}</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                  className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary"
                >
                  {INVOICE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {tCommon(`statuses.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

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
                <Label className="text-muted-foreground">{tCommon("issuedAt")}</Label>
                <Input
                  type="date"
                  value={issuedAt}
                  onChange={(e) => setIssuedAt(e.target.value)}
                  className="border-border bg-muted text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("dueDate")}</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="border-border bg-muted text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("tax")}</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={tax}
                  onChange={(e) => setTax(e.target.value)}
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

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("amountPaid")}</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="border-border bg-muted text-foreground"
                />
              </div>
              <div className="space-y-1 self-end rounded-lg border border-border bg-muted/40 p-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>{tCommon("subtotal")}</span>
                  <span>{formatCurrency(totals.subtotal, currency)}</span>
                </div>
                <div className="flex justify-between font-semibold text-foreground">
                  <span>{tCommon("total")}</span>
                  <span>{formatCurrency(totals.total, currency)}</span>
                </div>
              </div>
            </div>

            <div className="grid gap-2">
              <Label className="text-muted-foreground">{tCommon("notes")}</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[80px] border-border bg-muted text-foreground"
              />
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
              disabled={saving}
              className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              {saving
                ? tCommon("saving")
                : invoice
                  ? tCommon("saveChanges")
                  : t("createInvoice")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
