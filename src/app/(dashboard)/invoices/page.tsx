"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCan } from "@/hooks/use-can";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type {
  Invoice,
  InvoiceItem,
  InvoiceKind,
  InvoiceStatus,
  Product,
} from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GatedButton } from "@/components/ui/gated-button";
import {
  Eye,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Receipt,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { InvoiceForm } from "@/components/business/invoice-form";
import { InvoiceView } from "@/components/business/invoice-view";
import { StatusPill } from "@/components/business/status-pill";
import { INVOICE_STATUSES, invoiceBalance } from "@/lib/business/calc";
import { invoiceMessage } from "@/lib/business/print-invoice";
import { formatCurrency } from "@/lib/currency";
import { formatShortDate } from "@/lib/business/dates";
import { contactLabel, useContactOptions } from "@/hooks/use-business-data";

export default function InvoicesPage() {
  const t = useTranslations("Business.invoices");
  const tCommon = useTranslations("Business.common");
  const tGate = useTranslations("GatedButton");
  const supabase = createClient();
  const { accountId, account } = useAuth();
  const { contacts, contactById } = useContactOptions(accountId);
  const canEdit = useCan("send-messages");

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | InvoiceKind>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | InvoiceStatus>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const [viewing, setViewing] = useState<Invoice | null>(null);
  const [viewItems, setViewItems] = useState<InvoiceItem[]>([]);
  const [viewOpen, setViewOpen] = useState(false);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    const [inv, prod] = await Promise.all([
      supabase
        .from("invoices")
        .select("*")
        .eq("account_id", accountId)
        .order("created_at", { ascending: false }),
      supabase.from("products").select("*").eq("account_id", accountId).order("name"),
    ]);
    setInvoices((inv.data ?? []) as Invoice[]);
    setProducts((prod.data ?? []) as Product[]);
    setLoading(false);
  }, [supabase, accountId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (kindFilter !== "all" && inv.kind !== kindFilter) return false;
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      if (!term) return true;
      const hay = `${inv.invoice_number} ${contactLabel(inv.contact_id, contactById)}`.toLowerCase();
      return hay.includes(term);
    });
  }, [invoices, search, kindFilter, statusFilter, contactById]);

  async function openView(inv: Invoice) {
    setViewing(inv);
    setViewItems([]);
    setViewOpen(true);
    const { data } = await supabase
      .from("invoice_items")
      .select("*")
      .eq("invoice_id", inv.id)
      .order("created_at");
    setViewItems((data ?? []) as InvoiceItem[]);
  }

  async function sendInvoice(inv: Invoice) {
    if (!inv.contact_id || !accountId) {
      toast.error(t("sendFailed"));
      return;
    }
    setSendingId(inv.id);
    try {
      const { data } = await supabase
        .from("invoice_items")
        .select("*")
        .eq("invoice_id", inv.id)
        .order("created_at");
      const items = (data ?? []) as InvoiceItem[];
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact_id: inv.contact_id,
          message_type: "text",
          content_text: invoiceMessage(
            inv,
            items,
            contactLabel(inv.contact_id, contactById),
            account?.name ?? "WatKit",
          ),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(payload?.error || t("sendFailed"));
        return;
      }
      if (inv.status === "draft") {
        await supabase.from("invoices").update({ status: "sent" }).eq("id", inv.id);
      }
      toast.success(t("sentOk"));
      load();
    } catch {
      toast.error(t("sendFailed"));
    } finally {
      setSendingId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await supabase.from("invoices").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (error) {
      toast.error(tCommon("saveFailed"));
      return;
    }
    toast.success(tCommon("updated"));
    setDeleteTarget(null);
    load();
  }

  async function handleViewSent() {
    if (!viewing) return;
    const { error } = await supabase
      .from("invoices")
      .update({ status: viewing.status === "draft" ? "sent" : viewing.status })
      .eq("id", viewing.id);
    if (!error) {
      setViewing({ ...viewing, status: viewing.status === "draft" ? "sent" : viewing.status });
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <GatedButton
          canAct={canEdit}
          gateReason={tGate("reasons.manageBusiness")}
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="size-4" />
          {t("addInvoice")}
        </GatedButton>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="border-border bg-card pl-8 text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as "all" | InvoiceKind)}
          className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-sm text-foreground outline-none focus:border-primary sm:w-40"
        >
          <option value="all">{t("allKinds")}</option>
          <option value="invoice">{tCommon("kinds.invoice")}</option>
          <option value="quotation">{tCommon("kinds.quotation")}</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | InvoiceStatus)}
          className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-sm text-foreground outline-none focus:border-primary sm:w-40"
        >
          <option value="all">{tCommon("allStatuses")}</option>
          {INVOICE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {tCommon(`statuses.${s}`)}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-muted-foreground">{t("colNumber")}</TableHead>
              <TableHead className="text-muted-foreground">{t("colType")}</TableHead>
              <TableHead className="hidden text-muted-foreground md:table-cell">
                {t("colCustomer")}
              </TableHead>
              <TableHead className="text-muted-foreground">{t("colStatus")}</TableHead>
              <TableHead className="text-right text-muted-foreground">
                {t("colTotal")}
              </TableHead>
              <TableHead className="hidden text-right text-muted-foreground lg:table-cell">
                {t("colPaid")}
              </TableHead>
              <TableHead className="hidden text-muted-foreground lg:table-cell">
                {t("colDue")}
              </TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow className="border-border">
                <TableCell colSpan={8} className="py-12 text-center">
                  <Loader2 className="mx-auto size-6 animate-spin text-primary" />
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow className="border-border">
                <TableCell colSpan={8} className="py-12 text-center">
                  <Receipt className="mx-auto size-8 text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    {invoices.length === 0 ? t("empty") : t("emptyFiltered")}
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((inv) => (
                <TableRow
                  key={inv.id}
                  className="cursor-pointer border-border hover:bg-muted/50"
                  onClick={() => openView(inv)}
                >
                  <TableCell className="font-mono text-xs font-medium text-foreground">
                    {inv.invoice_number}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                      {tCommon(`kinds.${inv.kind}`)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                    {contactLabel(inv.contact_id, contactById)}
                  </TableCell>
                  <TableCell>
                    <StatusPill
                      status={inv.status}
                      label={tCommon(`statuses.${inv.status}`)}
                    />
                  </TableCell>
                  <TableCell className="text-right text-sm font-medium text-foreground">
                    {formatCurrency(inv.total, inv.currency)}
                  </TableCell>
                  <TableCell className="hidden text-right text-xs text-muted-foreground lg:table-cell">
                    {formatCurrency(inv.amount_paid, inv.currency)}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                    {formatShortDate(inv.due_date)}
                    {inv.kind === "invoice" &&
                      inv.status !== "paid" &&
                      inv.status !== "cancelled" &&
                      inv.due_date &&
                      new Date(inv.due_date + "T23:59:59").getTime() < Date.now() &&
                      invoiceBalance(inv.total, inv.amount_paid) > 0 && (
                        <span className="ml-1 text-red-500">•</span>
                      )}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-foreground"
                          />
                        }
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="border-border bg-popover">
                        <DropdownMenuItem
                          onClick={() => openView(inv)}
                          className="text-popover-foreground"
                        >
                          <Eye className="size-4" />
                          {t("view")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={!canEdit}
                          onClick={() => {
                            setEditing(inv);
                            setFormOpen(true);
                          }}
                          className="text-popover-foreground"
                        >
                          <Pencil className="size-4" />
                          {tCommon("edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={!canEdit || !inv.contact_id || sendingId === inv.id}
                          onClick={() => sendInvoice(inv)}
                          className="text-popover-foreground"
                        >
                          {sendingId === inv.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Send className="size-4" />
                          )}
                          {t("sendWhatsApp")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-border" />
                        <DropdownMenuItem
                          variant="destructive"
                          disabled={!canEdit}
                          onClick={() => setDeleteTarget(inv)}
                        >
                          <Trash2 className="size-4" />
                          {tCommon("delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <InvoiceForm
        open={formOpen}
        onOpenChange={setFormOpen}
        invoice={editing}
        contacts={contacts}
        products={products}
        onSaved={load}
      />

      <InvoiceView
        open={viewOpen}
        onOpenChange={setViewOpen}
        invoice={viewing}
        items={viewItems}
        contactName={
          viewing ? contactLabel(viewing.contact_id, contactById) : ""
        }
        contactId={viewing?.contact_id ?? null}
        canSend={canEdit}
        onSent={handleViewSent}
      />

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="border-border bg-popover text-popover-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground">{t("deleteTitle")}</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t("deleteDesc", { number: deleteTarget?.invoice_number ?? "" })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-border bg-popover/50">
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              {tCommon("cancel")}
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting && <Loader2 className="size-4 animate-spin" />}
              {tCommon("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
