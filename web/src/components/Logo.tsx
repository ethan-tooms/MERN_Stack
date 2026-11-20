/** PinPoint mark: a white scoreboard tile with a pin flag slotted into it. */
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="4" fill="#fffdf7" />
      <rect x="2" y="27" width="28" height="3" rx="1.5" fill="#000" opacity=".14" />
      <path d="M2 16h28" stroke="#000" strokeOpacity=".12" strokeWidth="1" />
      <path d="M12 7v18" stroke="#0f3a2a" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M13.2 7.2 23 10.9l-9.8 3.8Z" fill="#c8262c" />
      <ellipse cx="12" cy="25" rx="4.2" ry="1.3" fill="#0f3a2a" opacity=".3" />
    </svg>
  )
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span
        className={`text-[22px] leading-none font-black tracking-[-0.01em] uppercase ${light ? 'text-cream' : 'text-pine-900'}`}
        style={{ fontStretch: '112%' }}
      >
        PinPoint
      </span>
    </span>
  )
}
