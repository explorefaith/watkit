import { ImageResponse } from "next/og";

// The favicon draws the WatKit brand mark — an emerald gradient
// speech bubble carrying the white "W", matching `WatKitMark` in
// `src/components/brand/logo.tsx`. Next.js renders this at build
// time and auto-injects <link rel="icon"> into <head>.
//
// This route takes precedence over src/app/favicon.ico, which is the
// Next.js default and can stay on disk harmlessly (or be removed).

export const runtime = "edge";
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #3dbd85 0%, #1c6f4d 100%)",
          borderRadius: 7,
        }}
      >
        <svg
          width="26"
          height="26"
          viewBox="0 0 48 48"
          fill="none"
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* W monogram — the bubble shape is carried by the gradient square */}
          <path d="M14.5 17.5l4 13 5.5-9 5.5 9 4-13" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
