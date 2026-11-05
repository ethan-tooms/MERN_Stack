export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M16 2C9.9 2 5 6.8 5 12.8 5 20.6 16 30 16 30s11-9.4 11-17.2C27 6.8 22.1 2 16 2Z"
        fill="#3fb27a"
      />
      <circle cx="16" cy="12.6" r="6.6" fill="#fff" />
      <path d="M14.6 8.4v8.4" stroke="#0f3d2a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M15.2 8.6l4.4 1.7-4.4 1.8Z" fill="#e5484d" />
      <ellipse cx="15.6" cy="17" rx="2.6" ry=".8" fill="#0f3d2a" opacity=".25" />
    </svg>
  )
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark />
      <span className={`text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-pine-900'}`}>
        PinPoint
      </span>
    </span>
  )
}
