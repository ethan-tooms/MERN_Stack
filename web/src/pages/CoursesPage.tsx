import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
// lazy import
import { Suspense } from 'react';
import {LazyCourseMap} from '../components/LazyCourseMap'
import { Card, PageTitle, inputCls } from '../components/ui'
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
          <p className="font-board text-[15px] font-extrabold tracking-[0.12em] text-cream/75 uppercase">Course directory</p>
          <PageTitle className="mt-1">Courses</PageTitle>
        </div>
        <label className="relative sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className={`${inputCls} py-2.5 pl-10`}
            placeholder="Search by name or city"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>

      <Card className="!p-2">
        <LazyCourseMap waitForInteraction className="h-[280px]" courses={list} center={coords} showUser={false} selectedId={selected} onSelect={setSelected} />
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
              className={`group flex flex-col rounded-lg border bg-board p-5 shadow-[0_2px_0_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)] ${
                selected === c.id ? 'border-brass ring-2 ring-brass' : 'border-line'
              }`}
            >
              <p className="text-sm text-ink-500">{[c.city, c.state].filter(Boolean).join(', ')}</p>
              <p className="font-board mt-0.5 text-[22px] leading-tight font-black text-ink-900 uppercase group-hover:text-pine-600">{c.name}</p>
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
                {[
                  ['Par', coursePar(c)],
                  ['Holes', c.holes.length],
                  ['Yards', courseYards(c)?.toLocaleString() ?? '–'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[11px] font-semibold tracking-wider text-ink-400 uppercase">{k}</dt>
                    <dd className="font-tile text-[20px] text-ink-900">{v}</dd>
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
      {!list.length && <p className="py-10 text-center text-cream/75">No courses match “{query}”.</p>}
    </div>
  )
}
