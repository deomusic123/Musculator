import { ImageResponse } from "next/og";

const GLYPH = "M102 354V158h62l70 109 70-109h62v196h-56V246l-60 90h-32l-60-90v108z";

/** Renders the app icon as a PNG. `maskable` keeps a full-bleed square for Android masks. */
export function renderAppIcon(size: number, { rounded = false }: { rounded?: boolean } = {}) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundImage: "linear-gradient(145deg, #5ee2a8 0%, #12a46b 55%, #0a7a4d 100%)",
          borderRadius: rounded ? size * 0.225 : 0,
        }}
      >
        <svg width={size} height={size} viewBox="0 0 512 512">
          <path d={GLYPH} fill="#ffffff" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
