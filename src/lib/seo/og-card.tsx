import { ImageResponse } from "next/og";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

export const OG_IMAGE_ALT =
  "Cadence — Bilingual Multi-Tenant Project Management & Team Collaboration SaaS";

export function renderCadenceOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "radial-gradient(circle at 18% 15%, #3B187A 0%, #150B33 45%, #0B0720 100%)",
          color: "#F8F5FF",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top Row: Brand & Live Badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "58px",
                height: "58px",
                borderRadius: "16px",
                background: "linear-gradient(135deg, #9D71E8 0%, #6A2FC8 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "34px",
                fontWeight: 800,
                color: "#FFFFFF",
                boxShadow: "0 12px 32px rgba(106, 47, 200, 0.55)",
              }}
            >
              C
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "30px",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: "#FFFFFF",
                }}
              >
                CADENCE
              </span>
              <span style={{ fontSize: "16px", color: "#C4B5FD" }}>
                Multi-Tenant Project Management SaaS
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(157, 113, 232, 0.18)",
              border: "1px solid rgba(209, 184, 255, 0.35)",
              fontSize: "17px",
              color: "#E9DDFF",
              fontWeight: 600,
            }}
          >
            EN (LTR) · FA (RTL) · Dark & Light
          </div>
        </div>

        {/* Center Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "980px",
          }}
        >
          <div
            style={{
              fontSize: "58px",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              color: "#FFFFFF",
            }}
          >
            Ship team projects faster with crystal-clear workspaces
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.45,
              color: "#D1B8FF",
            }}
          >
            Drag & Drop Kanban · Manager Task Approval Gate · 18-Permission RBAC ·
            Dual Gregorian & Jalali Calendars · Bilingual Excel Exports
          </div>
        </div>

        {/* Bottom Feature Pills & Tech Stack */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: "24px",
            borderTop: "1px solid rgba(209, 184, 255, 0.18)",
          }}
        >
          <div style={{ display: "flex", gap: "12px" }}>
            {[
              "Next.js 15",
              "React 19",
              "TypeScript",
              "Redux Toolkit",
              "Auth.js v5",
              "MongoDB",
            ].map((tech) => (
              <div
                key={tech}
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  borderRadius: "10px",
                  background: "rgba(37, 19, 77, 0.85)",
                  border: "1px solid rgba(157, 113, 232, 0.35)",
                  fontSize: "16px",
                  fontWeight: 600,
                  color: "#F2E9FF",
                }}
              >
                {tech}
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "18px",
              fontWeight: 600,
              color: "#B695F8",
            }}
          >
            cadence-murex-nine.vercel.app
          </div>
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
    }
  );
}
