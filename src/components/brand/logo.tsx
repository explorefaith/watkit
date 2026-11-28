// WatKit brand mark — a WhatsApp-style speech bubble carrying a "W".
//
// The mark is drawn with paths (not a font glyph) so it renders
// identically everywhere: favicon (ImageResponse), landing navbar,
// sidebar, auth pages. `WatKitMark` is the icon alone; `WatKitLogo`
// pairs it with the sans-bold wordmark.

export function WatKitMark({
  size = 32,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const uid = "wk";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-g`} x1="4" y1="4" x2="44" y2="44">
          <stop offset="0" stopColor="#3dbd85" />
          <stop offset="1" stopColor="#1c6f4d" />
        </linearGradient>
        <linearGradient id={`${uid}-s`} x1="8" y1="2" x2="8" y2="0.6">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Speech bubble with a bottom-left tail */}
      <path
        d="M24 4C12.4 4 4 12.4 4 22.6c0 5.6 2.6 10.7 6.7 14.3L9 44l8.4-3.5c2 .6 4.3 1 6.6 1C35.6 41.5 44 33.1 44 22.6 44 12.4 35.6 4 24 4Z"
        fill={`url(#${uid}-g)`}
      />
      {/* Specular top highlight — the "liquid glass" sheen */}
      <path
        d="M24 4C12.4 4 4 12.4 4 22.6c0 1.5.2 3 .6 4.4C6.8 15.6 14.7 9 24 9c9.3 0 17.2 6.6 19.4 18 .4-1.4.6-2.9.6-4.4C44 12.4 35.6 4 24 4Z"
        fill={`url(#${uid}-s)`}
      />
      {/* W monogram */}
      <path
        d="M14.5 17.5l4 13 5.5-9 5.5 9 4-13"
        stroke="#ffffff"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WatKitLogo({
  markSize = 30,
  className,
  wordClassName,
}: {
  markSize?: number;
  className?: string;
  wordClassName?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <WatKitMark size={markSize} />
      <span
        className={`font-heading text-xl font-bold tracking-tight text-foreground ${wordClassName ?? ""}`}
      >
        WatKit
      </span>
    </span>
  );
}
