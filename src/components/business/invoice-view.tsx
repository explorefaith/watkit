"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Invoice, InvoiceItem } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Printer, Send } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import { invoiceBalance } from "@/lib/business/calc";
import { invoiceMessage, printInvoice } from "@/lib/business/print-invoice";
import { StatusPill } from "./status-pill";
import { useAuth } from "@/hooks/use-auth";

interface InvoiceViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice | null;
  items: InvoiceItem[];
  contactName: string;
  contactId: string | null;
  canSend: boolean;
  onSent: () => void;
}

export function InvoiceView({
  open,
  onOpenChange,
  invoice,
  items,
  contactName,
  contactId,
  canSend,
  onSent,
}: InvoiceViewProps) {
  const t = useTranslations("Business.invoiceView");
  const tCommon = useTranslations("Business.common");
  const tInvoices = useTranslations("Business.invoices");
  const { account } = useAuth();
  const [sending, setSending] = useState(false);

  if (!invoice) return null;
  const balance = invoiceBalance(invoice.total, invoice.amount_paid);
  const accountName = account?.name ?? "WatKit";
  const kindLabel =
    invoice.kind === "quotation"
      ? tCommon("kinds.quotation")
      : tCommon("kinds.invoice");

  async function sendViaWhatsApp() {
    if (!invoice) return;
    if (!contactId) {
      toast.error(tInvoices("sendFailed"));
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact_id: contactId,
          message_type: "text",
          content_text: invoiceMessage(invoice, items, contactName, accountName),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(payload?.error || tInvoices("sendFailed"));
        return;
      }
      toast.success(tInvoices("sentOk"));
      onSent();
    } catch {
      toast.error(tInvoices("sendFailed"));
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-popover text-popover-foreground sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-popover-foreground">
            {kindLabel} {invoice.invoice_number}
            <StatusPill
              status={invoice.status}
              label={tCommon(`statuses.${invoice.status}`)}
            />
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">{t("billedTo")}</p>
              <p className="font-medium text-foreground">{contactName || "—"}</p>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              <p>
                {t("issued")}: {invoice.issued_at}
              </p>
              {invoice.due_date && (
                <p>
                  {t("due")}: {invoice.due_date}
                </p>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">{t("items")}</th>
                  <th className="px-2 py-2 text-right font-medium">
                    {tCommon("qty")}
                  </th>
                  <th className="px-2 py-2 text-right font-medium">
                    {tCommon("unitPrice")}
                  </th>
                  <th className="px-3 py-2 text-right font-medium">
                    {tCommon("total")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-4 text-center text-muted-foreground">
                      {t("noItems")}
                    </td>
                  </tr>
                ) : (
                  items.map((it, i) => (
                    <tr key={it.id ?? i} className="border-t border-border">
                      <td className="px-3 py-2 text-foreground">{it.description}</td>
                      <td className="px-2 py-2 text-right text-muted-foreground">
                        {Number(it.quantity)}
                      </td>
                      <td className="px-2 py-2 text-right text-muted-foreground">
                        {formatCurrency(it.unit_price, invoice.currency)}
                      </td>
                      <td className="px-3 py-2 text-right text-foreground">
                        {formatCurrency(it.quantity * it.unit_price, invoice.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="ml-auto w-full max-w-[260px] space-y-1 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>{tCommon("subtotal")}</span>
              <span>{formatCurrency(invoice.subtotal, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>{tCommon("tax")}</span>
              <span>{formatCurrency(invoice.tax, invoice.currency)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-1 text-sm font-semibold text-foreground">
              <span>{tCommon("total")}</span>
              <span>{formatCurrency(invoice.total, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>{t("paid")}</span>
              <span>{formatCurrency(invoice.amount_paid, invoice.currency)}</span>
            </div>
            <div className="flex justify-between font-medium text-foreground">
              <span>{t("balance")}</span>
              <span>{formatCurrency(balance, invoice.currency)}</span>
            </div>
          </div>

          {invoice.notes && (
            <p className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              {invoice.notes}
            </p>
          )}
        </div>

        <DialogFooter className="border-border bg-popover/50">
          <Button
            variant="outline"
            onClick={() => printInvoice(invoice, items, contactName, accountName)}
            className="border-border text-muted-foreground hover:bg-muted"
          >
            <Printer className="size-4" />
            {t("print")}
          </Button>
          {canSend && contactId && (
            <Button
              onClick={sendViaWhatsApp}
              disabled={sending}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              {t("sendWhatsApp")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
