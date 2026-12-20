"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTranslations } from "next-intl";
import type { ActivityLogEntry } from "@/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { History, Loader2 } from "lucide-react";
import { formatDateTime } from "@/lib/business/dates";

const ENTITY_TYPES = [
  "orders",
  "invoices",
  "tasks",
  "appointments",
  "products",
] as const;

export default function ActivityPage() {
  const t = useTranslations("Business.activity");
  const supabase = createClient();
  const { accountId } = useAuth();

  const [rows, setRows] = useState<ActivityLogEntry[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState<string>("all");

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    const { data } = await supabase
      .from("activity_log")
      .select("*")
      .eq("account_id", accountId)
      .order("created_at", { ascending: false })
      .limit(300);
    const entries = (data ?? []) as ActivityLogEntry[];
    setRows(entries);
    const userIds = [...new Set(entries.map((e) => e.user_id).filter(Boolean))] as string[];
    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .in("user_id", userIds);
      const map: Record<string, string> = {};
      (profiles ?? []).forEach((p) => {
        map[p.user_id as string] = (p.full_name as string) || (p.email as string);
      });
      setNames(map);
    }
    setLoading(false);
  }, [supabase, accountId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const filtered = useMemo(
    () =>
      entityFilter === "all"
        ? rows
        : rows.filter((r) => r.entity_type === entityFilter),
    [rows, entityFilter],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <select
        value={entityFilter}
        onChange={(e) => setEntityFilter(e.target.value)}
        className="h-9 w-56 rounded-lg border border-border bg-card px-2.5 text-sm text-foreground outline-none focus:border-primary"
      >
        <option value="all">{t("filterAll")}</option>
        {ENTITY_TYPES.map((e) => (
          <option key={e} value={e}>
            {t(`entity.${e}`)}
          </option>
        ))}
      </select>

      <div className="overflow-hidden rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-muted-foreground">{t("colWhen")}</TableHead>
              <TableHead className="text-muted-foreground">{t("colWho")}</TableHead>
              <TableHead className="text-muted-foreground">{t("colEntity")}</TableHead>
              <TableHead className="text-muted-foreground">{t("colAction")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow className="border-border">
                <TableCell colSpan={4} className="py-12 text-center">
                  <Loader2 className="mx-auto size-6 animate-spin text-primary" />
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow className="border-border">
                <TableCell colSpan={4} className="py-12 text-center">
                  <History className="mx-auto size-8 text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">{t("empty")}</p>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.id} className="border-border hover:bg-muted/50">
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatDateTime(row.created_at)}
                  </TableCell>
                  <TableCell className="text-sm text-foreground">
                    {row.user_id ? names[row.user_id] || "—" : "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {t(`entity.${row.entity_type}`)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 font-medium capitalize text-foreground">
                      {row.action}
                    </span>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
