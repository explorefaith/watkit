"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Task, TaskPriority, TaskStatus } from "@/types";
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
import type { MemberOption } from "@/lib/business/options";
import { TASK_PRIORITIES } from "@/lib/business/calc";
import { fromDateTimeLocal, toDateTimeLocal } from "@/lib/business/dates";

interface TaskFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
  contacts: ContactOption[];
  members: MemberOption[];
  onSaved: () => void;
}

export function TaskForm({
  open,
  onOpenChange,
  task,
  contacts,
  members,
  onSaved,
}: TaskFormProps) {
  const t = useTranslations("Business.tasks");
  const tCommon = useTranslations("Business.common");
  const supabase = createClient();
  const { accountId } = useAuth();

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [contactId, setContactId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("open");
  const [dueAt, setDueAt] = useState("");
  const [saving, setSaving] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setNotes(task?.notes ?? "");
    setContactId(task?.contact_id ?? "");
    setAssignedTo(task?.assigned_to ?? "");
    setPriority(task?.priority ?? "medium");
    setStatus(task?.status ?? "open");
    setDueAt(toDateTimeLocal(task?.due_at ?? null));
  }, [open, task]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function handleSave() {
    if (!title.trim()) {
      toast.error(t("toastTitleRequired"));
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
    const payload = {
      title: title.trim(),
      notes: notes.trim() || null,
      contact_id: contactId || null,
      assigned_to: assignedTo || null,
      priority,
      status,
      due_at: fromDateTimeLocal(dueAt),
    };
    const { error } = task
      ? await supabase.from("tasks").update(payload).eq("id", task.id)
      : await supabase
          .from("tasks")
          .insert({ ...payload, user_id: user.id, account_id: accountId });
    setSaving(false);
    if (error) {
      toast.error(tCommon("saveFailed"));
      return;
    }
    toast.success(task ? tCommon("updated") : tCommon("created"));
    onOpenChange(false);
    onSaved();
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full border-border bg-popover p-0 text-popover-foreground sm:max-w-md"
      >
        <div className="flex h-full flex-col">
          <SheetHeader className="border-b border-border/50 p-4">
            <SheetTitle className="text-popover-foreground">
              {task ? t("editTask") : t("newTask")}
            </SheetTitle>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div className="grid gap-2">
              <Label className="text-muted-foreground">{tCommon("titleLabel")}</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("titlePlaceholder")}
                className="border-border bg-muted text-foreground"
              />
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
                <Label className="text-muted-foreground">{t("dueAt")}</Label>
                <Input
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  className="border-border bg-muted text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{t("priorityLabel")}</Label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary"
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {tCommon(`priorities.${p}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{t("assignee")}</Label>
                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary"
                >
                  <option value="">{tCommon("unassigned")}</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.full_name || m.email}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("status")}</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary"
                >
                  <option value="open">{tCommon("statuses.open")}</option>
                  <option value="done">{tCommon("statuses.done")}</option>
                  <option value="cancelled">{tCommon("statuses.cancelled")}</option>
                </select>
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
              {saving ? tCommon("saving") : task ? tCommon("saveChanges") : t("createTask")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
