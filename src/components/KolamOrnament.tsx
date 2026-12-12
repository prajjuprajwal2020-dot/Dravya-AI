interface KolamProps {
  className?: string;
}

/**
 * Traditional South Indian Pulli & Sikku Kolam medallion
 * Drawn as crisp geometric rice-flour loops around symmetrical pulli dots.
 */
export function KolamMedallion({ className = 'w-14 h-14' }: KolamProps) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      {/* Outer interlocking Sikku petals */}
      <path
        d="M60 10 C74 10, 74 34, 60 34 C46 34, 46 10, 60 10 Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M60 86 C74 86, 74 110, 60 110 C46 110, 46 86, 60 86 Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M10 60 C10 46, 34 46, 34 60 C34 74, 10 74, 10 60 Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M86 60 C86 46, 110 46, 110 60 C110 74, 86 74, 86 60 Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />

      {/* Rotated 45-degree diagonal Kolam loops */}
      <g transform="rotate(45 60 60)">
        <path
          d="M60 16 C72 16, 72 38, 60 38 C48 38, 48 16, 60 16 Z"
          stroke="currentColor"
          strokeWidth="1.3"
          opacity="0.82"
        />
        <path
          d="M60 82 C72 82, 72 104, 60 104 C48 104, 48 82, 60 82 Z"
          stroke="currentColor"
          strokeWidth="1.3"
          opacity="0.82"
        />
        <path
          d="M16 60 C16 48, 38 48, 38 60 C38 72, 16 72, 16 60 Z"
          stroke="currentColor"
          strokeWidth="1.3"
          opacity="0.82"
        />
        <path
          d="M82 60 C82 48, 104 48, 104 60 C104 72, 82 72, 82 60 Z"
          stroke="currentColor"
          strokeWidth="1.3"
          opacity="0.82"
        />
      </g>

      {/* Central braided diamond */}
      <path
        d="M60 36 L84 60 L60 84 L36 60 Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle cx="60" cy="60" r="10" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />

      {/* Traditional Pulli (rice-flour grid dots) */}
      {[
        [60, 22],
        [60, 98],
        [22, 60],
        [98, 60],
        [34, 34],
        [86, 34],
        [34, 86],
        [86, 86],
        [60, 60],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="2.2" fill="currentColor" />
      ))}
    </svg>
  );
}

/**
 * Horizontal vintage South Indian Kolam divider band
 */
export function KolamDivider({ className = 'w-full' }: KolamProps) {
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-mud-400 to-lavender-400/70" />
      <svg viewBox="0 0 180 28" fill="none" className="w-40 h-7 text-mud-700 shrink-0">
        {/* Left flowing sikku wave */}
        <path
          d="M6 14 C16 4, 28 4, 38 14 C48 24, 60 24, 70 14"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M6 14 C16 24, 28 24, 38 14 C48 4, 60 4, 70 14"
          stroke="#8A68B5"
          strokeWidth="1.1"
          opacity="0.85"
        />
        <circle cx="22" cy="14" r="1.7" fill="currentColor" />
        <circle cx="54" cy="14" r="1.7" fill="#8A68B5" />

        {/* Center lotus diamond */}
        <path d="M90 3 L103 14 L90 25 L77 14 Z" stroke="currentColor" strokeWidth="1.3" />
        <circle cx="90" cy="14" r="3" fill="#8A68B5" />
        <circle cx="90" cy="14" r="6" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />

        {/* Right flowing sikku wave */}
        <path
          d="M110 14 C120 4, 132 4, 142 14 C152 24, 164 24, 174 14"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M110 14 C120 24, 132 24, 142 14 C152 4, 164 4, 174 14"
          stroke="#8A68B5"
          strokeWidth="1.1"
          opacity="0.85"
        />
        <circle cx="126" cy="14" r="1.7" fill="#8A68B5" />
        <circle cx="158" cy="14" r="1.7" fill="currentColor" />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-mud-400 to-lavender-400/70" />
    </div>
  );
}

/**
 * Corner Pulli Kolam filigree for vintage mud-brown framed plates
 */
export function KolamCorner({ className = 'w-12 h-12' }: KolamProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path d="M6 6 H38 C46 6, 46 18, 36 18 C26 18, 26 6, 18 14 C10 22, 18 28, 18 36 C18 46, 6 46, 6 38 Z" stroke="currentColor" strokeWidth="1.3" />
      <path d="M6 20 C16 20, 20 16, 20 6" stroke="currentColor" strokeWidth="1.1" opacity="0.7" />
      <circle cx="14" cy="14" r="1.8" fill="currentColor" />
      <circle cx="34" cy="12" r="1.5" fill="currentColor" opacity="0.8" />
      <circle cx="12" cy="34" r="1.5" fill="currentColor" opacity="0.8" />
    </svg>
  );
}
