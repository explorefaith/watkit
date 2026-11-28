"use client";

// The auth pages' right-hand panel: a working two-pane miniature of
// the WatKit inbox — not a static illustration. Conversations switch,
// search filters contacts, unread badges clear on open, online status
// shows under the active contact, and the composer sends demo
// messages (each stamped "now", with a read receipt). Everything is
// in-memory — nothing touches the database.

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowUp,
  CheckCheck,
  Mail,
  MoreVertical,
  Paperclip,
  Phone,
  Search,
  Settings2,
  Users,
  Video,
} from "lucide-react";

interface DemoMessage {
  from: "them" | "me";
  key: string;
  /** Literal stamp for seeded messages; undefined renders "now". */
  time?: string;
}

interface DemoConvo {
  id: string;
  nameKey: string;
  /** Team uses an icon avatar instead of an initial. */
  initial?: string;
  icon?: "team";
  online: boolean;
  unread: number;
  previewKey: string;
  time: string;
  msgs: DemoMessage[];
}

const CONVOS: DemoConvo[] = [
  {
    id: "nazia",
    nameKey: "contactNazia",
    initial: "N",
    online: true,
    unread: 0,
    previewKey: "previewNazia",
    time: "09:41",
    msgs: [
      { from: "them", key: "previewNazia", time: "09:41" },
      { from: "me", key: "msgReply", time: "09:42" },
      { from: "them", key: "msgThanks", time: "09:43" },
    ],
  },
  {
    id: "rafi",
    nameKey: "contactRafi",
    initial: "R",
    online: true,
    unread: 1,
    previewKey: "previewRafi",
    time: "09:38",
    msgs: [
      { from: "them", key: "threadRafiA", time: "09:37" },
      { from: "me", key: "threadRafiB", time: "09:38" },
    ],
  },
  {
    id: "mitali",
    nameKey: "contactMitali",
    initial: "M",
    online: false,
    unread: 0,
    previewKey: "previewMitali",
    time: "Mon",
    msgs: [
      { from: "them", key: "threadMitaliA", time: "Mon" },
      { from: "me", key: "threadMitaliB", time: "Mon" },
    ],
  },
  {
    id: "team",
    nameKey: "contactTeam",
    icon: "team",
    online: false,
    unread: 3,
    previewKey: "previewTeam",
    time: "Sun",
    msgs: [{ from: "them", key: "previewTeam" }],
  },
  {
    id: "samiya",
    nameKey: "contactSamiya",
    initial: "S",
    online: false,
    unread: 0,
    previewKey: "previewSamiya",
    time: "Sat",
    msgs: [{ from: "them", key: "previewSamiya" }],
  },
];

// Sent messages get a short canned reply so the demo feels alive.
const REPLY_DELAY_MS = 1400;

export function AuthInboxPreview() {
  const t = useTranslations("AuthShell");
  const [activeId, setActiveId] = useState("nazia");
  const [opened, setOpened] = useState<Set<string>>(new Set(["nazia"]));
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState<Record<string, DemoMessage[]>>({});
  const repliedRef = useRef<Set<string>>(new Set());

  const convos = useMemo(
    () =>
      CONVOS.map((c) => ({
        ...c,
        unread: opened.has(c.id) ? 0 : c.unread,
        msgs: [...c.msgs, ...(sent[c.id] ?? [])],
      })),
    [opened, sent],
  );

  const visible = convos.filter((c) =>
    t(c.nameKey).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const active = convos.find((c) => c.id === activeId) ?? convos[0];

  const openConvo = (id: string) => {
    setActiveId(id);
    setOpened((prev) => new Set(prev).add(id));
    setDraft("");
  };

  const send = () => {
    const text = draft.trim();
    if (!text || !active) return;
    setSent((prev) => ({
      ...prev,
      [active.id]: [...(prev[active.id] ?? []), { from: "me", key: text }],
    }));
    setDraft("");
    // One friendly canned reply per thread — enough to feel alive,
    // little enough to stay a demo.
    if (!repliedRef.current.has(active.id)) {
      repliedRef.current.add(active.id);
      setTimeout(() => {
        setSent((prev) => ({
          ...prev,
          [active.id]: [
            ...(prev[active.id] ?? []),
            { from: "them", key: "msgThanks", timeKey: "timeNow" },
          ],
        }));
      }, REPLY_DELAY_MS);
    }
  };

  const totalUnread = convos.reduce((sum, c) => sum + c.unread, 0);

  return (
    <div className="glass-strong w-full max-w-lg overflow-hidden rounded-2xl">
      {/* Window header — mail + title, quick actions, traffic lights */}
      <div className="flex items-center justify-between border-b border-border bg-card px-4 py-2.5">
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Mail className="size-4 text-muted-foreground" />
          {t("inboxTitle")}
          {totalUnread > 0 && (
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
              {totalUnread}
            </span>
          )}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex size-7 items-center justify-center rounded-full text-muted-foreground">
            <Search className="size-3.5" />
          </span>
          <span className="flex size-7 items-center justify-center rounded-full text-muted-foreground">
            <Settings2 className="size-3.5" />
          </span>
          {/* macOS traffic lights — decorative product chrome */}
          <span aria-hidden="true" className="ml-1.5 flex gap-1.5">
            <span className="size-2.5 rounded-full bg-red-400" />
            <span className="size-2.5 rounded-full bg-status-warning" />
            <span className="size-2.5 rounded-full bg-status-good" />
          </span>
        </span>
      </div>

      <div className="flex flex-col sm:flex-row">
        {/* Contact pane */}
        <div className="flex min-w-0 flex-col sm:w-[44%] sm:border-r sm:border-border">
          <div className="border-b border-border px-3 py-2.5 sm:border-b-0">
            <div className="flex items-center gap-2 rounded-lg bg-muted px-2.5 py-1.5">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchPlaceholder")}
                className="w-full min-w-0 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <ul className="max-h-[168px] overflow-y-auto sm:max-h-none sm:flex-1">
            {visible.map((c) => {
              const isActive = c.id === activeId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => openConvo(c.id)}
                    aria-current={isActive ? "true" : undefined}
                    className={`flex w-full items-center gap-2.5 border-b border-border px-3 py-2.5 text-left transition-colors hover:bg-muted/60 sm:border-b ${
                      isActive ? "bg-primary-soft" : ""
                    }`}
                  >
                    <span className="relative shrink-0">
                      <span
                        className={`flex size-9 items-center justify-center rounded-full text-xs font-semibold ${
                          c.icon === "team"
                            ? "bg-muted text-muted-foreground"
                            : isActive
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {c.icon === "team" ? (
                          <Users className="size-4" />
                        ) : (
                          c.initial
                        )}
                      </span>
                      {c.online && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-status-good"
                          title={t("statusOnline")}
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-medium text-foreground">
                          {t(c.nameKey)}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {c.time}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {t(c.previewKey)}
                      </span>
                    </span>
                    {c.unread > 0 && (
                      <span
                        aria-label={t("unreadAria", { count: c.unread })}
                        className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground"
                      >
                        {c.unread}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && (
              <li className="px-4 py-6 text-center text-xs text-muted-foreground">
                {t("noResults")}
              </li>
            )}
          </ul>
        </div>

        {/* Conversation pane */}
        <div className="flex min-w-0 flex-1 flex-col border-t border-border sm:border-t-0">
          {/* Active contact header */}
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                {active?.initial ?? ""}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {active ? t(active.nameKey) : ""}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  {active?.online && (
                    <span className="size-1.5 rounded-full bg-status-good" />
                  )}
                  {active?.online ? t("statusOnline") : ""}
                </span>
              </span>
            </span>
            {/* Decorative call chrome — part of the product look */}
            <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-muted-foreground">
              <span className="flex size-7 items-center justify-center rounded-full hover:bg-muted">
                <Phone className="size-3.5" />
              </span>
              <span className="flex size-7 items-center justify-center rounded-full hover:bg-muted">
                <Video className="size-3.5" />
              </span>
              <span className="flex size-7 items-center justify-center rounded-full hover:bg-muted">
                <MoreVertical className="size-3.5" />
              </span>
            </span>
          </div>

          {/* Thread */}
          <div className="min-h-[210px] flex-1 space-y-2.5 px-4 py-3.5">
            {active?.msgs.map((m, i) => {
              const stamp = m.time ?? t("timeNow");
              return m.from === "them" ? (
                <div key={`${active.id}-m${i}`} className="max-w-[88%]">
                  <div className="rounded-xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-foreground">
                    {t(m.key)}
                  </div>
                  <p className="mt-0.5 text-right text-[10px] text-muted-foreground">
                    {stamp}
                  </p>
                </div>
              ) : (
                <div key={`${active.id}-m${i}`} className="ml-auto max-w-[88%]">
                  <div className="rounded-xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
                    <div className="flex items-end gap-2">
                      <span>{t(m.key)}</span>
                      <CheckCheck className="size-3.5 shrink-0 text-primary-foreground/70" />
                    </div>
                  </div>
                  <p className="mt-0.5 text-right text-[10px] text-muted-foreground">
                    {stamp}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Composer */}
          <form
            className="flex items-center gap-2 border-t border-border px-3.5 py-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground"
            >
              <Paperclip className="size-4" />
            </span>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t("composerPlaceholder")}
              aria-label={t("composerPlaceholder")}
              className="h-9 min-w-0 flex-1 rounded-full border border-input bg-card px-3.5 text-xs text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
            />
            <button
              type="submit"
              aria-label={t("sendAria")}
              title={t("sendAria")}
              disabled={!draft.trim()}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
            >
              <ArrowUp className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
