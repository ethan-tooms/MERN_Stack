import { lazy, Suspense, useEffect, useRef, useState, type ComponentProps } from 'react'
import { btnSecondary } from './ui'

const CourseMapInner = lazy(() =>
  import('./CourseMap').then((m) => ({ default: m.CourseMap })),
)

const onPhone = () =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches

export function LazyCourseMap(props: ComponentProps<typeof CourseMapInner>) {
  const ref = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)
  const [phone] = useState(onPhone)

  useEffect(() => {
    if (show) return

    if (phone) {
      // Phones: wait for the first scroll or touch, or a tap on the button
      const go = () => setShow(true)
      window.addEventListener('scroll', go, { once: true, passive: true })
      window.addEventListener('touchstart', go, { once: true, passive: true })
      return () => {
        window.removeEventListener('scroll', go)
        window.removeEventListener('touchstart', go)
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
  }, [show, phone])

  const box = `${props.className ?? 'h-[360px]'} w-full rounded-2xl bg-black/[0.06]`

  if (!show) {
    return (
      <div ref={ref} className={`${box} grid place-items-center`}>
        {phone && (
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