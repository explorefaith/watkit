"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export interface ContactOption {
  id: string;
  name: string | null;
  phone: string;
  email?: string | null;
}

interface ContactSelectProps {
  contacts: ContactOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder: string;
  searchPlaceholder?: string;
  className?: string;
}

/** Search + native select over the account's contacts. Native select keeps
 * keyboard/mobile behaviour simple and matches DealForm's contact picker. */
export function ContactSelect({
  contacts,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  className,
}: ContactSelectProps) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return contacts;
    return contacts.filter((c) => {
      const hay = `${c.name ?? ""} ${c.phone ?? ""} ${c.email ?? ""}`.toLowerCase();
      return hay.includes(term);
    });
  }, [contacts, search]);

  const valueMissing =
    value !== "" && !filtered.some((c) => c.id === value);

  return (
    <div className={className}>
      {contacts.length > 8 && (
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-8 border-border bg-muted pl-8 text-sm text-foreground"
          />
        </div>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary"
      >
        <option value="">{placeholder}</option>
        {valueMissing && <option value={value}>—</option>}
        {filtered.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name || c.phone}
          </option>
        ))}
      </select>
    </div>
  );
}
