"use client";

// The signup brand half, rebuilt as eight FULL-SCREEN scenes — one per
// stage. No glass cards anymore: a big serif headline, a handwritten
// wire diagram (sketchy nodes + dashed connectors that sketch the way
// WatKit works), live chips carrying whatever the form just collected,
// and a different hand-drawn illustration per scene — all floating
// directly on the accent-tinted atmosphere, spanning the whole viewport
// behind the form column.
//
// Everything is painted from live theme tokens (dark mode + the accent
// picker repaint everything) and animated with transform/opacity only.
// The scene layer is decorative ambience — aria-hidden, since the form
// half carries the functional content.

import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { AtSign, CheckCheck, Inbox, Mail, Phone, ShieldCheck, Users } from "lucide-react";
import { DUR, EASE, STAGE_ACCENTS } from "@/lib/design-tokens";
import { cn } from "@/lib/utils";
import { ageFromDob, type WizardData } from "@/components/auth/signup/signup-data";

export interface SideProps {
  data: WizardData;
  /** 0–3 password score, mirrored live into the vault scene. */
  strength: 0 | 1 | 2 | 3;
  /** True the moment the OTP verifies — drives the wave. */
  otpVerified: boolean;
  otpCount: number;
}

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** Gentle infinite float — off entirely for reduced-motion users. */
function Float({
  delay = 0,
  duration = 5,
  className,
  children,
}: {
  delay?: number;
  duration?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      animate={reduce ? undefined : { y: [0, -6, 0] }}
      transition={{ duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}

/** Springy entrance for scene innards. */
function Pop({
  delay = 0,
  y = 12,
  className,
  children,
}: {
  delay?: number;
  y?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: DUR.pop, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Small floating chip — an element, not a container. */
function Chip({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/70 px-3.5 py-1.5 text-sm font-medium text-foreground shadow-sm backdrop-blur-sm",
        className,
      )}
    >
      {children}
    </span>
  );
}

// --- hand-drawn geometry -----------------------------------------------------

/** A wobbly closed path approximating an ellipse — sketchbook ellipse. */
function roughEllipsePath(cx: number, cy: number, rx: number, ry: number, seed = 1) {
  const N = 26;
  let d = "";
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
    const wob =
      1 + 0.032 * Math.sin(seed * 12.9 + i * 2.7) + 0.02 * Math.sin(seed * 5.1 + i * 4.9);
    const x = cx + Math.cos(a) * rx * wob;
    const y = cy + Math.sin(a) * ry * wob;
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d} Z`;
}

/** A bowed quadratic curve between two points — hand-stroked connector. */
function bowPath(x1: number, y1: number, x2: number, y2: number, bend = 16) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / len) * bend;
  const cy = my + (dx / len) * bend;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

/** Trim the connector to just outside a node's ellipse. */
function rimPoint(from: { x: number; y: number }, to: { x: number; y: number }, pad = 8) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: from.x + (dx / len) * pad, y: from.y + (dy / len) * pad };
}

/** Hand-drawn arrowhead — two slightly unequal strokes. */
function Arrowhead({ x, y, angle, color }: { x: number; y: number; angle: number; color: string }) {
  const a1 = angle + Math.PI - 0.5;
  const a2 = angle + Math.PI + 0.45;
  const l1 = 11;
  const l2 = 8.5;
  return (
    <g stroke={color} strokeWidth="1.8" strokeLinecap="round" fill="none">
      <line x1={x} y1={y} x2={x + Math.cos(a1) * l1} y2={y + Math.sin(a1) * l1} />
      <line x1={x} y1={y} x2={x + Math.cos(a2) * l2} y2={y + Math.sin(a2) * l2} />
    </g>
  );
}

interface WireNode {
  label: string;
  x: number;
  y: number;
}

/**
 * The handwritten wire diagram — sketchy ellipses joined by dashed,
 * slowly-marching connectors with little arrowheads. `active` marks the
 * node this stage is about; it takes the accent color and a soft pulse.
 */
function WireDiagram({
  nodes,
  edges,
  active,
  className,
  compact = false,
}: {
  nodes: WireNode[];
  edges: Array<{ from: number; to: number; bend?: number }>;
  active: number;
  className?: string;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const rx = compact ? 52 : 60;
  const ry = compact ? 25 : 27;
  const pad = reduce ? undefined : { animation: "wk-march 1.4s linear infinite" };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 560 300"
      className={cn("h-full w-full overflow-visible", className)}
      fill="none"
    >
      {edges.map((e, i) => {
        const a = nodes[e.from];
        const b = nodes[e.to];
        const p1 = rimPoint(a, b, rx + 6);
        const p2 = rimPoint(b, a, rx + 6);
        const isActive = e.from === active || e.to === active;
        const color = isActive
          ? "color-mix(in srgb, var(--primary) 70%, transparent)"
          : "color-mix(in srgb, var(--muted-foreground) 45%, transparent)";
        const bend = e.bend ?? 18;
        const mx = (p1.x + p2.x) / 2 + (-(p2.y - p1.y) / Math.hypot(p2.x - p1.x, p2.y - p1.y)) * bend;
        const my = (p1.y + p2.y) / 2 + ((p2.x - p1.x) / Math.hypot(p2.x - p1.x, p2.y - p1.y)) * bend;
        return (
          <motion.g
            key={`e${i}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.45 + i * 0.18 }}
          >
            <path
              d={bowPath(p1.x, p1.y, p2.x, p2.y, bend)}
              stroke={color}
              strokeWidth="1.7"
              strokeDasharray="7 7"
              strokeLinecap="round"
              style={pad}
            />
            <Arrowhead x={p2.x} y={p2.y} angle={Math.atan2(p2.y - my, p2.x - mx)} color={color} />
          </motion.g>
        );
      })}
      {nodes.map((n, i) => {
        const isActive = i === active;
        return (
          <motion.g
            key={`n${i}`}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.25 + i * 0.14 }}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          >
            {isActive && (
              <motion.ellipse
                cx={n.x}
                cy={n.y}
                rx={rx + 12}
                ry={ry + 12}
                fill="var(--primary-soft)"
                animate={reduce ? undefined : { opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              />
            )}
            <path
              d={roughEllipsePath(n.x, n.y, rx, ry, i + 3)}
              stroke={isActive ? "var(--primary)" : "color-mix(in srgb, var(--muted-foreground) 55%, transparent)"}
              strokeWidth={isActive ? 2 : 1.6}
              fill={isActive ? "color-mix(in srgb, var(--primary) 8%, var(--card))" : "color-mix(in srgb, var(--card) 62%, transparent)"}
              strokeLinejoin="round"
            />
            <text
              x={n.x}
              y={n.y + 5}
              textAnchor="middle"
              fontSize="15"
              fill={isActive ? "var(--primary)" : "color-mix(in srgb, var(--muted-foreground) 85%, transparent)"}
              fontWeight={isActive ? 600 : 400}
              style={{ fontFamily: "var(--font-gelasio), Georgia, serif", fontStyle: "italic" }}
            >
              {n.label}
            </text>
          </motion.g>
        );
      })}
    </svg>
  );
}

/** The italic margin note with a tiny hand-drawn pointing swoosh. */
function MarginNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Pop delay={0.7} className={cn("flex items-center gap-2", className)}>
      <svg width="34" height="26" viewBox="0 0 34 26" fill="none" aria-hidden="true" className="shrink-0 -scale-x-100">
        <path
          d="M3 22 C 12 20, 24 16, 30 5"
          stroke="var(--primary)"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeDasharray="5 5"
        />
        <path d="M26 6 L 30.5 4.5 L 30 9.5" stroke="var(--primary)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
      <span
        className="text-xl text-primary/90 sm:text-2xl"
        style={{ fontFamily: "var(--font-gelasio), Georgia, serif", fontStyle: "italic" }}
      >
        {children}
      </span>
    </Pop>
  );
}

/** The big serif headline — the scene's loudest voice. */
function SceneHead({ head, className }: { head: string; className?: string }) {
  return (
    <Pop delay={0.05} y={16} className={cn("max-w-xl", className)}>
      <h2 className="font-heading text-4xl font-bold leading-[1.1] tracking-tight text-balance text-foreground xl:text-5xl">
        {head}
      </h2>
    </Pop>
  );
}

// ---------------------------------------------------------------------------
// Decorative shape layers — one per stage, all aria-hidden
// ---------------------------------------------------------------------------

function DecoShape({ kind }: { kind: (typeof STAGE_ACCENTS)[number]["shape"] }) {
  const reduce = useReducedMotion();
  switch (kind) {
    case "blob":
      return (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 top-[6%] size-[560px] rounded-[42%_58%_55%_45%/48%_42%_58%_52%] opacity-60"
          style={{
            background:
              "radial-gradient(closest-side, var(--primary-soft-2), transparent 72%)",
          }}
          animate={reduce ? undefined : { scale: [1, 1.08, 1], rotate: [0, 8, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
      );
    case "grid":
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in srgb, var(--primary) 22%, transparent) 1.4px, transparent 1.4px)",
            backgroundSize: "26px 26px",
            maskImage:
              "radial-gradient(72% 62% at 72% 42%, black 30%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(72% 62% at 72% 42%, black 30%, transparent 100%)",
          }}
        />
      );
    case "rings":
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-12%] left-[38%] size-[560px]"
        >
          {[1, 0.72, 0.46].map((s, i) => (
            <motion.span
              key={s}
              className="absolute inset-0 rounded-full border"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--primary) 16%, transparent)",
                inset: `${(1 - s) * 190}px`,
              }}
              animate={reduce ? undefined : { scale: [1, 1.04, 1], opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 9, delay: i * 1.6, repeat: Infinity, ease: "easeInOut" }}
            />
          ))}
        </div>
      );
    case "beams":
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {[0, 1].map((i) => (
            <span
              key={i}
              className="absolute top-[-20%] h-[140%] w-52 -rotate-[24deg] opacity-45"
              style={{
                left: `${44 + i * 24}%`,
                background:
                  "linear-gradient(180deg, transparent, color-mix(in srgb, var(--primary) 16%, transparent), transparent)",
              }}
            />
          ))}
        </div>
      );
    case "arcs":
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[2%] top-1/2 size-[520px] -translate-y-1/2"
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="absolute right-0 top-0 h-full w-full rounded-full"
              style={{
                border: "2px solid color-mix(in srgb, var(--primary) 14%, transparent)",
                inset: `${i * 56}px 0 ${i * 56}px auto`,
                borderLeftColor: "transparent",
                borderLeftStyle: "hidden",
                clipPath: "inset(0 0 0 50%)",
              }}
            />
          ))}
        </div>
      );
    case "pulse":
      return (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-[62%] top-[42%] size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70"
          style={{
            background:
              "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 24%, transparent), transparent 70%)",
          }}
          animate={reduce ? undefined : { scale: [1, 1.12, 1], opacity: [0.5, 0.85, 0.5] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        />
      );
    case "circuit":
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
          preserveAspectRatio="none"
          viewBox="0 0 400 400"
        >
          {[
            "M40 320 H140 L170 290 H340",
            "M0 120 H90 L120 150 H240",
            "M300 0 V70 L260 110 V180",
          ].map((d, i) => (
            <g key={i}>
              <path
                d={d}
                fill="none"
                stroke="color-mix(in srgb, var(--primary) 30%, transparent)"
                strokeWidth="1.5"
                strokeDasharray="5 7"
                style={
                  reduce
                    ? undefined
                    : {
                        animation: `wk-march 1.6s linear infinite`,
                        animationDelay: `${i * 0.4}s`,
                      }
                }
              />
              <circle
                cx={i === 0 ? 340 : i === 1 ? 240 : 260}
                cy={i === 0 ? 290 : i === 1 ? 150 : 180}
                r="3"
                fill="color-mix(in srgb, var(--primary) 45%, transparent)"
              />
            </g>
          ))}
        </svg>
      );
    case "rays":
      return (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-[64%] top-[48%] size-[700px] -translate-x-1/2 -translate-y-1/2 opacity-50"
          style={{
            background:
              "conic-gradient(from 0deg, transparent 0deg, color-mix(in srgb, var(--primary) 10%, transparent) 12deg, transparent 24deg, transparent 48deg, color-mix(in srgb, var(--primary) 10%, transparent) 60deg, transparent 72deg, transparent 96deg, color-mix(in srgb, var(--primary) 10%, transparent) 108deg, transparent 120deg, transparent 144deg, color-mix(in srgb, var(--primary) 10%, transparent) 156deg, transparent 168deg, transparent 192deg, color-mix(in srgb, var(--primary) 10%, transparent) 204deg, transparent 216deg, transparent 240deg, color-mix(in srgb, var(--primary) 10%, transparent) 252deg, transparent 264deg, transparent 288deg, color-mix(in srgb, var(--primary) 10%, transparent) 300deg, transparent 312deg, transparent 336deg, color-mix(in srgb, var(--primary) 10%, transparent) 348deg, transparent 360deg)",
            maskImage: "radial-gradient(closest-side, black 20%, transparent 90%)",
            WebkitMaskImage: "radial-gradient(closest-side, black 20%, transparent 90%)",
          }}
          animate={reduce ? undefined : { rotate: 360 }}
          transition={{ duration: 90, repeat: Infinity, ease: "linear" }}
        />
      );
  }
}

// Marching dashes for connectors (CSS keyframe; injected once).
const MARCH_STYLE_ID = "wk-march-style";
if (typeof document !== "undefined" && !document.getElementById(MARCH_STYLE_ID)) {
  const style = document.createElement("style");
  style.id = MARCH_STYLE_ID;
  style.textContent =
    "@keyframes wk-march { to { stroke-dashoffset: -24; } } " +
    "@media (prefers-reduced-motion: reduce) { " +
    "[aria-hidden] path { animation: none !important; } }";
  document.head.appendChild(style);
}

// ---------------------------------------------------------------------------
// The live bits — one cluster per stage, all cardless
// ---------------------------------------------------------------------------

/** Stage 1 — the live avatar + name. */
function NameChips({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const initials =
    ((data.firstName[0] ?? "") + (data.lastName[0] ?? "")).toUpperCase() || "?";
  const fullName = `${data.firstName} ${data.lastName}`.trim();
  return (
    <div className="flex items-center gap-3">
      <motion.span
        key={initials}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 18 }}
        className="flex size-16 shrink-0 items-center justify-center rounded-full text-2xl font-semibold text-primary-foreground"
        style={{
          background:
            "linear-gradient(145deg, color-mix(in srgb, var(--primary) 72%, #ffffff), var(--primary))",
          boxShadow:
            "0 18px 40px -12px color-mix(in srgb, var(--primary) 55%, transparent)",
        }}
      >
        {initials}
      </motion.span>
      <span className="flex flex-col gap-1.5">
        <Chip>{fullName || "—"}</Chip>
        <Chip className="border-primary/30 bg-primary-soft text-primary">
          <span className="size-1.5 rounded-full bg-primary" />
          {t("s1NewHere")}
        </Chip>
      </span>
    </div>
  );
}

/** Stage 2 — the live handle chip. */
function HandleChip({ data }: SideProps) {
  const handle = data.username ? `@${data.username}` : "@username";
  return (
    <Chip className="border-primary/30 bg-primary-soft px-4 py-2 text-base text-primary">
      <AtSign className="size-4" />
      {handle}
    </Chip>
  );
}

/** Stage 3 — the live age + gender chips. */
function AboutChips({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const wizardT = useTranslations("SignupWizard");
  const age = ageFromDob(data.dob);
  const genderLabel =
    data.gender === "pnts"
      ? wizardT("genderPNTS")
      : data.gender === "female"
        ? wizardT("genderFemale")
        : data.gender === "male"
          ? wizardT("genderMale")
          : wizardT("genderNonBinary");
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {age !== null && (
        <Chip className="border-primary/30 bg-primary-soft text-primary">
          {t("s3Age", { age })}
        </Chip>
      )}
      <Chip>{genderLabel}</Chip>
    </div>
  );
}

/** Stage 4 — the mail chip with shimmering code dots. */
function MailChip({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-col gap-2.5">
      <Chip className="gap-2.5 px-4 py-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Mail className="size-4" />
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-semibold">{t("s4Subject")}</span>
          <span className="text-xs text-muted-foreground">
            {data.email || "you@example.com"}
          </span>
        </span>
        <span className="flex gap-1 pl-1">
          {Array.from({ length: 6 }).map((_, i) => (
            <motion.span
              key={i}
              className="size-2 rounded-full bg-primary"
              animate={reduce ? undefined : { opacity: [0.25, 1, 0.25] }}
              transition={{ duration: 1.6, delay: i * 0.18, repeat: Infinity, ease: "easeInOut" }}
            />
          ))}
        </span>
      </Chip>
    </div>
  );
}

/** Stage 5 — the live vault bars + shield. */
function VaultBars({ strength }: SideProps) {
  const barColor =
    strength === 1
      ? "var(--status-critical)"
      : strength === 2
        ? "var(--status-warning)"
        : "var(--primary)";
  return (
    <div className="flex items-center gap-4">
      <div className="flex w-44 gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((seg) => (
          <span key={seg} className="h-2.5 flex-1 overflow-hidden rounded-full bg-border">
            <motion.span
              className="block h-full w-full origin-left rounded-full"
              style={{ background: barColor }}
              initial={false}
              animate={{ scaleX: seg <= strength ? 1 : 0 }}
              transition={{ duration: 0.5, ease: EASE }}
            />
          </span>
        ))}
      </div>
      <motion.span
        initial={false}
        animate={{
          scale: strength === 3 ? [1, 1.15, 1] : 1,
          opacity: strength === 3 ? 1 : 0.4,
        }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <ShieldCheck
          className="size-7"
          style={{ color: strength === 3 ? "var(--primary)" : "var(--muted-foreground)" }}
        />
      </motion.span>
    </div>
  );
}

/** Stage 6 — the code strip; checkmarks sweep across on verify. */
function CodeStrip({ otpCount, otpVerified }: SideProps) {
  const reduce = useReducedMotion();
  const slots = Math.max(6, otpCount);
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: slots }).map((_, i) => (
        <motion.span
          key={i}
          className={cn(
            "flex h-11 w-9 items-center justify-center rounded-lg border text-sm font-semibold backdrop-blur-sm",
            otpVerified
              ? "border-primary/45 bg-primary-soft text-primary"
              : "border-border/80 bg-card/60 text-foreground",
          )}
          initial={{ opacity: 0.25 }}
          animate={
            otpVerified
              ? { opacity: 1, scale: [1, 1.12, 1] }
              : reduce
                ? { opacity: 0.6 }
                : { opacity: [0.25, 0.9, 0.25], scale: [0.96, 1.06, 0.96] }
          }
          transition={{
            duration: otpVerified ? 0.5 : 2.4,
            delay: otpVerified ? i * 0.05 : i * 0.28,
            repeat: otpVerified ? 0 : Infinity,
            ease: "easeInOut",
          }}
        >
          {otpVerified ? "✓" : "•"}
        </motion.span>
      ))}
    </div>
  );
}

/** Stage 7 — the live connected chip + honest ghost channels. */
function ConnectChips({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const number = data.whatsapp ? `${data.whatsappDial} ${data.whatsapp}` : null;
  return (
    <div className="flex flex-col items-start gap-3">
      {number ? (
        <motion.span
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-4 py-1.5 text-sm font-medium text-primary"
        >
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          {t("s7Connected")} — {number}
        </motion.span>
      ) : (
        <Chip>{t("s7Connect")}</Chip>
      )}
      <div className="flex items-center gap-2.5">
        {[Phone, Inbox].map((Icon, i) => (
          <span
            key={i}
            className="flex size-9 items-center justify-center rounded-xl border border-dashed border-border/80 text-muted-foreground/60"
            title={t("s7Later")}
          >
            <Icon className="size-4" />
          </span>
        ))}
        <span className="text-xs text-muted-foreground/80">{t("s7Later")}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hand-drawn illustrations — a different one per stage
// ---------------------------------------------------------------------------

const SK = {
  stroke: "color-mix(in srgb, var(--primary) 62%, transparent)",
  soft: "color-mix(in srgb, var(--primary) 26%, transparent)",
  faint: "color-mix(in srgb, var(--muted-foreground) 55%, transparent)",
};

function SketchBox({ viewBox, className, children }: { viewBox: string; className?: string; children: React.ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={viewBox}
      fill="none"
      className={cn("overflow-visible", className)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

function VignetteBadge() {
  return (
    <SketchBox viewBox="0 0 200 170" className="w-44 rotate-[-5deg]">
      <path d="M96 6 C 60 10, 30 34, 26 74" stroke={SK.faint} strokeWidth="1.6" strokeDasharray="6 6" />
      <rect x="34" y="34" width="132" height="104" rx="14" stroke={SK.stroke} strokeWidth="2.2" fill="color-mix(in srgb, var(--card) 55%, transparent)" />
      <path d={roughEllipsePath(74, 78, 21, 21, 2)} stroke={SK.stroke} strokeWidth="1.8" />
      <path d="M66 74 q 8 -8 16 0" stroke={SK.stroke} strokeWidth="1.6" />
      <circle cx="70" cy="72" r="1.6" fill={SK.stroke} />
      <circle cx="78" cy="72" r="1.6" fill={SK.stroke} />
      <path d="M108 64 h44 M108 78 h36 M108 92 h44" stroke={SK.faint} strokeWidth="2" />
      <path d="M60 112 h84" stroke={SK.soft} strokeWidth="2.4" />
      <path d="M100 6 l-4 28 m8 -28 l4 28" stroke={SK.faint} strokeWidth="1.8" />
      <circle cx="100" cy="38" r="4" stroke={SK.stroke} strokeWidth="1.8" />
    </SketchBox>
  );
}

function VignetteBubbles() {
  return (
    <SketchBox viewBox="0 0 210 160" className="w-48">
      <path d={roughEllipsePath(72, 62, 52, 34, 4)} stroke={SK.stroke} strokeWidth="2" />
      <path d="M52 92 l-10 18 24 -10" stroke={SK.stroke} strokeWidth="1.8" />
      <path d="M52 54 h30 m-30 12 h20" stroke={SK.faint} strokeWidth="2" />
      <text x="130" y="52" fontSize="22" fill="var(--primary)" style={{ fontFamily: "var(--font-gelasio), Georgia, serif", fontStyle: "italic" }}>
        @
      </text>
      <path d={roughEllipsePath(146, 96, 44, 28, 6)} stroke={SK.soft} strokeWidth="2" />
      <path d="M170 120 l12 14 -22 -6" stroke={SK.soft} strokeWidth="1.8" />
      <path d="M124 92 h34 m-34 10 h24" stroke={SK.faint} strokeWidth="2" />
      <path d="M20 130 q 30 12 60 4" stroke={SK.faint} strokeWidth="1.4" strokeDasharray="5 6" />
    </SketchBox>
  );
}

function VignetteProfileCard() {
  return (
    <SketchBox viewBox="0 0 200 170" className="w-44 rotate-[4deg]">
      <rect x="30" y="26" width="140" height="112" rx="12" stroke={SK.stroke} strokeWidth="2.2" />
      <path d={roughEllipsePath(66, 62, 18, 18, 3)} stroke={SK.stroke} strokeWidth="1.8" />
      <path d="M56 100 h-2 m0 0 a14 14 0 0 1 28 0" stroke={SK.faint} strokeWidth="1.8" />
      <path d="M96 56 h56 M96 70 h44" stroke={SK.faint} strokeWidth="2" />
      <path d={roughEllipsePath(150, 112, 17, 13, 8)} stroke={SK.soft} strokeWidth="1.8" />
      <path d="M144 110 l4 5 8 -8" stroke="var(--primary)" strokeWidth="1.8" />
      <path d="M40 132 h96" stroke={SK.soft} strokeWidth="2.4" />
      <path d="M178 20 q 8 10 2 22" stroke={SK.faint} strokeWidth="1.4" strokeDasharray="4 5" />
    </SketchBox>
  );
}

function VignetteEnvelope() {
  return (
    <SketchBox viewBox="0 0 220 170" className="w-52">
      <rect x="26" y="58" width="104" height="72" rx="10" stroke={SK.stroke} strokeWidth="2.2" />
      <path d="M26 72 L70 104 a8 8 0 0 0 12 0 L126 72" stroke={SK.stroke} strokeWidth="1.9" />
      <path d="M132 44 C 156 30, 180 30, 198 44" stroke={SK.faint} strokeWidth="1.6" strokeDasharray="6 7" />
      <path d={roughEllipsePath(168, 52, 24, 15, 9)} stroke={SK.stroke} strokeWidth="1.8" transform="rotate(-14 168 52)" />
      <path d="M156 44 l14 12 12 -18" stroke={SK.stroke} strokeWidth="1.5" />
      <path d="M150 132 q 20 10 44 6" stroke={SK.soft} strokeWidth="1.6" strokeDasharray="5 6" />
      <circle cx="196" cy="120" r="3" fill={SK.soft} />
      <circle cx="206" cy="102" r="2" fill={SK.faint} />
    </SketchBox>
  );
}

function VignetteVault() {
  return (
    <SketchBox viewBox="0 0 200 170" className="w-44">
      <rect x="52" y="66" width="84" height="68" rx="12" stroke={SK.stroke} strokeWidth="2.2" />
      <path d="M68 66 v-12 a26 26 0 0 1 52 0 v12" stroke={SK.stroke} strokeWidth="2" />
      <circle cx="94" cy="98" r="13" stroke={SK.stroke} strokeWidth="1.9" />
      <path d="M94 106 v10" stroke={SK.stroke} strokeWidth="2.4" />
      <path d={roughEllipsePath(158, 130, 19, 8, 11)} stroke={SK.faint} strokeWidth="1.6" transform="rotate(18 158 130)" />
      <path d="M144 118 l12 10" stroke={SK.faint} strokeWidth="1.6" />
      <path d="M30 40 q 8 -12 22 -10" stroke={SK.soft} strokeWidth="1.6" strokeDasharray="5 6" />
      <path d="M42 118 l-12 16 m18 -12 l-12 18" stroke={SK.soft} strokeWidth="1.4" strokeDasharray="4 5" />
    </SketchBox>
  );
}

function VignetteOpenEnvelope() {
  return (
    <SketchBox viewBox="0 0 220 160" className="w-52">
      <path d="M40 96 L110 130 L180 96" stroke={SK.stroke} strokeWidth="2.2" />
      <path d="M40 96 v-34 l70 -34 70 34 v34" stroke={SK.stroke} strokeWidth="2" />
      <path d="M40 62 l70 34 70 -34" stroke={SK.faint} strokeWidth="1.5" strokeDasharray="5 6" />
      <rect x="82" y="30" width="56" height="22" rx="5" stroke={SK.stroke} strokeWidth="1.7" transform="rotate(-4 110 41)" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={90 + i * 11} y={34} width="7" height="12" rx="2" fill={SK.soft} transform={`rotate(-4 ${110 + (i - 1.5) * 11} 41)`} />
      ))}
      <path d="M196 44 l6 -8 m-6 0 l6 8" stroke={SK.faint} strokeWidth="1.4" />
      <path d="M28 132 h60" stroke={SK.soft} strokeWidth="2" strokeDasharray="6 6" />
    </SketchBox>
  );
}

function VignettePhone() {
  return (
    <SketchBox viewBox="0 0 190 190" className="w-40">
      <rect x="56" y="30" width="72" height="130" rx="16" stroke={SK.stroke} strokeWidth="2.2" />
      <path d="M84 42 h16" stroke={SK.faint} strokeWidth="2" />
      <path d={roughEllipsePath(92, 96, 22, 14, 12)} stroke={SK.soft} strokeWidth="1.8" />
      <path d="M78 92 h24 m-24 9 h16" stroke={SK.faint} strokeWidth="1.8" />
      <path d={roughEllipsePath(38, 66, 17, 11, 13)} stroke={SK.stroke} strokeWidth="1.8" />
      <path d="M24 62 h20 m-20 8 h14" stroke={SK.faint} strokeWidth="1.6" />
      <path d={roughEllipsePath(150, 132, 17, 11, 14)} stroke={SK.stroke} strokeWidth="1.8" />
      <path d="M138 128 h20 m-20 8 h12" stroke={SK.faint} strokeWidth="1.6" />
      <path d="M20 150 q 12 10 26 6" stroke={SK.soft} strokeWidth="1.5" strokeDasharray="5 6" />
    </SketchBox>
  );
}

function VignetteRocket() {
  return (
    <SketchBox viewBox="0 0 190 200" className="w-40">
      <path d="M96 18 C 116 44, 122 84, 106 122 L 86 122 C 70 84, 76 44, 96 18 Z" stroke={SK.stroke} strokeWidth="2.2" />
      <path d={roughEllipsePath(96, 66, 12, 12, 15)} stroke={SK.stroke} strokeWidth="1.7" />
      <path d="M86 122 l-18 26 20 -6" stroke={SK.stroke} strokeWidth="1.9" />
      <path d="M106 122 l18 26 -20 -6" stroke={SK.stroke} strokeWidth="1.9" />
      <path d="M96 130 q -8 22 2 40 q 10 -18 2 -40" stroke={SK.soft} strokeWidth="1.8" />
      <path d="M40 60 l14 -4 m-14 16 h12" stroke={SK.faint} strokeWidth="1.5" strokeDasharray="4 5" />
      <circle cx="152" cy="52" r="2.4" fill={SK.soft} />
      <circle cx="164" cy="88" r="2" fill={SK.faint} />
      <path d="M20 190 q 60 12 150 -4" stroke={SK.faint} strokeWidth="1.5" strokeDasharray="6 7" />
    </SketchBox>
  );
}

// ---------------------------------------------------------------------------
// Per-scene composition — headline, wire map, live chips, illustration
// ---------------------------------------------------------------------------

function SceneName({ side }: { side: SideProps }) {
  const t = useTranslations("SignupSide");
  return (
    <>
      <SceneHead head={t("s1Head")} className="absolute left-[46%] top-[9%]" />
      <MarginNote className="absolute left-[46%] top-[30%]">{t("s1Note")}</MarginNote>
      <div className="absolute left-[47%] top-[38%] w-[46%] max-w-[620px]">
        <WireDiagram
          nodes={[
            { label: t("dlYou"), x: 110, y: 80 },
            { label: t("dlWatkit"), x: 280, y: 150 },
            { label: t("dlCustomer"), x: 450, y: 80 },
          ]}
          edges={[
            { from: 0, to: 1, bend: -18 },
            { from: 1, to: 2, bend: -18 },
          ]}
          active={0}
        />
      </div>
      <Float className="absolute left-[46%] top-[74%]" delay={0.5}>
        <NameChips {...side} />
      </Float>
      <Float className="absolute bottom-[6%] right-[4%] hidden xl:block" delay={0.9} duration={6}>
        <VignetteBadge />
      </Float>
    </>
  );
}

function SceneUsername({ side }: { side: SideProps }) {
  const t = useTranslations("SignupSide");
  return (
    <>
      <SceneHead head={t("s2Head")} className="absolute left-[46%] top-[9%]" />
      <MarginNote className="absolute left-[46%] top-[30%]">{t("s2Note")}</MarginNote>
      <div className="absolute left-[47%] top-[36%] w-[46%] max-w-[620px]">
        <WireDiagram
          nodes={[
            { label: t("dlCustomer"), x: 110, y: 180 },
            { label: t("dlWatkit"), x: 280, y: 90 },
            { label: t("dlYou"), x: 450, y: 180 },
          ]}
          edges={[
            { from: 0, to: 1, bend: -16 },
            { from: 1, to: 2, bend: -16 },
          ]}
          active={2}
        />
      </div>
      <Float className="absolute left-[52%] top-[68%]" delay={0.5}>
        <HandleChip {...side} />
      </Float>
      <Float className="absolute bottom-[8%] right-[4%] hidden xl:block" delay={0.9} duration={6}>
        <VignetteBubbles />
      </Float>
    </>
  );
}

function SceneAbout({ side }: { side: SideProps }) {
  const t = useTranslations("SignupSide");
  return (
    <>
      <SceneHead head={t("s3Head")} className="absolute left-[46%] top-[9%]" />
      <MarginNote className="absolute left-[46%] top-[30%]">{t("s3Note")}</MarginNote>
      <div className="absolute left-[47%] top-[36%] w-[46%] max-w-[620px]">
        <WireDiagram
          nodes={[
            { label: t("dlYou"), x: 280, y: 84 },
            { label: t("dlBirthday"), x: 110, y: 208 },
            { label: t("dlPrefs"), x: 450, y: 208 },
          ]}
          edges={[
            { from: 0, to: 1, bend: 22 },
            { from: 0, to: 2, bend: -22 },
          ]}
          active={0}
        />
      </div>
      <Float className="absolute left-[58%] top-[72%]" delay={0.5}>
        <AboutChips {...side} />
      </Float>
      <Float className="absolute bottom-[8%] right-[4%] hidden xl:block" delay={0.9} duration={6}>
        <VignetteProfileCard />
      </Float>
    </>
  );
}

function SceneEmail({ side }: { side: SideProps }) {
  const t = useTranslations("SignupSide");
  return (
    <>
      <SceneHead head={t("s4Head")} className="absolute left-[46%] top-[9%]" />
      <MarginNote className="absolute left-[46%] top-[30%]">{t("s4Note")}</MarginNote>
      <div className="absolute left-[47%] top-[36%] w-[46%] max-w-[620px]">
        <WireDiagram
          nodes={[
            { label: t("dlEmail"), x: 110, y: 80 },
            { label: t("dlInbox"), x: 280, y: 160 },
            { label: t("dlCode"), x: 450, y: 80 },
          ]}
          edges={[
            { from: 0, to: 1, bend: -26 },
            { from: 1, to: 2, bend: -26 },
          ]}
          active={1}
        />
      </div>
      <Float className="absolute left-[47%] top-[72%]" delay={0.5}>
        <MailChip {...side} />
      </Float>
      <Float className="absolute bottom-[8%] right-[4%] hidden xl:block" delay={0.9} duration={6}>
        <VignetteEnvelope />
      </Float>
    </>
  );
}

function ScenePassword({ side }: { side: SideProps }) {
  const t = useTranslations("SignupSide");
  return (
    <>
      <SceneHead head={t("s5Head")} className="absolute left-[46%] top-[9%]" />
      <MarginNote className="absolute left-[46%] top-[30%]">{t("s5Note")}</MarginNote>
      <div className="absolute left-[47%] top-[36%] w-[46%] max-w-[620px]">
        <WireDiagram
          nodes={[
            { label: t("dlWatkit"), x: 110, y: 180 },
            { label: t("dlVault"), x: 280, y: 90 },
            { label: t("dlThreads"), x: 450, y: 180 },
          ]}
          edges={[
            { from: 0, to: 1, bend: -16 },
            { from: 1, to: 2, bend: -16 },
          ]}
          active={1}
        />
      </div>
      <Float className="absolute left-[52%] top-[70%]" delay={0.5}>
        <VaultBars {...side} />
      </Float>
      <Float className="absolute bottom-[8%] right-[4%] hidden xl:block" delay={0.9} duration={6}>
        <VignetteVault />
      </Float>
    </>
  );
}

function SceneOtp({ side }: { side: SideProps }) {
  const t = useTranslations("SignupSide");
  return (
    <>
      <SceneHead head={t("s6Head")} className="absolute left-[46%] top-[9%]" />
      <MarginNote className="absolute left-[46%] top-[30%]">{t("s6Note")}</MarginNote>
      <div className="absolute left-[47%] top-[36%] w-[46%] max-w-[620px]">
        <WireDiagram
          nodes={[
            { label: t("dlEmail"), x: 110, y: 180 },
            { label: t("dlCode"), x: 280, y: 90 },
            { label: t("dlWelcome"), x: 450, y: 180 },
          ]}
          edges={[
            { from: 0, to: 1, bend: -16 },
            { from: 1, to: 2, bend: -16 },
          ]}
          active={1}
        />
      </div>
      <Float className="absolute left-[47%] top-[72%]" delay={0.5}>
        <CodeStrip {...side} />
      </Float>
      <Float className="absolute bottom-[8%] right-[4%] hidden xl:block" delay={0.9} duration={6}>
        <VignetteOpenEnvelope />
      </Float>
    </>
  );
}

function SceneWhatsapp({ side }: { side: SideProps }) {
  const t = useTranslations("SignupSide");
  return (
    <>
      <SceneHead head={t("s7Head")} className="absolute left-[46%] top-[9%]" />
      <MarginNote className="absolute left-[46%] top-[30%]">{t("s7Note")}</MarginNote>
      <div className="absolute left-[47%] top-[36%] w-[46%] max-w-[620px]">
        <WireDiagram
          nodes={[
            { label: t("dlWhatsapp"), x: 105, y: 170 },
            { label: t("dlWatkit"), x: 280, y: 84 },
            { label: t("dlTeam"), x: 455, y: 170 },
          ]}
          edges={[
            { from: 0, to: 1, bend: -16 },
            { from: 1, to: 2, bend: -16 },
          ]}
          active={1}
        />
      </div>
      <Float className="absolute left-[47%] top-[70%]" delay={0.5}>
        <ConnectChips {...side} />
      </Float>
      <Float className="absolute bottom-[8%] right-[4%] hidden xl:block" delay={0.9} duration={6}>
        <VignettePhone />
      </Float>
    </>
  );
}

function SceneFinish() {
  const t = useTranslations("SignupSide");
  const reduce = useReducedMotion();
  const confetti = [
    { x: -70, y: -90, r: 210, s: 7, d: 0 },
    { x: 60, y: -104, r: -160, s: 6, d: 0.05 },
    { x: -40, y: -116, r: 90, s: 5, d: 0.1 },
    { x: 90, y: -72, r: 45, s: 6, d: 0.12 },
    { x: -96, y: -36, r: -80, s: 7, d: 0.16 },
    { x: 34, y: -122, r: 120, s: 5, d: 0.2 },
    { x: 104, y: -24, r: 150, s: 5, d: 0.28 },
    { x: -30, y: 60, r: -140, s: 6, d: 0.4 },
  ] as const;
  return (
    <>
      <SceneHead head={t("s8Head")} className="absolute left-[46%] top-[9%]" />
      <MarginNote className="absolute left-[46%] top-[30%]">{t("s8Note")}</MarginNote>
      <div className="absolute left-[46%] top-[36%] w-[48%] max-w-[660px]">
        <WireDiagram
          compact
          nodes={[
            { label: t("dlCustomer"), x: 80, y: 92 },
            { label: t("dlWhatsapp"), x: 200, y: 58 },
            { label: t("dlInbox"), x: 340, y: 92 },
            { label: t("dlTeam"), x: 492, y: 58 },
            { label: t("dlAuto"), x: 262, y: 226 },
            { label: t("dlBcast"), x: 430, y: 226 },
          ]}
          edges={[
            { from: 0, to: 1, bend: -10 },
            { from: 1, to: 2, bend: -10 },
            { from: 2, to: 3, bend: -10 },
            { from: 2, to: 4, bend: 14 },
            { from: 2, to: 5, bend: 14 },
          ]}
          active={2}
        />
      </div>
      {/* Check seal + tiles */}
      <Float className="absolute left-[47%] top-[76%]" delay={0.4}>
        <div className="flex items-center gap-5">
          <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
            <motion.circle
              cx="28"
              cy="28"
              r="24"
              stroke="var(--primary)"
              strokeWidth="2.5"
              fill="color-mix(in srgb, var(--primary) 10%, var(--background))"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.7, ease: EASE }}
            />
            <motion.path
              d="M17 29 L25 37 L40 20"
              stroke="var(--primary)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, ease: EASE, delay: 0.55 }}
            />
          </svg>
          <div className="flex flex-wrap gap-2.5">
            {[
              { icon: Inbox, label: t("s8TileInbox"), dot: 3 },
              { icon: Users, label: t("s8TileContacts") },
              { icon: CheckCheck, label: t("s8TilePipelines") },
            ].map((tile, i) => (
              <motion.span
                key={tile.label}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: DUR.pop, delay: 0.8 + i * 0.14, ease: EASE }}
              >
                <Chip className="relative">
                  <tile.icon className="size-4 text-primary" />
                  {tile.label}
                  {tile.dot && (
                    <span className="absolute -right-1.5 -top-1.5 flex size-4.5 items-center justify-center rounded-full bg-primary text-[9px] font-semibold text-primary-foreground">
                      {tile.dot}
                    </span>
                  )}
                </Chip>
              </motion.span>
            ))}
          </div>
        </div>
      </Float>
      {/* Confetti — one orchestrated burst */}
      <div aria-hidden="true" className="pointer-events-none absolute left-[52%] top-[16%]">
        {confetti.map((c, i) => (
          <motion.span
            key={i}
            className={cn(
              "absolute rounded-[2px]",
              i % 3 === 0 ? "bg-primary" : i % 3 === 1 ? "bg-status-warning" : "bg-primary/60",
            )}
            style={{ width: c.s, height: c.s * 1.6 }}
            initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
            animate={reduce ? { opacity: 0 } : { x: c.x, y: c.y, rotate: c.r, opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.5, delay: 0.25 + c.d, ease: "easeOut" }}
          />
        ))}
      </div>
      <Float className="absolute bottom-[8%] right-[4%] hidden xl:block" delay={0.9} duration={6}>
        <VignetteRocket />
      </Float>
    </>
  );
}

// ---------------------------------------------------------------------------
// Registry — the shell mounts one full-screen scene per stage.
// ---------------------------------------------------------------------------

export function SideScene({ stage, ...side }: SideProps & { stage: number }) {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <DecoShape kind={STAGE_ACCENTS[stage].shape} />
      {stage === 0 ? (
        <SceneName side={side} />
      ) : stage === 1 ? (
        <SceneUsername side={side} />
      ) : stage === 2 ? (
        <SceneAbout side={side} />
      ) : stage === 3 ? (
        <SceneEmail side={side} />
      ) : stage === 4 ? (
        <ScenePassword side={side} />
      ) : stage === 5 ? (
        <SceneOtp side={side} />
      ) : stage === 6 ? (
        <SceneWhatsapp side={side} />
      ) : (
        <SceneFinish />
      )}
    </div>
  );
}
