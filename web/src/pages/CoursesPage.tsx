import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CourseMap } from '../components/CourseMap'
import { Card, Eyebrow, inputCls } from '../components/ui'
import { coursePar, courseYards } from '../data/courses'
import { useCourses, useRounds, useUserLocation } from '../hooks/useData'
import { roundTotal } from '../lib/stats'

export function CoursesPage() {
  const { courses } = useCourses()
  const { rounds } = useRounds()
  const { coords } = useUserLocation()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return courses
      .filter((c) => !q || `${c.name} ${c.city} ${c.state}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [courses, query])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Eyebrow>Course directory</Eyebrow>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink-900">Courses</h1>
        </div>
        <label className="relative sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className={`${inputCls} rounded-full py-2.5 pl-10`}
            placeholder="Search by name or city"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>

      <Card className="!p-2">
        <CourseMap className="h-[280px]" courses={list} center={coords} showUser={false} selectedId={selected} onSelect={setSelected} />
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => {
          const mine = rounds.filter((r) => r.courseId === c.id)
          const best = mine.length ? Math.min(...mine.map(roundTotal)) : null
          return (
            <Link
              key={c.id}
              to={`/courses/${c.id}`}
              onMouseEnter={() => setSelected(c.id)}
              className={`group flex flex-col rounded-2xl border bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-pine-900/5 ${
                selected === c.id ? 'border-pine-500/40' : 'border-black/[0.06]'
              }`}
            >
              <p className="text-sm text-ink-500">{[c.city, c.state].filter(Boolean).join(', ')}</p>
              <p className="mt-0.5 text-lg font-bold text-ink-900 group-hover:text-pine-700">{c.name}</p>
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-black/[0.06] pt-4 text-center">
                {[
                  ['Par', coursePar(c)],
                  ['Holes', c.holes.length],
                  ['Yards', courseYards(c)?.toLocaleString() ?? '–'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[11px] font-semibold tracking-wider text-ink-400 uppercase">{k}</dt>
                    <dd className="font-bold text-ink-900 tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm text-ink-500">
                {mine.length ? (
                  <>
                    Played {mine.length}× · Best <span className="font-semibold text-pine-600">{best}</span>
                  </>
                ) : (
                  'Not played yet'
                )}
              </p>
            </Link>
          )
        })}
      </div>
      {!list.length && <p className="py-10 text-center text-ink-500">No courses match “{query}”.</p>}
    </div>
  )
}
