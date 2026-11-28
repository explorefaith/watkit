// Design tokens for the signup experience — the single place where
// motion timing, easing curves and the per-stage accent recipes live.
//
// Colors are deliberately NOT hex values here: the app ships five
// accent themes (emerald, violet, cobalt, amber, rose) and light/dark
// modes, so every "color" is a recipe painted from the live theme
// tokens with color-mix(). One accent change in Settings must repaint
// the whole flow — hardcoding greens would freeze it to emerald.
//
// Everything animated in the signup flow reads its duration/easing
// from here so the motion feels like one hand, not eight.

/** The signature ease — fast out, long settle. Used everywhere. */
export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Motion durations, in seconds (framer-motion units). */
export const DUR = {
  /** Step enter — slide + fade + blur settle. */
  enter: 0.5,
  /** Step exit — quick hand-off so the next stage feels eager. */
  exit: 0.22,
  /** Per-item stagger inside a stage (heading → subtext → fields). */
  stagger: 0.07,
  /** Delay before the first staggered item starts. */
  staggerDelay: 0.06,
  /** Side-panel inner elements popping in. */
  pop: 0.45,
} as const;

/** Slide distances (px) for the direction-aware step transition. */
export const SHIFT = {
  /** Left column — the form half. */
  form: 56,
  /** Right column — slightly less, so it reads as parallax. */
  side: 24,
} as const;

// ---------------------------------------------------------------------------
// Per-stage accents
//
// Each stage gets its own soft tone of the brand accent plus one
// decorative shape, so stepping forward changes the *feel* while the
// brand stays one voice. Values are full CSS backgrounds — tint is the
// wash behind the panel, glow feeds the card's halo.
// ---------------------------------------------------------------------------

export interface StageAccent {
  /** Background wash for the whole brand half. */
  tint: string;
  /** Radial halo behind the hero card. */
  glow: string;
  /** Which decorative shape layer to render. */
  shape:
    | "blob"
    | "grid"
    | "rings"
    | "beams"
    | "arcs"
    | "pulse"
    | "circuit"
    | "rays";
}

export const STAGE_ACCENTS: StageAccent[] = [
  // 1 — Name: fresh mint, a soft blob rising in the corner.
  {
    tint: "linear-gradient(165deg, color-mix(in srgb, var(--primary) 7%, var(--background)) 0%, color-mix(in srgb, var(--primary) 14%, var(--background)) 100%)",
    glow: "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 22%, transparent), transparent)",
    shape: "blob",
  },
  // 2 — Username: deep pine, a quiet dot grid.
  {
    tint: "linear-gradient(200deg, color-mix(in srgb, var(--primary) 16%, var(--background)) 0%, color-mix(in srgb, var(--primary) 8%, var(--background)) 60%, color-mix(in srgb, var(--primary) 18%, var(--background)) 100%)",
    glow: "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 26%, transparent), transparent)",
    shape: "grid",
  },
  // 3 — About: warm sage, concentric rings settling low-left.
  {
    tint: "linear-gradient(150deg, color-mix(in srgb, var(--primary) 6%, var(--background)) 0%, color-mix(in srgb, var(--primary) 18%, var(--background)) 100%)",
    glow: "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 18%, transparent), transparent)",
    shape: "rings",
  },
  // 4 — Email: cool mist, diagonal beams behind the envelope.
  {
    tint: "linear-gradient(180deg, color-mix(in srgb, var(--primary) 12%, var(--background)) 0%, color-mix(in srgb, var(--primary) 5%, var(--background)) 45%, color-mix(in srgb, var(--primary) 15%, var(--background)) 100%)",
    glow: "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 24%, transparent), transparent)",
    shape: "beams",
  },
  // 5 — Password: dusk, arcs stacking like vault doors.
  {
    tint: "linear-gradient(210deg, color-mix(in srgb, var(--primary) 18%, var(--background)) 0%, color-mix(in srgb, var(--primary) 9%, var(--background)) 55%, color-mix(in srgb, var(--primary) 20%, var(--background)) 100%)",
    glow: "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 28%, transparent), transparent)",
    shape: "arcs",
  },
  // 6 — OTP: luminous, a pulsing glow around the mail.
  {
    tint: "linear-gradient(170deg, color-mix(in srgb, var(--primary) 8%, var(--background)) 0%, color-mix(in srgb, var(--primary) 20%, var(--background)) 100%)",
    glow: "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 30%, transparent), transparent)",
    shape: "pulse",
  },
  // 7 — WhatsApp: saturated pine, circuit lines connecting nodes.
  {
    tint: "linear-gradient(190deg, color-mix(in srgb, var(--primary) 20%, var(--background)) 0%, color-mix(in srgb, var(--primary) 10%, var(--background)) 50%, color-mix(in srgb, var(--primary) 22%, var(--background)) 100%)",
    glow: "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 26%, transparent), transparent)",
    shape: "circuit",
  },
  // 8 — All set: bright celebratory wash, rays fanning out.
  {
    tint: "linear-gradient(160deg, color-mix(in srgb, var(--primary) 10%, var(--background)) 0%, color-mix(in srgb, var(--primary) 24%, var(--background)) 100%)",
    glow: "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 32%, transparent), transparent)",
    shape: "rays",
  },
];

// ---------------------------------------------------------------------------
// Shared transition recipes
// ---------------------------------------------------------------------------

/** Infinite float — used by decorative chips around the side cards. */
export const floatTransition = (duration = 5, delay = 0) => ({
  duration,
  delay,
  repeat: Infinity,
  ease: "easeInOut" as const,
});
