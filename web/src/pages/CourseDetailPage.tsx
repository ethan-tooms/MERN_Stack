import { ArrowLeft, Flag } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { LazyCourseMap } from '../components/LazyCourseMap'
import { Card, Eyebrow, StatTile, btnPrimary } from '../components/ui'
import { coursePar, courseYards } from '../data/courses'
import { useCourses, useRounds } from '../hooks/useData'
import { formatDate, formatToPar, roundToPar, roundTotal } from '../lib/stats'

export function CourseDetailPage() {
  const { id } = useParams()
  const { courses, loading } = useCourses()
  const { rounds } = useRounds()
  const course = courses.find((c) => c.id === id)
  if (loading) return null
  if (!course) {
    return (
      <Card className="text-center">
        <p className="font-semibold text-ink-900">Course not found.</p>
        <Link to="/courses" className="mt-3 inline-block font-semibold text-pine-600 hover:underline">
          All courses
        </Link>
      </Card>
    )
  }
  const mine = rounds.filter((r) => r.courseId === course.id).sort((a, b) => +new Date(b.date) - +new Date(a.date))
  const hasYards = course.holes.some((h) => h.yards != null)
  const hasHcp = course.holes.some((h) => h.handicap != null)
  const best = mine.length ? Math.min(...mine.map(roundTotal)) : null

  return (
    <div className="space-y-4">
      <Link to="/courses" className="font-board inline-flex items-center gap-1.5 text-[15px] font-extrabold tracking-[0.08em] text-cream/75 uppercase hover:text-cream">
        <ArrowLeft className="size-4" /> All courses
      </Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Eyebrow>{[course.city, course.state].filter(Boolean).join(', ')}</Eyebrow>
              <h1 className="mt-1 font-board text-4xl leading-none font-black text-ink-900 uppercase">{course.name}</h1>
              {course.address && <p className="mt-1 text-sm text-ink-500">{course.address}</p>}
            </div>
            <Link to={`/play/${course.id}`} className={btnPrimary}>
              <Flag className="size-4" /> Start round
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Par" value={coursePar(course)} />
            <StatTile label="Holes" value={course.holes.length} />
            <StatTile label="Yards" value={courseYards(course)?.toLocaleString() ?? '–'} />
            <StatTile label={course.slope ? 'Rating / Slope' : 'Rating'} value={course.rating ? `${course.rating.toFixed(1)}${course.slope ? ` / ${course.slope}` : ''}` : '–'} />
          </div>

          <h2 className="mt-8 font-board text-[22px] font-black text-ink-900 uppercase">Hole by hole</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-[15px]">
              <thead className="text-[11px] font-semibold tracking-wider text-ink-400 uppercase">
                <tr className="border-b border-line">
                  <th className="py-2 font-semibold">Hole</th>
                  <th className="font-semibold">Par</th>
                  {hasYards && <th className="font-semibold">Yards</th>}
                  {hasHcp && <th className="font-semibold">Handicap</th>}
                </tr>
              </thead>
              <tbody>
                {course.holes.map((h) => (
                  <tr key={h.number} className="border-b border-line last:border-0">
                    <td className="py-2.5 font-bold text-ink-900">{h.number}</td>
                    <td className="text-ink-700">{h.par}</td>
                    {hasYards && <td className="text-ink-700 tabular-nums">{h.yards ?? '–'}</td>}
                    {hasHcp && <td className="text-ink-700">{h.handicap ?? '–'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="!p-2">
            <LazyCourseMap className="h-[240px]" courses={[course]} center={course} showUser={false} selectedId={course.id} />
          </Card>
          <Card>
            <h2 className="font-board text-[22px] font-black text-ink-900 uppercase">Your rounds here</h2>
            {mine.length ? (
              <>
                <p className="mt-1 text-sm text-ink-500">
                  Best score: <span className="font-bold text-pine-600">{best}</span>
                </p>
                <ul className="mt-3 divide-y divide-line">
                  {mine.map((r) => (
                    <li key={r.id}>
                      <Link to={`/rounds/${r.id}`} className="-mx-2 flex justify-between rounded-lg px-2 py-2.5 hover:bg-mint-100">
                        <span className="text-ink-700">{formatDate(r.date, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                        <span className="tabular-nums">
                          <span className="font-bold text-ink-900">{roundTotal(r)}</span>{' '}
                          <span className="text-sm text-ink-500">({formatToPar(roundToPar(r))})</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-500">You haven't played here yet.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
