"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Appointment, AppointmentStatus } from "@/types";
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
import { APPOINTMENT_STATUSES } from "@/lib/business/calc";
import { fromDateTimeLocal, toDateTimeLocal } from "@/lib/business/dates";

interface AppointmentFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: Appointment | null;
  contacts: ContactOption[];
  members: MemberOption[];
  onSaved: () => void;
}

export function AppointmentForm({
  open,
  onOpenChange,
  appointment,
  contacts,
  members,
  onSaved,
}: AppointmentFormProps) {
  const t = useTranslations("Business.appointments");
  const tCommon = useTranslations("Business.common");
  const supabase = createClient();
  const { accountId } = useAuth();

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [location, setLocation] = useState("");
  const [contactId, setContactId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [status, setStatus] = useState<AppointmentStatus>("scheduled");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [saving, setSaving] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setTitle(appointment?.title ?? "");
    setNotes(appointment?.notes ?? "");
    setLocation(appointment?.location ?? "");
    setContactId(appointment?.contact_id ?? "");
    setAssignedTo(appointment?.assigned_to ?? "");
    setStatus(appointment?.status ?? "scheduled");
    setStartsAt(toDateTimeLocal(appointment?.starts_at ?? null));
    setEndsAt(toDateTimeLocal(appointment?.ends_at ?? null));
  }, [open, appointment]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function handleSave() {
    if (!title.trim() || !startsAt) {
      toast.error(t("toastRequired"));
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
      location: location.trim() || null,
      contact_id: contactId || null,
      assigned_to: assignedTo || null,
      status,
      starts_at: fromDateTimeLocal(startsAt)!,
      ends_at: fromDateTimeLocal(endsAt),
    };
    if (
      payload.ends_at &&
      new Date(payload.ends_at).getTime() <= new Date(payload.starts_at).getTime()
    ) {
      toast.error(t("toastEndAfterStart"));
      setSaving(false);
      return;
    }
    const { error } = appointment
      ? await supabase
          .from("appointments")
          .update(payload)
          .eq("id", appointment.id)
      : await supabase
          .from("appointments")
          .insert({ ...payload, user_id: user.id, account_id: accountId });
    setSaving(false);
    if (error) {
      toast.error(tCommon("saveFailed"));
      return;
    }
    toast.success(appointment ? tCommon("updated") : tCommon("created"));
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
              {appointment ? t("editAppointment") : t("newAppointment")}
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
                <Label className="text-muted-foreground">{t("startsAt")}</Label>
                <Input
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="border-border bg-muted text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{t("endsAt")}</Label>
                <Input
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="border-border bg-muted text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label className="text-muted-foreground">{tCommon("status")}</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                  className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary"
                >
                  {APPOINTMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {tCommon(`statuses.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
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
            </div>

            <div className="grid gap-2">
              <Label className="text-muted-foreground">{t("location")}</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="border-border bg-muted text-foreground"
              />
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
                : appointment
                  ? tCommon("saveChanges")
                  : t("createAppointment")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
