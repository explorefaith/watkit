"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCan } from "@/hooks/use-can";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Appointment } from "@/types";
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
  CalendarDays,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { AppointmentForm } from "@/components/business/appointment-form";
import { StatusPill } from "@/components/business/status-pill";
import { formatDateTime } from "@/lib/business/dates";
import {
  contactLabel,
  useContactOptions,
  useMemberOptions,
} from "@/hooks/use-business-data";

type ApptFilter = "upcoming" | "all" | "past";

export default function AppointmentsPage() {
  const t = useTranslations("Business.appointments");
  const tCommon = useTranslations("Business.common");
  const tGate = useTranslations("GatedButton");
  const supabase = createClient();
  const { accountId } = useAuth();
  const { contacts, contactById } = useContactOptions(accountId);
  const { members, memberById } = useMemberOptions(accountId);
  const canEdit = useCan("send-messages");

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ApptFilter>("upcoming");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Appointment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    const { data } = await supabase
      .from("appointments")
      .select("*")
      .eq("account_id", accountId)
      .order("starts_at", { ascending: true });
    setAppointments((data ?? []) as Appointment[]);
    setLoading(false);
  }, [supabase, accountId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const [now] = useState(() => Date.now());
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return appointments.filter((a) => {
      const start = new Date(a.starts_at).getTime();
      if (filter === "upcoming" && start < now) return false;
      if (filter === "past" && start >= now) return false;
      if (!term) return true;
      const hay = `${a.title} ${a.location ?? ""} ${a.notes ?? ""} ${contactLabel(
        a.contact_id,
        contactById,
      )}`.toLowerCase();
      return hay.includes(term);
    });
  }, [appointments, search, filter, contactById, now]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await supabase
      .from("appointments")
      .delete()
      .eq("id", deleteTarget.id);
    setDeleting(false);
    if (error) {
      toast.error(tCommon("saveFailed"));
      return;
    }
    toast.success(tCommon("updated"));
    setDeleteTarget(null);
    load();
  }

  const filters: { id: ApptFilter; label: string }[] = [
    { id: "upcoming", label: t("filterUpcoming") },
    { id: "past", label: t("filterPast") },
    { id: "all", label: t("filterAll") },
  ];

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
          {t("addAppointment")}
        </GatedButton>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="border-border bg-card pl-8 text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={
                filter === f.id
                  ? "rounded-md bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary"
                  : "rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              }
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-muted-foreground">{t("colWhen")}</TableHead>
              <TableHead className="text-muted-foreground">{t("colTitle")}</TableHead>
              <TableHead className="hidden text-muted-foreground md:table-cell">
                {t("colContact")}
              </TableHead>
              <TableHead className="hidden text-muted-foreground lg:table-cell">
                {t("colAssignee")}
              </TableHead>
              <TableHead className="text-muted-foreground">{t("colStatus")}</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow className="border-border">
                <TableCell colSpan={6} className="py-12 text-center">
                  <Loader2 className="mx-auto size-6 animate-spin text-primary" />
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow className="border-border">
                <TableCell colSpan={6} className="py-12 text-center">
                  <CalendarDays className="mx-auto size-8 text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    {appointments.length === 0 ? t("empty") : t("emptyFiltered")}
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((appt) => {
                const assignee = appt.assigned_to
                  ? memberById[appt.assigned_to]
                  : null;
                return (
                  <TableRow key={appt.id} className="border-border hover:bg-muted/50">
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(appt.starts_at)}
                      {appt.ends_at && (
                        <span className="block text-[11px]">
                          → {formatDateTime(appt.ends_at)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium text-foreground">{appt.title}</p>
                      {appt.location && (
                        <p className="text-xs text-muted-foreground">{appt.location}</p>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                      {contactLabel(appt.contact_id, contactById)}
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">
                      {assignee ? assignee.full_name || assignee.email : tCommon("unassigned")}
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        status={appt.status}
                        label={tCommon(`statuses.${appt.status}`)}
                      />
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
                              setEditing(appt);
                              setFormOpen(true);
                            }}
                            className="text-popover-foreground"
                          >
                            <Pencil className="size-4" />
                            {tCommon("edit")}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator className="bg-border" />
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={!canEdit}
                            onClick={() => setDeleteTarget(appt)}
                          >
                            <Trash2 className="size-4" />
                            {tCommon("delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <AppointmentForm
        open={formOpen}
        onOpenChange={setFormOpen}
        appointment={editing}
        contacts={contacts}
        members={members}
        onSaved={load}
      />

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="border-border bg-popover text-popover-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground">{t("deleteTitle")}</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t("deleteDesc", { title: deleteTarget?.title ?? "" })}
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
