"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCan } from "@/hooks/use-can";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Task } from "@/types";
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
  Check,
  ListTodo,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { TaskForm } from "@/components/business/task-form";
import { StatusPill } from "@/components/business/status-pill";
import { formatDateTime } from "@/lib/business/dates";
import {
  contactLabel,
  useContactOptions,
  useMemberOptions,
} from "@/hooks/use-business-data";

type TaskFilter = "all" | "open" | "overdue" | "done";

export default function TasksPage() {
  const t = useTranslations("Business.tasks");
  const tCommon = useTranslations("Business.common");
  const tGate = useTranslations("GatedButton");
  const supabase = createClient();
  const { accountId } = useAuth();
  const { contacts, contactById } = useContactOptions(accountId);
  const { members, memberById } = useMemberOptions(accountId);
  const canEdit = useCan("send-messages");

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TaskFilter>("open");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    const { data } = await supabase
      .from("tasks")
      .select("*")
      .eq("account_id", accountId)
      .order("due_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });
    setTasks((data ?? []) as Task[]);
    setLoading(false);
  }, [supabase, accountId]);

  useEffect(() => {
    load();
  }, [load]);

  const [now] = useState(() => Date.now());
  const isOverdue = (task: Task) =>
    task.status === "open" &&
    !!task.due_at &&
    new Date(task.due_at).getTime() < now;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (filter === "open" && task.status !== "open") return false;
      if (filter === "done" && task.status !== "done") return false;
      if (filter === "overdue" && !isOverdue(task)) return false;
      if (!term) return true;
      const hay = `${task.title} ${task.notes ?? ""} ${contactLabel(
        task.contact_id,
        contactById,
      )}`.toLowerCase();
      return hay.includes(term);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, search, filter, contactById, now]);

  async function toggleDone(task: Task) {
    if (!canEdit) return;
    const next = task.status === "done" ? "open" : "done";
    const { error } = await supabase
      .from("tasks")
      .update({ status: next })
      .eq("id", task.id);
    if (error) {
      toast.error(tCommon("saveFailed"));
      return;
    }
    setTasks((prev) =>
      prev.map((row) => (row.id === task.id ? { ...row, status: next } : row)),
    );
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await supabase.from("tasks").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (error) {
      toast.error(tCommon("saveFailed"));
      return;
    }
    toast.success(tCommon("updated"));
    setDeleteTarget(null);
    load();
  }

  const filters: { id: TaskFilter; label: string }[] = [
    { id: "open", label: t("filterOpen") },
    { id: "overdue", label: t("filterOverdue") },
    { id: "done", label: t("filterDone") },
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
          {t("addTask")}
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
              <TableHead className="w-10" />
              <TableHead className="text-muted-foreground">{t("colTask")}</TableHead>
              <TableHead className="hidden text-muted-foreground md:table-cell">
                {t("colContact")}
              </TableHead>
              <TableHead className="hidden text-muted-foreground md:table-cell">
                {t("colAssignee")}
              </TableHead>
              <TableHead className="text-muted-foreground">{t("colDue")}</TableHead>
              <TableHead className="text-muted-foreground">{t("colPriority")}</TableHead>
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
                  <ListTodo className="mx-auto size-8 text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    {tasks.length === 0 ? t("empty") : t("emptyFiltered")}
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((task) => {
                const overdue = isOverdue(task);
                const assignee = task.assigned_to
                  ? memberById[task.assigned_to]
                  : null;
                return (
                  <TableRow key={task.id} className="border-border hover:bg-muted/50">
                    <TableCell>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        disabled={!canEdit}
                        onClick={() => toggleDone(task)}
                        aria-label={
                          task.status === "done" ? t("markOpen") : t("markDone")
                        }
                        className={
                          task.status === "done"
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
                            : "border-border text-muted-foreground hover:text-foreground"
                        }
                      >
                        {task.status === "done" ? (
                          <Check className="size-3.5" />
                        ) : (
                          <RotateCcw className="size-3.5 opacity-40" />
                        )}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <p
                        className={
                          task.status === "done"
                            ? "text-sm text-muted-foreground line-through"
                            : "text-sm font-medium text-foreground"
                        }
                      >
                        {task.title}
                      </p>
                      {task.notes && (
                        <p className="mt-0.5 max-w-md truncate text-xs text-muted-foreground">
                          {task.notes}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                      {contactLabel(task.contact_id, contactById)}
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                      {assignee ? assignee.full_name || assignee.email : tCommon("unassigned")}
                    </TableCell>
                    <TableCell
                      className={
                        overdue
                          ? "text-xs font-medium text-red-500"
                          : "text-xs text-muted-foreground"
                      }
                    >
                      {formatDateTime(task.due_at)}
                      {overdue && (
                        <span className="ml-1 rounded-full bg-red-500/10 px-1.5 py-0.5 text-[10px]">
                          {t("overdue")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        status={task.priority}
                        label={tCommon(`priorities.${task.priority}`)}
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
                              setEditing(task);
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
                            onClick={() => setDeleteTarget(task)}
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

      <TaskForm
        open={formOpen}
        onOpenChange={setFormOpen}
        task={editing}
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
