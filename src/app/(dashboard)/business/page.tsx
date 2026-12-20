"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTranslations } from "next-intl";
import type { Appointment, Invoice, Order, Task } from "@/types";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import { formatDateTime, formatShortDate } from "@/lib/business/dates";
import { invoiceBalance } from "@/lib/business/calc";
import {
  contactLabel,
  useContactOptions,
} from "@/hooks/use-business-data";

const QUICK_LINKS = [
  { href: "/orders", key: "orders" },
  { href: "/invoices", key: "invoices" },
  { href: "/tasks", key: "tasks" },
  { href: "/appointments", key: "appointments" },
  { href: "/catalog", key: "catalog" },
  { href: "/reports", key: "reports" },
] as const;

export default function BusinessOverviewPage() {
  const t = useTranslations("Business.overview");
  const supabase = createClient();
  const { accountId, defaultCurrency } = useAuth();
  const { contactById } = useContactOptions(accountId);

  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    const now = new Date();
    const [o, inv, tk, ap] = await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .eq("account_id", accountId)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("invoices")
        .select("*")
        .eq("account_id", accountId)
        .order("created_at", { ascending: false }),
      supabase.from("tasks").select("*").eq("account_id", accountId),
      supabase
        .from("appointments")
        .select("*")
        .eq("account_id", accountId)
        .gte("starts_at", now.toISOString())
        .order("starts_at", { ascending: true })
        .limit(5),
    ]);
    setOrders((o.data ?? []) as Order[]);
    setInvoices((inv.data ?? []) as Invoice[]);
    setTasks((tk.data ?? []) as Task[]);
    setAppointments((ap.data ?? []) as Appointment[]);
    setLoading(false);
  }, [supabase, accountId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const revenueMonth = orders
    .filter(
      (o) =>
        o.status !== "cancelled" &&
        new Date(o.created_at).getTime() >= monthStart,
    )
    .reduce((a, o) => a + Number(o.total || 0), 0);
  const openTasks = tasks.filter((tk) => tk.status === "open");
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const todayTasks = openTasks
    .filter((tk) => tk.due_at && new Date(tk.due_at).getTime() <= endOfToday.getTime())
    .sort(
      (a, b) =>
        new Date(a.due_at as string).getTime() - new Date(b.due_at as string).getTime(),
    )
    .slice(0, 6);
  const overdueCount = openTasks.filter(
    (tk) => tk.due_at && new Date(tk.due_at).getTime() < now.getTime(),
  ).length;
  const unpaid = invoices
    .filter(
      (i) =>
        i.kind === "invoice" &&
        (i.status === "sent" || i.status === "partial") &&
        invoiceBalance(i.total, i.amount_paid) > 0,
    )
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));
  const outstanding = unpaid.reduce(
    (a, i) => a + invoiceBalance(i.total, i.amount_paid),
    0,
  );

  const kpis = [
    { label: t("revenueThisMonth"), value: formatCurrency(revenueMonth, defaultCurrency) },
    { label: t("openTasks"), value: String(openTasks.length) },
    { label: t("overdueTasks"), value: String(overdueCount) },
    { label: t("outstanding"), value: formatCurrency(outstanding, defaultCurrency) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map((k) => (
              <Card key={k.label} className="border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="mt-1 truncate text-lg font-semibold text-foreground">
                  {k.value}
                </p>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/50"
              >
                {t(`links.${link.key}`)}
              </Link>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-foreground">{t("todayTasks")}</h2>
                <Link href="/tasks" className="text-xs text-primary hover:underline">
                  {t("viewAll")}
                </Link>
              </div>
              {todayTasks.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{t("noTasks")}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {todayTasks.map((task) => {
                    const overdue =
                      !!task.due_at && new Date(task.due_at).getTime() < now.getTime();
                    return (
                      <li key={task.id} className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-foreground">{task.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {contactLabel(task.contact_id, contactById)}
                          </p>
                        </div>
                        <span
                          className={
                            overdue
                              ? "shrink-0 text-xs font-medium text-red-500"
                              : "shrink-0 text-xs text-muted-foreground"
                          }
                        >
                          {formatDateTime(task.due_at)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <Card className="border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-foreground">
                  {t("upcomingAppointments")}
                </h2>
                <Link href="/appointments" className="text-xs text-primary hover:underline">
                  {t("viewAll")}
                </Link>
              </div>
              {appointments.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{t("noAppointments")}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {appointments.map((appt) => (
                    <li key={appt.id} className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-foreground">{appt.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {contactLabel(appt.contact_id, contactById)}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDateTime(appt.starts_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-foreground">{t("recentOrders")}</h2>
                <Link href="/orders" className="text-xs text-primary hover:underline">
                  {t("viewAll")}
                </Link>
              </div>
              {orders.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{t("noOrders")}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {orders.slice(0, 5).map((order) => (
                    <li key={order.id} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-foreground">
                          {order.order_number}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {contactLabel(order.contact_id, contactById)} ·{" "}
                          {formatShortDate(order.created_at)}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-medium text-foreground">
                        {formatCurrency(order.total, order.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-foreground">{t("unpaidInvoices")}</h2>
                <Link href="/invoices" className="text-xs text-primary hover:underline">
                  {t("viewAll")}
                </Link>
              </div>
              {unpaid.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{t("noInvoices")}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {unpaid.slice(0, 5).map((inv) => {
                    const overdue =
                      !!inv.due_date &&
                      inv.due_date < new Date().toISOString().slice(0, 10);
                    return (
                      <li key={inv.id} className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-foreground">
                            {inv.invoice_number}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {contactLabel(inv.contact_id, contactById)}
                            {inv.due_date ? ` · ${t("due")} ${formatShortDate(inv.due_date)}` : ""}
                          </p>
                        </div>
                        <span
                          className={
                            overdue
                              ? "shrink-0 text-sm font-medium text-red-500"
                              : "shrink-0 text-sm font-medium text-foreground"
                          }
                        >
                          {formatCurrency(
                            invoiceBalance(inv.total, inv.amount_paid),
                            inv.currency,
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
