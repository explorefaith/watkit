"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTranslations } from "next-intl";
import type {
  Appointment,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  Order,
  OrderItem,
  OrderStatus,
  Task,
} from "@/types";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Download, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import {
  INVOICE_STATUSES,
  ORDER_STATUSES,
  invoiceBalance,
} from "@/lib/business/calc";
import { daysAgoIso } from "@/lib/business/dates";
import { downloadCsv, toCsv } from "@/lib/business/csv";
import { StatusPill } from "@/components/business/status-pill";
import {
  contactLabel,
  useContactOptions,
  useMemberOptions,
} from "@/hooks/use-business-data";

type Range = 7 | 30 | 90;

export default function ReportsPage() {
  const t = useTranslations("Business.reports");
  const tCommon = useTranslations("Business.common");
  const supabase = createClient();
  const { accountId, defaultCurrency } = useAuth();
  const { contactById } = useContactOptions(accountId);
  const { members } = useMemberOptions(accountId);

  const [range, setRange] = useState<Range>(30);
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    const since = daysAgoIso(range);
    const [o, inv, tk, ap] = await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .eq("account_id", accountId)
        .gte("created_at", since)
        .order("created_at", { ascending: false }),
      supabase
        .from("invoices")
        .select("*")
        .eq("account_id", accountId)
        .gte("created_at", since)
        .order("created_at", { ascending: false }),
      supabase.from("tasks").select("*").eq("account_id", accountId),
      supabase
        .from("appointments")
        .select("*")
        .eq("account_id", accountId)
        .order("starts_at", { ascending: true }),
    ]);
    const orderRows = (o.data ?? []) as Order[];
    const invoiceRows = (inv.data ?? []) as Invoice[];
    setOrders(orderRows);
    setInvoices(invoiceRows);
    setTasks((tk.data ?? []) as Task[]);
    setAppointments((ap.data ?? []) as Appointment[]);

    const orderIds = orderRows.map((row) => row.id);
    const invoiceIds = invoiceRows.map((row) => row.id);
    const [oi, ii] = await Promise.all([
      orderIds.length > 0
        ? supabase.from("order_items").select("*").in("order_id", orderIds)
        : Promise.resolve({ data: [] }),
      invoiceIds.length > 0
        ? supabase.from("invoice_items").select("*").in("invoice_id", invoiceIds)
        : Promise.resolve({ data: [] }),
    ]);
    setOrderItems((oi.data ?? []) as OrderItem[]);
    setInvoiceItems((ii.data ?? []) as InvoiceItem[]);
    setLoading(false);
  }, [supabase, accountId, range]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const stats = useMemo(() => {
    const since = daysAgoIso(range);
    const activeOrders = orders.filter((o) => o.status !== "cancelled");
    const revenue = activeOrders.reduce((a, o) => a + Number(o.total || 0), 0);
    const ordersCount = activeOrders.length;
    const avgOrder = ordersCount > 0 ? revenue / ordersCount : 0;

    const realInvoices = invoices.filter(
      (i) => i.kind === "invoice" && i.status !== "cancelled",
    );
    const invoiced = realInvoices.reduce((a, i) => a + Number(i.total || 0), 0);
    const collected = realInvoices.reduce((a, i) => a + Number(i.amount_paid || 0), 0);
    const outstanding = realInvoices
      .filter((i) => i.status === "sent" || i.status === "partial")
      .reduce((a, i) => a + invoiceBalance(i.total, i.amount_paid), 0);
    const today = new Date().toISOString().slice(0, 10);
    const overdueInvoices = realInvoices.filter(
      (i) =>
        (i.status === "sent" || i.status === "partial") &&
        !!i.due_date &&
        i.due_date < today &&
        invoiceBalance(i.total, i.amount_paid) > 0,
    ).length;

    const tasksDone = tasks.filter(
      (tk) => tk.status === "done" && !!tk.completed_at && tk.completed_at >= since,
    ).length;
    const tasksOpen = tasks.filter((tk) => tk.status === "open").length;
    const apptCount = appointments.filter(
      (a) => new Date(a.starts_at).getTime() >= new Date(since).getTime(),
    ).length;

    // Revenue per day (local date keys).
    const byDay = new Map<string, number>();
    const dayCount = range;
    const dayKeys: string[] = [];
    for (let i = dayCount - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate(),
      ).padStart(2, "0")}`;
      dayKeys.push(key);
      byDay.set(key, 0);
    }
    activeOrders.forEach((o) => {
      const d = new Date(o.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate(),
      ).padStart(2, "0")}`;
      if (byDay.has(key)) byDay.set(key, (byDay.get(key) ?? 0) + Number(o.total || 0));
    });
    const series = dayKeys.map((key) => ({
      day: new Date(`${key}T00:00:00`).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      revenue: Math.round((byDay.get(key) ?? 0) * 100) / 100,
    }));

    const orderByStatus = ORDER_STATUSES.map((status) => {
      const rows = orders.filter((o) => o.status === status);
      return {
        status,
        count: rows.length,
        total: rows.reduce((a, o) => a + Number(o.total || 0), 0),
      };
    });
    const invoiceByStatus = INVOICE_STATUSES.map((status) => {
      const rows = invoices.filter((i) => i.status === status);
      return {
        status,
        count: rows.length,
        total: rows.reduce((a, i) => a + Number(i.total || 0), 0),
      };
    });

    const itemMap = new Map<string, { name: string; qty: number; revenue: number }>();
    orderItems.forEach((it) => {
      const current = itemMap.get(it.name) ?? { name: it.name, qty: 0, revenue: 0 };
      current.qty += Number(it.quantity || 0);
      current.revenue += Number(it.quantity || 0) * Number(it.unit_price || 0);
      itemMap.set(it.name, current);
    });
    const topItems = [...itemMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6);

    const teamTasks = members.map((m) => ({
      name: m.full_name || m.email,
      open: tasks.filter((tk) => tk.assigned_to === m.user_id && tk.status === "open")
        .length,
      done: tasks.filter(
        (tk) =>
          tk.assigned_to === m.user_id &&
          tk.status === "done" &&
          !!tk.completed_at &&
          tk.completed_at >= since,
      ).length,
    }));

    return {
      revenue,
      ordersCount,
      avgOrder,
      invoiced,
      collected,
      outstanding,
      overdueInvoices,
      tasksDone,
      tasksOpen,
      apptCount,
      series,
      orderByStatus,
      invoiceByStatus,
      topItems,
      teamTasks,
      itemCount: orderItems.length + invoiceItems.length,
    };
  }, [orders, invoices, orderItems, invoiceItems, tasks, appointments, members, range]);

  function exportOrders() {
    const rows: (string | number | null)[][] = [
      ["Order", "Date", "Customer", "Status", "Currency", "Total"],
      ...orders.map((o) => [
        o.order_number,
        o.created_at.slice(0, 10),
        contactLabel(o.contact_id, contactById),
        o.status,
        o.currency,
        o.total,
      ]),
    ];
    downloadCsv(`orders-${range}d.csv`, toCsv(rows));
  }

  function exportInvoices() {
    const rows: (string | number | null)[][] = [
      ["Number", "Type", "Date", "Customer", "Status", "Currency", "Total", "Paid", "Balance", "Due"],
      ...invoices.map((i) => [
        i.invoice_number,
        i.kind,
        i.issued_at,
        contactLabel(i.contact_id, contactById),
        i.status,
        i.currency,
        i.total,
        i.amount_paid,
        invoiceBalance(i.total, i.amount_paid),
        i.due_date ?? "",
      ]),
    ];
    downloadCsv(`invoices-${range}d.csv`, toCsv(rows));
  }

  const ranges: Range[] = [7, 30, 90];

  const kpis = [
    { label: t("revenue"), value: formatCurrency(stats.revenue, defaultCurrency) },
    { label: t("orders"), value: String(stats.ordersCount) },
    { label: t("avgOrder"), value: formatCurrency(stats.avgOrder, defaultCurrency) },
    { label: t("collected"), value: formatCurrency(stats.collected, defaultCurrency) },
    { label: t("outstanding"), value: formatCurrency(stats.outstanding, defaultCurrency) },
    { label: t("overdueInvoices"), value: String(stats.overdueInvoices) },
    { label: t("tasksDone"), value: `${stats.tasksDone} / ${stats.tasksDone + stats.tasksOpen}` },
    { label: t("appointments"), value: String(stats.apptCount) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-lg border border-border bg-card p-1">
            {ranges.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={
                  range === r
                    ? "rounded-md bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
                    : "rounded-md px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                }
              >
                {t(`range${r}`)}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={exportOrders}
            className="border-border text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Download className="size-3.5" />
            {t("exportOrders")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportInvoices}
            className="border-border text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Download className="size-3.5" />
            {t("exportInvoices")}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-border bg-card p-4"
              >
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="mt-1 truncate text-lg font-semibold text-foreground">
                  {k.value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-medium text-foreground">{t("revenueChart")}</h2>
            <div className="mt-3 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.series} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                      color: "var(--popover-foreground)",
                    }}
                    formatter={(value) => [
                      formatCurrency(Number(value) || 0, defaultCurrency),
                      t("revenue"),
                    ]}
                  />
                  <Bar dataKey="revenue" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-medium text-foreground">{t("orderStatus")}</h2>
              <div className="mt-3 space-y-1.5">
                {stats.orderByStatus.map((row) => (
                  <div
                    key={row.status}
                    className="flex items-center justify-between text-sm"
                  >
                    <StatusPill
                      status={row.status as OrderStatus}
                      label={tCommon(`statuses.${row.status}`)}
                    />
                    <span className="text-xs text-muted-foreground">
                      {row.count} ·{" "}
                      <span className="font-medium text-foreground">
                        {formatCurrency(row.total, defaultCurrency)}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-medium text-foreground">{t("invoiceStatus")}</h2>
              <div className="mt-3 space-y-1.5">
                {stats.invoiceByStatus.map((row) => (
                  <div
                    key={row.status}
                    className="flex items-center justify-between text-sm"
                  >
                    <StatusPill
                      status={row.status as InvoiceStatus}
                      label={tCommon(`statuses.${row.status}`)}
                    />
                    <span className="text-xs text-muted-foreground">
                      {row.count} ·{" "}
                      <span className="font-medium text-foreground">
                        {formatCurrency(row.total, defaultCurrency)}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-medium text-foreground">{t("topItems")}</h2>
              {stats.topItems.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{t("empty")}</p>
              ) : (
                <div className="mt-3 space-y-1.5">
                  {stats.topItems.map((it) => (
                    <div
                      key={it.name}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="truncate text-foreground">{it.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        ×{it.qty} ·{" "}
                        <span className="font-medium text-foreground">
                          {formatCurrency(it.revenue, defaultCurrency)}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-medium text-foreground">{t("teamTasks")}</h2>
              {stats.teamTasks.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{t("empty")}</p>
              ) : (
                <div className="mt-3 space-y-1.5">
                  {stats.teamTasks.map((m) => (
                    <div
                      key={m.name}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="truncate text-foreground">{m.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {t("open")}: {m.open} · {t("done")}: {m.done}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
