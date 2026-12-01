import { lazy, Suspense, useEffect, useRef, useState, type ComponentProps } from 'react'
import { btnSecondary } from './ui'

const CourseMapInner = lazy(() =>
  import('./CourseMap').then((m) => ({ default: m.CourseMap })),
)

const onPhone = () =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches

// Any of these means a person is using the page.
const INTERACTIONS = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'] as const

type Props = ComponentProps<typeof CourseMapInner> & {
  /**
   * Load the map on the visitor's first interaction (mouse move, touch, scroll, key) or the
   * "Show map" button, on every screen size. For pages where the map is secondary: its tiles
   * then never hold up the page's first paint (they were the slowest thing on the Courses page).
   */
  waitForInteraction?: boolean
}

export function LazyCourseMap({ waitForInteraction = false, ...props }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)
  const [phone] = useState(onPhone)
  const onDemand = phone || waitForInteraction

  useEffect(() => {
    if (show) return

    if (onDemand) {
      // Phones (and pages that ask for it): wait for the first interaction, or a tap on the button
      const go = () => setShow(true)
      const events = phone && !waitForInteraction ? (['scroll', 'touchstart'] as const) : INTERACTIONS
      for (const e of events) window.addEventListener(e, go, { once: true, passive: true })
      return () => {
        for (const e of events) window.removeEventListener(e, go)
      }
    }

    // Larger screens: load when near the viewport
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShow(true)
          io.disconnect()
        }
      },
      { rootMargin: '300px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [show, phone, onDemand, waitForInteraction])

  const box = `${props.className ?? 'h-[360px]'} w-full rounded-2xl bg-black/[0.06]`

  if (!show) {
    return (
      <div ref={ref} className={`${box} grid place-items-center`}>
        {onDemand && (
          <button type="button" onClick={() => setShow(true)} className={btnSecondary}>
            Show map
          </button>
        )}
      </div>
    )
  }

  return (
    <Suspense fallback={<div className={`${box} animate-pulse`} />}>
      <CourseMapInner {...props} />
    </Suspense>
  )
}
