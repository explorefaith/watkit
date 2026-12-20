"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ContactOption } from "@/components/business/contact-select";
import type { MemberOption } from "@/lib/business/options";

/** Loads the account's contacts for business forms + name lookups. */
export function useContactOptions(accountId: string | null) {
  const [contacts, setContacts] = useState<ContactOption[]>([]);

  const reload = useCallback(async () => {
    if (!accountId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("contacts")
      .select("id, name, phone, email")
      .eq("account_id", accountId)
      .order("name")
      .limit(1000);
    setContacts((data ?? []) as ContactOption[]);
  }, [accountId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, [reload]);

  const contactById = useMemo(
    () => Object.fromEntries(contacts.map((c) => [c.id, c])) as Record<string, ContactOption>,
    [contacts],
  );

  return { contacts, contactById, reload };
}

/** Loads the account's members (for task / appointment assignment). */
export function useMemberOptions(accountId: string | null) {
  const [members, setMembers] = useState<MemberOption[]>([]);

  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .eq("account_id", accountId)
        .order("full_name");
      if (cancelled) return;
      setMembers((data ?? []) as MemberOption[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  const memberById = useMemo(
    () =>
      Object.fromEntries(members.map((m) => [m.user_id, m])) as Record<string, MemberOption>,
    [members],
  );

  return { members, memberById };
}

export function contactLabel(
  id: string | null,
  map: Record<string, ContactOption>,
): string {
  if (!id) return "—";
  const c = map[id];
  if (!c) return "—";
  return c.name || c.phone || "—";
}
