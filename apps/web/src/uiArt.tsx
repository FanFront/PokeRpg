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

/** Four antique-gold corner filigree brackets for ornate panels & tarot cards. */
export function CornerFiligree() {
  const path = "M1 14V4C1 2.3 2.3 1 4 1H14M4 1V4H1M4 4L8 8";
  return (
    <>
      {(["tl", "tr", "bl", "br"] as const).map((pos) => (
        <svg
          key={pos}
          className={`corner-orn ${pos}`}
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <path d={path} stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
          <rect x="6.5" y="6.5" width="2.5" height="2.5" transform="rotate(45 7.75 7.75)" fill="currentColor" opacity="0.85" />
        </svg>
      ))}
    </>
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
