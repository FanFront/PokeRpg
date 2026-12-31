import React from "react";

const INK = "#251e38";

/**
 * Crisp 16×16 pixel-art SVG element icons matching Lumen Vale's HD-2D palette.
 */
export function PixelElementIcon({
  kind,
  size = 18,
  className = "",
}: {
  kind: number;
  size?: number;
  className?: string;
}) {
  const s = Math.max(0, Math.min(7, Math.floor(kind)));
  return (
    <svg
      className={"px-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {s === 0 && (
        <>
          {/* Fire flame */}
          <path fill={INK} d="M7 1h2v2h1v1h1v2h1v2h1v3h-1v2h-1v1h-2v1H7v-1H5v-1H4v-2H3V8h1V6h1V4h1V2h1V1z" />
          <path fill="#e34d36" d="M7 3h1v2h2v2h1v2h1v2h-1v2H9v1H7v-1H5v-2H4V9h1V7h1V5h1V3z" />
          <path fill="#ff9f38" d="M7 6h2v2h1v2h1v2H9v1H7v-1H5v-2h1V8h1V6z" />
          <path fill="#fff1a6" d="M7 9h2v2h1v1H6v-2h1V9z" />
        </>
      )}
      {s === 1 && (
        <>
          {/* Water droplet */}
          <path fill={INK} d="M7 1h2v2h1v2h1v2h1v2h1v2h-1v2h-1v1H9v1H7v-1H5v-1H4v-2H3V9h1V7h1V5h1V3h1V1z" />
          <path fill="#2d9cdb" d="M7 3h2v2h1v2h1v2h1v2h-1v2H9v1H7v-1H5v-2H4V9h1V7h1V5h1V3z" />
          <path fill="#5ee1ff" d="M7 5h1v3h1v3h1v1H6v-2H5V8h1V6h1V5z" />
          <rect fill="#e8fdff" x="6" y="7" width="2" height="3" />
          <rect fill="#ffffff" x="6" y="8" width="1" height="1" />
        </>
      )}
      {s === 2 && (
        <>
          {/* Grass sprout leaf */}
          <path fill={INK} d="M9 2h5v5h-1v2h-1v1h-2v1H8v3H6v-3H4v-1H2V8h1V6h2V5h3V3h1V2z" />
          <path fill="#3f9e52" d="M9 3h4v4h-1v2h-2v1H7V8h1V5h1V3z" />
          <path fill="#8ef264" d="M9 4h3v3h-1v1H8V5h1V4z" />
          <path fill="#5ac955" d="M3 7h3v3H4V9H3V7z" />
          <rect fill="#d9ffb8" x="9" y="5" width="2" height="1" />
          <rect fill="#a8643c" x="7" y="10" width="1" height="3" />
        </>
      )}
      {s === 3 && (
        <>
          {/* Lightning bolt */}
          <path fill={INK} d="M8 1h5v2h-1v2h-1v1h2v3h-1v1h-1v2h-1v1H9v2H6v-3h1v-2H4V7h1V5h1V3h1V2h1V1z" />
          <path fill="#f5a623" d="M8 2h4v1h-1v2h-1v2h2v1h-1v2h-1v2H8v1H7v-3h1V8H5V7h1V5h1V3h1V2z" />
          <path fill="#ffe859" d="M8 3h2v2H9v3h2v1H9v2H8V7H6V6h1V4h1V3z" />
          <rect fill="#fffce0" x="8" y="4" width="1" height="3" />
        </>
      )}
      {s === 4 && (
        <>
          {/* Rock crystal boulder */}
          <path fill={INK} d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2V2z" />
          <path fill="#805344" d="M5 3h6v1h2v7h-2v2H5v-2H3V4h2V3z" />
          <path fill="#c48a62" d="M5 3h5v1h1v4H8v2H4V4h1V3z" />
          <path fill="#f2cca0" d="M5 4h4v2H6v2H4V5h1V4z" />
          <rect fill="#ffd25e" x="9" y="8" width="2" height="2" />
          <rect fill="#fff8c4" x="9" y="8" width="1" height="1" />
        </>
      )}
      {s === 5 && (
        <>
          {/* Wind gale swirl */}
          <path fill={INK} d="M3 4h8v1h2v4h-1v1H3v1h9v1h2v2h-2v1H3v-1H2v-4h1V9h8V6H4V5H3V4z" />
          <path fill="#45bda8" d="M4 5h8v3H4V7h6V6H4V5zm-1 5h10v2H3v-2zm2 3h6v1H5v-1z" />
          <path fill="#9cfce8" d="M4 5h7v1H4V5zm0 5h8v1H4v-1z" />
          <rect fill="#ffffff" x="10" y="6" width="1" height="1" />
          <rect fill="#ffffff" x="11" y="10" width="1" height="1" />
        </>
      )}
      {s === 6 && (
        <>
          {/* Ice snowflake crystal */}
          <path fill={INK} d="M7 1h2v3h1v1h2V4h2v2h-1v1h2v2h-2v1h1v2h-2v-1h-2v1H9v3H7v-3H6v-1H4v1H2v-2h1v-1H1V7h2V6H2V4h2v1h2V4h1V1z" />
          <path fill="#4cc3f7" d="M7 2h2v4h4v2H9v6H7V8H3V6h4V2z" />
          <path fill="#8de8ff" d="M5 4h2v2h2V4h2v2H9v2h2v2H9V8H7v2H5V8h2V6H5V4z" />
          <rect fill="#ffffff" x="7" y="6" width="2" height="2" />
        </>
      )}
      {s === 7 && (
        <>
          {/* Light astral star */}
          <path fill={INK} d="M7 1h2v3h1v1h1v1h1v1h3v2h-3v1h-1v1h-1v1H9v3H7v-3H6v-1H5v-1H4V9H1V7h3V6h1V5h1V4h1V1z" />
          <path fill="#e6a82e" d="M7 2h2v3h2v2h3v2h-3v2H9v3H7v-3H5V9H2V7h3V5h2V2z" />
          <path fill="#ffe869" d="M7 4h2v2h2v2H9v2H7V8H5V6h2V4z" />
          <rect fill="#ffffff" x="7" y="6" width="2" height="2" />
        </>
      )}
    </svg>
  );
}

/** Crisp 16×16 pixel-art Lumen Shard crystal icon. */
export function PixelShardIcon({
  size = 15,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={"px-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path fill={INK} d="M7 1h2v2h1v2h1v2h1v2h-1v2h-1v2H9v2H7v-2H6v-2H5V9H4V7h1V5h1V3h1V1z" />
      <path fill="#d48c28" d="M7 3h2v2h1v2h1v2h-1v2H9v2H7v-2H6V9H5V7h1V5h1V3z" />
      <path fill="#ffe47a" d="M7 3h1v4h2v2H8v4H7V9H6V7h1V3z" />
      <rect fill="#fffce0" x="7" y="4" width="1" height="3" />
    </svg>
  );
}

/** Crisp 16×16 pixel-art Spirit Evolution Core orb icon. */
export function PixelCoreIcon({
  size = 14,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={"px-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path fill={INK} d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2V2z" />
      <path fill="#2994b2" d="M5 3h6v1h2v7h-2v2H5v-2H3V4h2V3z" />
      <path fill="#5eeeff" d="M5 4h5v1h1v4H9v2H5V9H4V5h1V4z" />
      <rect fill="#fff8c4" x="6" y="5" width="3" height="3" />
      <rect fill="#ffffff" x="6" y="5" width="1" height="2" />
    </svg>
  );
}

/** Ornate HD-2D gilded compass-star emblem for the Title Screen. */
export function TitleCrest() {
  return (
    <svg
      className="title-crest"
      viewBox="0 0 220 52"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tcGold" x1="0" y1="0" x2="220" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#c49446" />
          <stop offset="50%" stopColor="#fff1b8" />
          <stop offset="100%" stopColor="#c49446" />
        </linearGradient>
      </defs>
      <path d="M12 26H82M138 26H208" stroke="url(#tcGold)" strokeWidth="1.5" strokeOpacity="0.85" />
      <path d="M36 26H86M134 26H184" stroke="url(#tcGold)" strokeWidth="0.7" transform="translate(0 4)" strokeOpacity="0.55" />
      <circle cx="110" cy="26" r="19" stroke="url(#tcGold)" strokeWidth="1.5" fill="#0b1c22cc" />
      <circle cx="110" cy="26" r="14" stroke="url(#tcGold)" strokeWidth="0.75" strokeDasharray="3 3" strokeOpacity="0.7" />
      <path d="M110 4L114.5 21.5L132 26L114.5 30.5L110 48L105.5 30.5L88 26L105.5 21.5L110 4Z" fill="url(#tcGold)" stroke="#251e38" strokeWidth="1.2" />
      <circle cx="110" cy="26" r="3.2" fill="#fffdf0" />
      <rect x="82" y="23.5" width="5" height="5" transform="rotate(45 84.5 26)" fill="#f0cf85" />
      <rect x="133" y="23.5" width="5" height="5" transform="rotate(45 135.5 26)" fill="#f0cf85" />
      <circle cx="12" cy="26" r="2.2" fill="#f0cf85" />
      <circle cx="208" cy="26" r="2.2" fill="#f0cf85" />
    </svg>
  );
}

/** Gilded horizontal hairline divider with a centered diamond jewel. */
export function CrestDivider({ className = "" }: { className?: string }) {
  return (
    <div className={"crest-divider " + className} aria-hidden="true">
      <span className="cd-line" />
      <span className="cd-gem" />
      <span className="cd-line" />
    </div>
  );
}

/** Stepped pixel-art gilded corner brackets matching Octopath-style HD-2D JRPG frames. */
export function CornerFiligree() {
  return (
    <>
      {(["tl", "tr", "bl", "br"] as const).map((pos) => (
        <svg
          key={pos}
          className={`corner-orn ${pos}`}
          width="14"
          height="14"
          viewBox="0 0 14 14"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          <path fill={INK} d="M0 0h12v3H3v9H0V0z" />
          <path fill="currentColor" d="M1 1h10v1H2v9H1V1z" />
          <rect fill="#fff3c4" x="1" y="1" width="2" height="2" />
          <rect fill="currentColor" x="4" y="4" width="2" height="2" />
        </svg>
      ))}
    </>
  );
}

/** Crisp 16x16 pixel-art icons for all 12 passives and 10 meta upgrades. */
export function PixelStatIcon({
  stat,
  size = 18,
  className = "",
}: {
  stat: string;
  size?: number;
  className?: string;
}) {
  const s = stat || "atk";
  return (
    <svg
      className={"px-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {s === "atk" && (
        <>
          <path fill={INK} d="M10 1h5v5h-2v2h-2v2H9v1h2v2H9v1H7v-1H6v1H4v-2H2v-2h1V9H2V7h2v2h1V7h2V5h2V3h1V1z" />
          <path fill="#e3563a" d="M11 2h3v3h-2v2h-2v2H8V7h2V5h1V2z" />
          <path fill="#ffe89c" d="M12 2h2v2h-1v2h-2v2H9V7h2V5h1V2z" />
          <rect fill="#d49b3e" x="4" y="8" width="4" height="2" />
          <rect fill="#8f5b2c" x="3" y="11" width="2" height="2" />
        </>
      )}
      {s === "spd" && (
        <>
          <path fill={INK} d="M2 5h10v2h2v2h-2v2H4v2H2V5z" />
          <path fill="#52d6bd" d="M3 6h9v1h1v1h-2v1H3V6zm2 3h7v1H5V9z" />
          <rect fill="#d9fff6" x="4" y="6" width="7" height="1" />
          <rect fill="#a8ffe9" x="6" y="10" width="6" height="1" />
        </>
      )}
      {s === "cdr" && (
        <>
          <path fill={INK} d="M4 1h8v2h1v10h-1v2H4v-2H3V3h1V1z" />
          <path fill="#d4a03a" d="M5 2h6v1h1v10h-1v1H5v-1H4V3h1V2z" />
          <path fill="#14323b" d="M5 4h6v8H5V4z" />
          <path fill="#ffe869" d="M6 5h4v1H9v1H8v1h1v1h1v1H6V9h1V8h1V7H7V6H6V5z" />
          <rect fill="#fffce0" x="7" y="5" width="2" height="1" />
        </>
      )}
      {s === "hp" && (
        <>
          <path fill={INK} d="M3 2h4v1h2V2h4v1h1v5h-1v2h-2v2H9v2H7v-2H5v-2H3V8H2V3h1V2z" />
          <path fill="#cf3d54" d="M4 3h3v1h2V3h3v1h1v4h-1v2h-2v2H8v1H6v-2H4V9H3V4h1V3z" />
          <rect fill="#ff8496" x="4" y="4" width="2" height="2" />
          <rect fill="#ffe8ec" x="4" y="4" width="1" height="1" />
        </>
      )}
      {s === "magnet" && (
        <>
          <path fill={INK} d="M2 2h4v7h4V2h4v9h-2v2H4v-2H2V2z" />
          <path fill="#d94646" d="M3 5h2v5h6V5h2v5h-1v2H4v-2H3V5z" />
          <rect fill="#e6f2f5" x="3" y="3" width="2" height="2" />
          <rect fill="#e6f2f5" x="11" y="3" width="2" height="2" />
          <rect fill="#ff9e9e" x="4" y="10" width="8" height="1" />
        </>
      )}
      {s === "proj" && (
        <>
          <path fill={INK} d="M7 1h2v3h3v2h-2v3h2v2H9v3H7v-3H4V9h2V6H4V4h3V1z" />
          <path fill="#8eeeff" d="M7 2h2v3h2v1H9v3h2v1H9v3H7v-3H5V9h2V6H5V5h2V2z" />
          <rect fill="#ffffff" x="7" y="6" width="2" height="3" />
        </>
      )}
      {s === "crit" && (
        <>
          <path fill={INK} d="M6 1h4v2h2v2h2v4h-2v2h-2v2H6v-2H4v-2H2V5h2V3h2V1z" />
          <path fill="#e3a634" d="M7 2h2v2h2v2h2v2h-2v2H9v2H7v-2H5V8H3V6h2V4h2V2z" />
          <rect fill="#142d35" x="6" y="5" width="4" height="4" />
          <rect fill="#ff475e" x="7" y="6" width="2" height="2" />
          <rect fill="#fffce0" x="7" y="6" width="1" height="1" />
        </>
      )}
      {s === "luck" && (
        <>
          <path fill={INK} d="M4 2h4v2h4V2h1v4h-1v2h2v4h-4v2H6v-2H2V8h2V6H3V2h1z" />
          <path fill="#4ebf60" d="M5 3h2v3H5V3zm4 0h2v3H9V3zM3 8h4v3H3V8zm6 0h4v3H9V8z" />
          <rect fill="#a8ff8a" x="5" y="4" width="1" height="2" />
          <rect fill="#a8ff8a" x="9" y="8" width="2" height="2" />
          <rect fill="#ffe869" x="7" y="7" width="2" height="2" />
        </>
      )}
      {s === "react" && (
        <>
          <path fill={INK} d="M5 1h6v2H9v3l4 6v2H3v-2l4-6V3H5V1z" />
          <path fill="#d6eef2" d="M6 2h4v1H8v4l-4 5v1h8v-1L8 7V3H6V2z" />
          <path fill="#ff7845" d="M5 10h6v2H5v-2z" />
          <path fill="#47cfff" d="M6 8h4v2H6V8z" />
          <rect fill="#fff8c4" x="7" y="9" width="2" height="2" />
        </>
      )}
      {s === "break" && (
        <>
          <path fill={INK} d="M3 1h10v5h-2v2H9v6H7V8H5V6H3V1z" />
          <path fill="#d99d66" d="M4 2h8v3h-2v2H6V5H4V2z" />
          <rect fill="#fff1c4" x="5" y="3" width="3" height="2" />
          <rect fill="#8f5b2c" x="7" y="7" width="2" height="6" />
          <rect fill="#ffe44d" x="11" y="7" width="2" height="2" />
        </>
      )}
      {s === "shield" && (
        <>
          <path fill={INK} d="M2 2h12v6h-1v3h-2v2H9v2H7v-2H5v-2H3V8H2V2z" />
          <path fill="#4ab3d6" d="M3 3h10v5h-1v2h-2v2H8v1H6v-2H4V8H3V3z" />
          <path fill="#9ef4ff" d="M4 4h4v7H6v-1H4V4z" />
          <rect fill="#ffffff" x="5" y="5" width="2" height="3" />
        </>
      )}
      {s === "dash" && (
        <>
          <path fill={INK} d="M1 5h8V3h3v2h3v2h-3v2h3v2h-3v2H9v-2H1V5z" />
          <path fill="#78ffe0" d="M2 6h8V4h1v2h3v1h-3v2h3v1h-3v2h-1v-2H2V6z" />
          <rect fill="#ffffff" x="5" y="6" width="6" height="1" />
        </>
      )}
      {s === "greed" && (
        <>
          <path fill={INK} d="M5 1h6v2h2v2h1v6h-1v2h-2v2H5v-2H3v-2H2V5h1V3h2V1z" />
          <path fill="#d48c28" d="M5 2h6v1h1v2h1v6h-1v2h-1v1H5v-1H4v-2H3V5h1V3h1V2z" />
          <path fill="#ffe469" d="M5 4h6v8H5V4z" />
          <rect fill="#fffce0" x="7" y="5" width="2" height="6" />
        </>
      )}
      {s === "squad" && (
        <>
          <path fill={INK} d="M2 1h2v14H2V1zm2 1h10v7H4V2z" />
          <rect fill="#8f5b2c" x="3" y="2" width="1" height="12" />
          <path fill="#c94a38" d="M4 3h9v5H4V3z" />
          <rect fill="#ffe89c" x="7" y="4" width="3" height="3" />
        </>
      )}
      {s === "reroll" && (
        <>
          <path fill={INK} d="M2 2h12v12H2V2z" />
          <path fill="#e8ddc2" d="M3 3h10v10H3V3z" />
          <rect fill="#251e38" x="5" y="5" width="2" height="2" />
          <rect fill="#251e38" x="9" y="5" width="2" height="2" />
          <rect fill="#251e38" x="7" y="7" width="2" height="2" />
          <rect fill="#251e38" x="5" y="9" width="2" height="2" />
          <rect fill="#251e38" x="9" y="9" width="2" height="2" />
        </>
      )}
      {s === "revive" && (
        <>
          <path fill={INK} d="M7 1h2v3h3v2H9v8H7V6H4V4h3V1z" />
          <path fill="#ff8ea1" d="M7 2h2v3h2v1H9v7H7V6H5V5h2V2z" />
          <rect fill="#fffce0" x="7" y="4" width="2" height="3" />
        </>
      )}
      {s === "relic_luck" && (
        <>
          <path fill={INK} d="M4 1h8v2h2v4h1v2h-1v4h-2v2H4v-2H2V9H1V7h1V3h2V1z" />
          <path fill="#c9933a" d="M5 2h6v2h2v8h-2v2H5v-2H3V4h2V2z" />
          <rect fill="#14323b" x="5" y="4" width="6" height="8" />
          <path fill="#7eeeff" d="M8 4l2 4-2 4-2-4 2-4z" />
          <rect fill="#ffffff" x="7" y="7" width="2" height="2" />
        </>
      )}
      {s === "reforge" && (
        <>
          <path fill={INK} d="M7 0h2v4h2v2h4v2h-4v2H9v4H7v-4H5V8H1V6h4V4h2V0z" />
          <path fill="#e3a8ff" d="M7 2h2v4h4v2H9v4H7V8H3V6h4V2z" />
          <rect fill="#ffffff" x="7" y="6" width="2" height="2" />
        </>
      )}
    </svg>
  );
}

/** Crisp 16x16 pixel-art icons for the 6 relic set archetypes. */
export function PixelSetIcon({
  tag,
  size = 14,
  className = "",
}: {
  tag: number;
  size?: number;
  className?: string;
}) {
  const map = ["react", "break", "shield", "dash", "reforge", "luck"];
  return <PixelStatIcon stat={map[Math.max(0, Math.min(5, tag))]} size={size} className={className} />;
}

export type UiIconName =
  | "pause"
  | "play"
  | "sound_on"
  | "sound_off"
  | "home"
  | "egg"
  | "crown"
  | "sword"
  | "sparkles"
  | "refresh"
  | "skip"
  | "close"
  | "book"
  | "save"
  | "settings"
  | "flag"
  | "users"
  | "build"
  | "curse"
  | "compass"
  | "menu"
  | "wind"
  | "sun"
  | "moon"
  | "maximize"
  | "bolt"
  | "morph"
  | "capture"
  | "detonate"
  | "swap";

/** Crisp 16x16 pixel-art UI icons replacing thin vector Lucide icons in game chrome. */
export function PixelUiIcon({
  name,
  size = 16,
  className = "",
}: {
  name: UiIconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={"px-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {name === "pause" && (
        <>
          <rect fill={INK} x="3" y="2" width="4" height="12" />
          <rect fill={INK} x="9" y="2" width="4" height="12" />
          <rect fill="#f0cf85" x="4" y="3" width="2" height="10" />
          <rect fill="#f0cf85" x="10" y="3" width="2" height="10" />
          <rect fill="#fff6cc" x="4" y="3" width="1" height="4" />
          <rect fill="#fff6cc" x="10" y="3" width="1" height="4" />
        </>
      )}
      {name === "play" && (
        <>
          <path fill={INK} d="M3 1h3v2h3v2h3v2h2v2h-2v2H9v2H6v2H3V1z" />
          <path fill="currentColor" d="M4 3h2v2h3v2h3v2H9v2H6v2H4V3z" />
          <rect fill="#fff8d6" x="5" y="4" width="2" height="4" />
        </>
      )}
      {name === "sound_on" && (
        <>
          <path fill={INK} d="M2 5h3l4-3v12l-4-3H2V5z" />
          <path fill="#f0cf85" d="M3 6h2l3-2v8l-3-2H3V6z" />
          <rect fill="#8ef4de" x="11" y="5" width="1" height="6" />
          <rect fill="#8ef4de" x="13" y="3" width="1" height="10" />
        </>
      )}
      {name === "sound_off" && (
        <>
          <path fill={INK} d="M2 5h3l4-3v12l-4-3H2V5z" />
          <path fill="#9aa8ad" d="M3 6h2l3-2v8l-3-2H3V6z" />
          <path fill="#ff6b6b" d="M10 5h2v2h2v2h-2v2h-2V9h-2V7h2V5z" />
        </>
      )}
      {name === "home" && (
        <>
          <path fill={INK} d="M7 1h2v2h2v2h2v2h1v7H2V7h1V5h2V3h2V1z" />
          <path fill="#c94e36" d="M7 2h2v2h2v2h2v1H3V6h2V4h2V2z" />
          <rect fill="#e8d6b3" x="4" y="7" width="8" height="6" />
          <rect fill="#6e4728" x="7" y="9" width="2" height="4" />
        </>
      )}
      {name === "egg" && (
        <>
          <path fill={INK} d="M6 1h4v2h2v3h1v5h-1v2h-2v1H6v-1H4v-2H3V6h1V3h2V1z" />
          <path fill="#fff3d6" d="M6 2h4v2h1v2h1v5h-1v1H5v-1H4V6h1V4h1V2z" />
          <rect fill="#7de0ff" x="6" y="6" width="2" height="2" />
          <rect fill="#ffe066" x="9" y="8" width="2" height="2" />
        </>
      )}
      {name === "crown" && (
        <>
          <path fill={INK} d="M1 4h3v2h2V3h4v3h2V4h3v9H1V4z" />
          <path fill="#f0cf85" d="M2 6h2v2h2V4h4v4h2V6h2v5H2V6z" />
          <rect fill="#fff8cc" x="7" y="5" width="2" height="3" />
          <rect fill="#ff5c72" x="4" y="9" width="2" height="1" />
          <rect fill="#5eeeff" x="10" y="9" width="2" height="1" />
        </>
      )}
      {name === "sword" && <PixelStatIcon stat="atk" size={16} />}
      {name === "sparkles" && <PixelStatIcon stat="reforge" size={16} />}
      {name === "refresh" && <PixelStatIcon stat="reroll" size={16} />}
      {name === "skip" && (
        <>
          <path fill={INK} d="M2 3h2v2h2v2h2v2H6v2H4v2H2V3zm8 0h3v10h-3V3z" />
          <path fill="#f0cf85" d="M3 4h1v2h2v2H4v2H3V4zm8 0h1v8h-1V4z" />
        </>
      )}
      {name === "close" && (
        <>
          <path fill={INK} d="M2 2h4v2h4V2h4v4h-2v4h2v4h-4v-2H6v2H2v-4h2V6H2V2z" />
          <path fill="#f0cf85" d="M3 3h2v2h2v2h2V5h2V3h2v2h-2v2H9v2h2v2h2v2h-2v-2H9V9H7v2H5v2H3v-2h2V9h2V7H5V5H3V3z" />
        </>
      )}
      {name === "book" && (
        <>
          <path fill={INK} d="M2 2h12v12H2V2z" />
          <rect fill="#8f3f36" x="3" y="3" width="10" height="10" />
          <rect fill="#f0cf85" x="3" y="3" width="2" height="10" />
          <rect fill="#fff3d6" x="7" y="5" width="4" height="4" />
        </>
      )}
      {name === "save" && (
        <>
          <path fill={INK} d="M2 1h10l2 2v12H2V1z" />
          <rect fill="#3a7d8c" x="3" y="2" width="9" height="12" />
          <rect fill="#fff3d6" x="5" y="2" width="5" height="4" />
          <rect fill="#e8c47a" x="4" y="8" width="8" height="5" />
        </>
      )}
      {name === "settings" && (
        <>
          <path fill={INK} d="M6 1h4v2h2v1h2v4h-1v2h1v3h-2v2H4v-2H2v-3h1V8H2V4h2V3h2V1z" />
          <path fill="#b8c9d4" d="M7 2h2v2h2v1h2v2h-1v2h1v2h-2v1H9v2H7v-2H5v-1H3V9h1V7H3V5h2V4h2V2z" />
          <rect fill="#142d35" x="6" y="6" width="4" height="4" />
          <rect fill="#f0cf85" x="7" y="7" width="2" height="2" />
        </>
      )}
      {name === "flag" && <PixelStatIcon stat="squad" size={16} />}
      {name === "users" && (
        <>
          <path fill={INK} d="M4 2h4v4H4V2zm5 1h4v4H9V3zM2 8h8v6H2V8zm7 1h5v5H9V9z" />
          <rect fill="#ffe1ad" x="5" y="3" width="2" height="2" />
          <rect fill="#ffc38a" x="10" y="4" width="2" height="2" />
          <rect fill="#42a8b8" x="3" y="9" width="6" height="4" />
          <rect fill="#d97a4e" x="10" y="10" width="3" height="3" />
        </>
      )}
      {name === "build" && (
        <>
          <path fill={INK} d="M2 2h12v12H2V2z" />
          <rect fill="#14323b" x="3" y="3" width="10" height="10" />
          <rect fill="#f0cf85" x="4" y="4" width="3" height="3" />
          <rect fill="#5eeeff" x="9" y="4" width="3" height="3" />
          <rect fill="#95ed66" x="4" y="9" width="3" height="3" />
          <rect fill="#ff7845" x="9" y="9" width="3" height="3" />
        </>
      )}
      {name === "curse" && (
        <>
          <path fill={INK} d="M4 1h8v2h2v6h-2v2h-2v3H6v-3H4V9H2V3h2V1z" />
          <path fill="#ff476b" d="M5 2h6v2h2v4h-2v2H9v2H7v-2H5V8H3V4h2V2z" />
          <rect fill="#1a0918" x="5" y="5" width="2" height="2" />
          <rect fill="#1a0918" x="9" y="5" width="2" height="2" />
        </>
      )}
      {name === "compass" && <PixelStatIcon stat="relic_luck" size={16} />}
      {name === "menu" && (
        <>
          <rect fill={INK} x="2" y="2" width="12" height="3" />
          <rect fill={INK} x="2" y="6" width="12" height="4" />
          <rect fill={INK} x="2" y="11" width="12" height="3" />
          <rect fill="#f0cf85" x="3" y="3" width="10" height="1" />
          <rect fill="#f0cf85" x="3" y="7" width="10" height="2" />
          <rect fill="#f0cf85" x="3" y="12" width="10" height="1" />
        </>
      )}
      {name === "wind" && (
        <>
          <path fill={INK} d="M1 4h9v2H8v1H1V4zm2 4h11v2h-2v1H3V8zm1 4h7v2H4v-2z" />
          <rect fill="#8ef4de" x="2" y="4" width="7" height="1" />
          <rect fill="#e6fff9" x="8" y="3" width="2" height="2" />
          <rect fill="#8ef4de" x="4" y="8" width="9" height="1" />
          <rect fill="#e6fff9" x="12" y="7" width="2" height="2" />
          <rect fill="#f0cf85" x="5" y="12" width="5" height="1" />
        </>
      )}
      {name === "sun" && (
        <>
          <rect fill="#ffe08a" x="7" y="1" width="2" height="2" />
          <rect fill="#ffe08a" x="7" y="13" width="2" height="2" />
          <rect fill="#ffe08a" x="1" y="7" width="2" height="2" />
          <rect fill="#ffe08a" x="13" y="7" width="2" height="2" />
          <rect fill={INK} x="4" y="4" width="8" height="8" />
          <rect fill="#ffcf5c" x="5" y="5" width="6" height="6" />
          <rect fill="#fff6cc" x="6" y="6" width="3" height="3" />
        </>
      )}
      {name === "moon" && (
        <>
          <path fill={INK} d="M6 2h5v2H9v2H8v4h1v2h2v2H6v-1H4v-2H3V5h1V3h2V2z" />
          <path fill="#cfe4ff" d="M6 3h3v1H7v2H6v4h1v2h2v1H6v-1H5v-2H4V6h1V4h1V3z" />
          <rect fill="#fff8d6" x="11" y="3" width="2" height="2" />
        </>
      )}
      {name === "maximize" && (
        <>
          <path fill={INK} d="M1 1h5v2H3v3H1V1zm9 0h5v5h-2V3h-3V1zM1 10h2v3h3v2H1v-5zm12 0h2v5h-5v-2h3v-3z" />
          <path fill="#f0cf85" d="M2 2h3v1H3v2H2V2zm9 0h3v3h-1V3h-2V2zM2 11h1v2h2v1H2v-3zm11 0h1v3h-3v-1h2v-2z" />
        </>
      )}
      {name === "bolt" && (
        <>
          <path fill={INK} d="M7 1h5l-2 5h4l-7 9 1-6H3l4-8z" />
          <path fill="#ffe46b" d="M8 2h2L8 7h4l-4 5 1-4H5l3-6z" />
          <rect fill="#fffbe0" x="8" y="3" width="1" height="3" />
        </>
      )}
      {name === "morph" && (
        <>
          <path fill={INK} d="M7 1h2v2h2v2h2v6h-2v2H9v2H7v-2H5v-2H3V5h2V3h2V1z" />
          <path fill="#8ef4de" d="M7 3h2v2h2v6H9v2H7v-2H5V5h2V3z" />
          <rect fill="#fff8cc" x="7" y="5" width="2" height="4" />
        </>
      )}
      {name === "capture" && (
        <>
          <rect fill={INK} x="2" y="2" width="12" height="12" />
          <rect fill="#e85a4f" x="3" y="3" width="10" height="4" />
          <rect fill="#fff3d6" x="3" y="9" width="10" height="4" />
          <rect fill={INK} x="3" y="7" width="10" height="2" />
          <rect fill="#fffbe0" x="6" y="6" width="4" height="4" />
        </>
      )}
      {name === "detonate" && (
        <>
          <path fill={INK} d="M7 1h2v3h3V2h1v3h2v2h-3v2h3v2h-2v3h-1v-2H9v3H7v-3H4v2H3v-3H1V9h3V7H1V5h2V2h1v2h3V1z" />
          <rect fill="#6bf5ff" x="5" y="5" width="6" height="6" />
          <rect fill="#fff8cc" x="6" y="6" width="4" height="4" />
        </>
      )}
      {name === "swap" && (
        <>
          <path fill={INK} d="M2 5h8V3l4 3-4 3V7H2V5zm12 6H6v2l-4-3 4-3v2h8v2z" />
          <rect fill="#f0cf85" x="3" y="5" width="8" height="1" />
          <rect fill="#8ef4de" x="5" y="10" width="8" height="1" />
        </>
      )}
    </svg>
  );
}

/** Ornate astrolabe compass ring SVG for the mobile virtual joystick. */
export function CompassDialSvg() {
  return (
    <svg
      className="compass-dial"
      viewBox="0 0 112 112"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="56" cy="56" r="52" stroke="#e8c47a" strokeWidth="1.4" strokeOpacity="0.65" />
      <circle cx="56" cy="56" r="44" stroke="#e8c47a" strokeWidth="0.7" strokeDasharray="3 4" strokeOpacity="0.5" />
      <circle cx="56" cy="56" r="24" stroke="#e8c47a" strokeWidth="0.6" strokeOpacity="0.35" />
      {[0, 90, 180, 270].map((deg) => (
        <g key={deg} transform={`rotate(${deg} 56 56)`}>
          <path d="M56 3L59.5 10L56 13L52.5 10L56 3Z" fill="#f0cf85" opacity="0.9" />
          <line x1="56" y1="15" x2="56" y2="21" stroke="#f0cf85" strokeWidth="1" opacity="0.6" />
        </g>
      ))}
      {[45, 135, 225, 315].map((deg) => (
        <g key={deg} transform={`rotate(${deg} 56 56)`}>
          <line x1="56" y1="5" x2="56" y2="11" stroke="#f0cf85" strokeWidth="1" opacity="0.45" />
        </g>
      ))}
    </svg>
  );
}
