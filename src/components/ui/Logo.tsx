/**
 * RailGo logo (inline SVG recreation in brand colors).
 * Pass `dark` for placement on the dark sidebar (light body + white wordmark).
 *
 * To use the exact raster logo instead, drop the file at `public/logo.png`
 * and swap this component's body for: <img src="/logo.png" alt="RailGo" ... />
 */
export function Logo({
  className = '',
  dark = false,
  showWordmark = true,
}: {
  className?: string;
  dark?: boolean;
  showWordmark?: boolean;
}) {
  const navy = dark ? '#cdd9e8' : '#0F4C81';
  const orange = '#F26A1B';
  const railColor = dark ? '#cdd9e8' : '#0F4C81';
  const railText = dark ? '#ffffff' : '#0F4C81';

  const viewW = showWordmark ? 300 : 150;

  return (
    <svg
      viewBox={`0 0 ${viewW} 72`}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="RailGo"
    >
      {/* speed / container bars */}
      <rect x="0" y="24" width="20" height="6" rx="3" fill={navy} />
      <rect x="0" y="35" width="30" height="6" rx="3" fill={orange} />
      <rect x="0" y="46" width="20" height="6" rx="3" fill={navy} />
      {/* locomotive body */}
      <path
        d="M36 52 L36 31 Q36 20 49 18 Q73 13 99 18 Q124 23 140 41 Q145 47 138 52 Z"
        fill={navy}
      />
      {/* windscreen */}
      <path d="M60 24 Q73 20 90 24 L96 33 L55 33 Z" fill={orange} />
      {/* headlight */}
      <circle cx="131" cy="45" r="3.2" fill={orange} />
      {/* rail */}
      <rect x="30" y="56" width="116" height="4" rx="2" fill={railColor} />
      {/* wordmark */}
      {showWordmark && (
        <text
          x="156"
          y="49"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="44"
          fontWeight="800"
          letterSpacing="-1"
        >
          <tspan fill={railText}>Rail</tspan>
          <tspan fill={orange}>Go</tspan>
        </text>
      )}
    </svg>
  );
}
