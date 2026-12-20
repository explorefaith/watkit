"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCan } from "@/hooks/use-can";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Order, OrderItem, OrderStatus, Product } from "@/types";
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
  FilePlus2,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { OrderForm } from "@/components/business/order-form";
import { StatusPill } from "@/components/business/status-pill";
import { ORDER_STATUSES } from "@/lib/business/calc";
import { formatCurrency } from "@/lib/currency";
import { formatShortDate } from "@/lib/business/dates";
import { contactLabel, useContactOptions } from "@/hooks/use-business-data";

export default function OrdersPage() {
  const t = useTranslations("Business.orders");
  const tCommon = useTranslations("Business.common");
  const tGate = useTranslations("GatedButton");
  const supabase = createClient();
  const { accountId } = useAuth();
  const { contacts, contactById } = useContactOptions(accountId);
  const canEdit = useCan("send-messages");

  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    const [o, p] = await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .eq("account_id", accountId)
        .order("created_at", { ascending: false }),
      supabase.from("products").select("*").eq("account_id", accountId).order("name"),
    ]);
    setOrders((o.data ?? []) as Order[]);
    setProducts((p.data ?? []) as Product[]);
    setLoading(false);
  }, [supabase, accountId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!term) return true;
      const hay = `${o.order_number} ${contactLabel(o.contact_id, contactById)}`.toLowerCase();
      return hay.includes(term);
    });
  }, [orders, search, statusFilter, contactById]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await supabase.from("orders").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (error) {
      toast.error(tCommon("saveFailed"));
      return;
    }
    toast.success(tCommon("updated"));
    setDeleteTarget(null);
    load();
  }

  async function convertToInvoice(order: Order) {
    if (!accountId) return;
    setConvertingId(order.id);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        toast.error(tCommon("notSignedIn"));
        return;
      }
      const { data: itemRows } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", order.id)
        .order("created_at");
      const items = (itemRows ?? []) as OrderItem[];
      const today = new Date();
      const due = new Date(today);
      due.setDate(due.getDate() + 7);
      const { data: invoice, error } = await supabase
        .from("invoices")
        .insert({
          user_id: user.id,
          account_id: accountId,
          contact_id: order.contact_id,
          order_id: order.id,
          kind: "invoice",
          status: "draft",
          currency: order.currency,
          subtotal: order.subtotal,
          tax: 0,
          total: order.total,
          amount_paid: 0,
          issued_at: today.toISOString().slice(0, 10),
          due_date: due.toISOString().slice(0, 10),
          notes: order.notes,
        })
        .select("id, invoice_number")
        .single();
      if (error || !invoice) {
        toast.error(tCommon("saveFailed"));
        return;
      }
      if (items.length > 0) {
        const { error: itemErr } = await supabase.from("invoice_items").insert(
          items.map((it) => ({
            invoice_id: (invoice as { id: string }).id,
            description: it.name,
            quantity: it.quantity,
            unit_price: it.unit_price,
          })),
        );
        if (itemErr) {
          toast.error(tCommon("saveFailed"));
          return;
        }
      }
      toast.success(
        t("converted", {
          number: (invoice as { invoice_number: string }).invoice_number,
        }),
      );
    } finally {
      setConvertingId(null);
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
          onClick={openCreate}
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="size-4" />
          {t("addOrder")}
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | OrderStatus)}
          className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-sm text-foreground outline-none focus:border-primary sm:w-48"
        >
          <option value="all">{tCommon("allStatuses")}</option>
          {ORDER_STATUSES.map((s) => (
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
              <TableHead className="text-muted-foreground">{t("colOrder")}</TableHead>
              <TableHead className="hidden text-muted-foreground md:table-cell">
                {t("colCustomer")}
              </TableHead>
              <TableHead className="text-muted-foreground">{t("colStatus")}</TableHead>
              <TableHead className="text-right text-muted-foreground">
                {t("colTotal")}
              </TableHead>
              <TableHead className="hidden text-muted-foreground lg:table-cell">
                {t("colExpected")}
              </TableHead>
              <TableHead className="hidden text-muted-foreground lg:table-cell">
                {t("colCreated")}
              </TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow className="border-border">
                <TableCell colSpan={7} className="py-12 text-center">
                  <Loader2 className="mx-auto size-6 animate-spin text-primary" />
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow className="border-border">
                <TableCell colSpan={7} className="py-12 text-center">
                  <ShoppingCart className="mx-auto size-8 text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    {orders.length === 0 ? t("empty") : t("emptyFiltered")}
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((order) => (
                <TableRow key={order.id} className="border-border hover:bg-muted/50">
                  <TableCell className="font-mono text-xs font-medium text-foreground">
                    {order.order_number}
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                    {contactLabel(order.contact_id, contactById)}
                  </TableCell>
                  <TableCell>
                    <StatusPill
                      status={order.status}
                      label={tCommon(`statuses.${order.status}`)}
                    />
                  </TableCell>
                  <TableCell className="text-right text-sm font-medium text-foreground">
                    {formatCurrency(order.total, order.currency)}
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">
                    {formatShortDate(order.expected_delivery)}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                    {formatShortDate(order.created_at)}
                  </TableCell>
                  <TableCell>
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
                          disabled={!canEdit}
                          onClick={() => {
                            setEditing(order);
                            setFormOpen(true);
                          }}
                          className="text-popover-foreground"
                        >
                          <Pencil className="size-4" />
                          {tCommon("edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={!canEdit || convertingId === order.id}
                          onClick={() => convertToInvoice(order)}
                          className="text-popover-foreground"
                        >
                          {convertingId === order.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <FilePlus2 className="size-4" />
                          )}
                          {t("convertToInvoice")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-border" />
                        <DropdownMenuItem
                          variant="destructive"
                          disabled={!canEdit}
                          onClick={() => setDeleteTarget(order)}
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

      <OrderForm
        open={formOpen}
        onOpenChange={setFormOpen}
        order={editing}
        contacts={contacts}
        products={products}
        onSaved={load}
      />

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="border-border bg-popover text-popover-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground">{t("deleteTitle")}</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t("deleteDesc", { number: deleteTarget?.order_number ?? "" })}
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
