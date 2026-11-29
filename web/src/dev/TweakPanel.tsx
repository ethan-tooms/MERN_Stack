/**
 * Design tweaks panel — DEVELOPMENT ONLY (App.tsx loads it only when import.meta.env.DEV).
 * It never ships in `npm run build`, so it can't affect the live site or Lighthouse.
 *
 * Every control sets a CSS variable on <html>. Tailwind v4 reads its colors, radii and
 * spacing from those variables, so the whole app updates live. Values are remembered in
 * this browser; "Copy CSS" gives you the :root block to paste into src/index.css
 * (or send to whoever is editing the code) to make the change permanent.
 */
import { SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

type Tweak =
  | { key: string; label: string; kind: 'color'; def: string; group: string; hint?: string }
  | { key: string; label: string; kind: 'range'; def: number; min: number; max: number; step: number; unit: string; group: string; hint?: string }

const TWEAKS: Tweak[] = [
  { key: 'ground', label: 'Ground green', kind: 'color', def: '#0f3a2a', group: 'Colors', hint: 'Page background, header, buttons' },
  { key: 'board', label: 'Board cream', kind: 'color', def: '#f4f0e3', group: 'Colors', hint: 'Cards and panels' },
  { key: 'tile', label: 'Number tiles', kind: 'color', def: '#fffdf7', group: 'Colors' },
  { key: 'flag', label: 'Flag red', kind: 'color', def: '#c8262c', group: 'Colors', hint: 'Under par, alerts' },
  { key: 'brass', label: 'Brass accent', kind: 'color', def: '#d9b04a', group: 'Colors', hint: 'Focus rings, highlights' },
  { key: 'ink', label: 'Text ink', kind: 'color', def: '#1a1a17', group: 'Colors' },
  { key: 'textSize', label: 'Text size', kind: 'range', def: 100, min: 87.5, max: 115, step: 2.5, unit: '%', group: 'Type' },
  { key: 'boardStretch', label: 'Heading width', kind: 'range', def: 70, min: 62, max: 112, step: 2, unit: '%', group: 'Type', hint: 'Condensed ↔ wide headings' },
  { key: 'tileStretch', label: 'Number width', kind: 'range', def: 64, min: 62, max: 100, step: 2, unit: '%', group: 'Type' },
  { key: 'spacing', label: 'Spacing', kind: 'range', def: 0.25, min: 0.2, max: 0.32, step: 0.01, unit: 'rem', group: 'Layout', hint: 'Tighter ↔ roomier' },
  { key: 'radius', label: 'Corner radius', kind: 'range', def: 6, min: 0, max: 20, step: 1, unit: 'px', group: 'Layout' },
  { key: 'tileDepth', label: 'Tile depth', kind: 'range', def: 2, min: 0, max: 5, step: 1, unit: 'px', group: 'Layout', hint: 'Shadow under number tiles' },
]

type Values = Record<string, string | number>
const STORE = 'pinpoint.dev.tweaks'
const defaults = (): Values => Object.fromEntries(TWEAKS.map((t) => [t.key, t.def]))

function load(): Values {
  try {
    return { ...defaults(), ...JSON.parse(localStorage.getItem(STORE) ?? '{}') }
  } catch {
    return defaults()
  }
}

/** The CSS variables each control drives. */
function toCss(v: Values): Record<string, string> {
  const g = String(v.ground)
  const r = Number(v.radius)
  const d = Number(v.tileDepth)
  return {
    '--color-canvas': g,
    '--color-pine-900': g,
    '--color-pine-950': `color-mix(in oklab, ${g} 72%, black)`,
    '--color-pine-800': `color-mix(in oklab, ${g} 86%, white)`,
    '--color-pine-700': `color-mix(in oklab, ${g} 90%, white)`,
    '--color-pine-600': `color-mix(in oklab, ${g} 82%, white)`,
    '--color-pine-500': `color-mix(in oklab, ${g} 62%, white)`,
    '--color-board': String(v.board),
    '--color-cream': String(v.board),
    '--color-mint-100': `color-mix(in oklab, ${v.board} 92%, black)`,
    '--color-mint-200': `color-mix(in oklab, ${v.board} 82%, black)`,
    '--color-line': `color-mix(in oklab, ${v.board} 80%, black)`,
    '--color-tile': String(v.tile),
    '--color-mint-50': String(v.tile),
    '--color-flag': String(v.flag),
    '--color-flag-700': `color-mix(in oklab, ${v.flag} 82%, black)`,
    '--color-brass': String(v.brass),
    '--color-ink-900': String(v.ink),
    '--color-ink-700': `color-mix(in oklab, ${v.ink} 80%, ${v.board})`,
    '--color-ink-500': `color-mix(in oklab, ${v.ink} 66%, ${v.board})`,
    '--color-ink-400': `color-mix(in oklab, ${v.ink} 60%, ${v.board})`,
    '--board-stretch': `${v.boardStretch}%`,
    '--tile-stretch': `${v.tileStretch}%`,
    '--spacing': `${v.spacing}rem`,
    '--radius-xs': `${Math.round(r * 0.33)}px`,
    '--radius-sm': `${Math.round(r * 0.66)}px`,
    '--radius-md': `${r}px`,
    '--radius-lg': `${Math.round(r * 1.33)}px`,
    '--radius-xl': `${Math.round(r * 2)}px`,
    '--tile-depth': `${d}px`,
    'font-size': `${v.textSize}%`,
  }
}

function apply(v: Values) {
  const css = toCss(v)
  const root = document.documentElement
  for (const [k, val] of Object.entries(css)) root.style.setProperty(k, val)
}

export default function TweakPanel() {
  const [values, setValues] = useState<Values>(load)
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const changed = useMemo(() => TWEAKS.filter((t) => values[t.key] !== t.def), [values])

  useEffect(() => {
    apply(values)
    try {
      localStorage.setItem(STORE, JSON.stringify(values))
    } catch {
      /* ignore */
    }
  }, [values])

  const set = (key: string, val: string | number) => setValues((v) => ({ ...v, [key]: val }))

  async function copy() {
    const css = toCss(values)
    const { 'font-size': fontSize, ...vars } = css
    const text = [
      '/* PinPoint design tweaks — paste into the @theme / :root block in web/src/index.css */',
      ':root {',
      ...Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`),
      '}',
      `html { font-size: ${fontSize}; }`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      window.prompt('Copy these CSS values:', text)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const groups = [...new Set(TWEAKS.map((t) => t.group))]

  return (
    <div
      className={`fixed z-[3000] font-sans text-[13px] ${open ? 'top-2 bottom-2 left-2 w-[300px] max-w-[calc(100vw-1rem)]' : 'bottom-24 left-3 md:bottom-4'}`}
      style={{ fontSize: 13 }}
    >
      {open ? (
        <div
          role="dialog"
          aria-label="Design tweaks"
          className="flex h-full flex-col overflow-hidden rounded-lg border border-black/20 bg-white text-[#1a1a17] shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
        >
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="flex items-center justify-between">
            <p className="text-[15px] font-bold">Design tweaks</p>
            <button type="button" onClick={() => setOpen(false)} className="rounded px-2 py-1 text-[#444] hover:bg-black/5" aria-label="Close tweaks">
              <X className="size-4" />
            </button>
          </div>
          <p className="mt-1 text-[12px] leading-snug text-[#555]">Dev only. Changes apply live and are saved in this browser. Use Copy CSS to keep them.</p>
          {groups.map((g) => (
            <fieldset key={g} className="mt-4">
              <legend className="mb-2 text-[11px] font-bold tracking-[0.12em] text-[#666] uppercase">{g}</legend>
              <div className="space-y-3">
                {TWEAKS.filter((t) => t.group === g).map((t) => (
                  <label key={t.key} className="block">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{t.label}</span>
                      <span className="font-mono text-[11px] text-[#666]">
                        {t.kind === 'range' ? `${values[t.key]}${t.unit}` : String(values[t.key])}
                      </span>
                    </span>
                    {t.kind === 'color' ? (
                      <input
                        type="color"
                        value={String(values[t.key])}
                        onChange={(e) => set(t.key, e.target.value)}
                        className="mt-1 h-8 w-full cursor-pointer rounded border border-black/15 bg-white"
                      />
                    ) : (
                      <input
                        type="range"
                        min={t.min}
                        max={t.max}
                        step={t.step}
                        value={Number(values[t.key])}
                        onChange={(e) => set(t.key, Number(e.target.value))}
                        className="mt-1 w-full accent-[#0f3a2a]"
                      />
                    )}
                    {t.hint && <span className="block text-[11px] text-[#777]">{t.hint}</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          </div>
          <div className="flex shrink-0 gap-2 border-t border-black/10 bg-white p-3">
            <button type="button" onClick={copy} className="flex-1 rounded-md bg-[#0f3a2a] px-3 py-2 font-bold text-white hover:bg-[#0a2a1e]">
              {copied ? 'Copied!' : `Copy CSS${changed.length ? ` (${changed.length})` : ''}`}
            </button>
            <button type="button" onClick={() => setValues(defaults())} className="rounded-md border border-black/15 px-3 py-2 font-semibold hover:bg-black/5">
              Reset
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full border border-black/20 bg-white px-3.5 py-2 font-bold text-[#0f3a2a] shadow-[0_6px_18px_rgba(0,0,0,0.35)] hover:bg-[#f6f6f6]"
        >
          <SlidersHorizontal className="mr-1.5 inline size-4 align-[-3px]" aria-hidden="true" />
          Tweaks{changed.length ? ` · ${changed.length}` : ''}
        </button>
      )}
    </div>
  )
}
