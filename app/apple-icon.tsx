import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Same design as app/icon.svg, drawn larger and without rounded corners
// (iOS applies its own mask to home-screen icons).
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0c0c0c",
        }}
      >
        <svg width="132" height="132" viewBox="4 4 24 24">
          <path
            d="M7 10l6 6-6 6"
            fill="none"
            stroke="#6ee787"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M16 22h9" stroke="#e3b341" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size,
  );
}
