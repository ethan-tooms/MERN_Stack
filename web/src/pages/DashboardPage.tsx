import { Flag, LocateFixed, Play, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { LazyCourseMap } from '../components/LazyCourseMap'
import { ProgressPanel } from '../components/ProgressPanel'
import { Card, Eyebrow, btnSecondary, inputCls } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { courseSummary, distanceMiles } from '../data/courses'
import { useCourseSearch, useCourses, useNearbyCourses, useRounds, useUserLocation } from '../hooks/useData'
import { getActiveRound } from '../lib/activeRound'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function DashboardPage() {
  const { user } = useAuth()
  const { coords, source, locate } = useUserLocation()
  const { courses: allCourses } = useCourses()
  const { courses, loading: coursesLoading, error: coursesError } = useNearbyCourses(coords, true)
  const { rounds, error: roundsError } = useRounds()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const active = getActiveRound()
  const activeCourse = allCourses.find((c) => c.id === active?.courseId)
  const homeCourse = allCourses.find((c) => c.id === user?.homeCourseId)

  // Typing 2+ letters also searches OpenStreetMap by name (GET /api/courses/search), like the phone app.
  const search = useCourseSearch(query, coords)
  const nearby = useMemo(() => {
    const q = query.trim().toLowerCase()
    const local = courses.filter((c) => !q || `${c.name} ${c.city}`.toLowerCase().includes(q))
    const ids = new Set(local.map((c) => c.id))
    return [...local, ...search.results.filter((c) => !ids.has(c.id))]
      .map((c) => ({ course: c, miles: distanceMiles(coords, c) }))
      .sort((a, b) => a.miles - b.miles)
  }, [courses, coords, query, search.results])

  const farAway = source === 'device' && nearby.length > 0 && nearby[0].miles > 75

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-board text-[15px] font-extrabold tracking-[0.12em] text-cream/75 uppercase">{greeting()},</p>
          <h1 className="font-board mt-1 min-h-12 text-5xl leading-none font-black text-cream uppercase">{user?.name.split(' ')[0]}</h1>
        </div>
        {/* The home course name arrives with the course list: hold its space so the page doesn't jump. */}
        {user?.homeCourseId && !active &&
          (homeCourse ? (
            <Link to={`/play/${homeCourse.id}`} className={btnSecondary}>
              <Flag className="size-4 text-pine-600" /> Play {homeCourse.name}
            </Link>
          ) : (
            <span className={`${btnSecondary} invisible`} aria-hidden="true">
              <Flag className="size-4" /> Play your course
            </span>
          ))}
      </div>

      {active && activeCourse && (
        <Link
          to={`/play/${activeCourse.id}`}
          className="flex items-center gap-4 rounded-lg border-[6px] border-pine-950 bg-cream p-4 text-pine-900 shadow-[0_6px_18px_rgba(0,0,0,0.3)] transition hover:bg-tile sm:p-5"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-flag text-white">
            <Play className="size-5 fill-white" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-board block text-[13px] font-extrabold tracking-[0.12em] text-flag uppercase">Round in progress</span>
            <span className="font-board block truncate text-[24px] leading-tight font-black uppercase">{activeCourse.name}</span>
          </span>
          <span className="font-board hidden text-[15px] font-extrabold tracking-[0.06em] uppercase sm:block">
            Resume on hole {active.current + 1} →
          </span>
        </Link>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Eyebrow>Start a round</Eyebrow>
              <h2 className="mt-1 font-board text-3xl leading-none font-black text-ink-900 uppercase">Courses near you</h2>
            </div>
            <label className="relative sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" />
              <input
                className={`${inputCls} py-2.5 pl-10`}
                placeholder="Search courses or cities"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          <div className="mt-4 flex min-h-[3.75rem] items-center justify-between gap-3 rounded-md bg-mint-100 px-4 py-2.5 text-sm text-ink-700 ring-1 ring-line sm:min-h-0">
            <span>
              {source === 'pending' && 'Finding your location…'}
              {source === 'sample' && 'Location is off, so these are courses near UCF.'}
              {source === 'device' &&
                (farAway
                  ? 'No courses near you yet. Distances are from where you are.'
                  : 'Showing courses near your current location.')}
            </span>
            {source === 'sample' && (
              <button onClick={locate} className="inline-flex shrink-0 items-center gap-1 font-semibold text-pine-600 hover:underline">
                <LocateFixed className="size-4" /> Retry
              </button>
            )}
          </div>

          <LazyCourseMap
            className="mt-4 h-[300px] sm:h-[380px]"
            courses={nearby.map((n) => n.course)}
            center={coords}
            showUser={!farAway}
            selectedId={selected}
            onSelect={setSelected}
          />

          <ul className="mt-4 space-y-2.5" aria-busy={coursesLoading && !nearby.length}>
            {/* Placeholder rows while the first list loads, so the cards below don't jump. */}
            {coursesLoading &&
              !nearby.length &&
              Array.from({ length: 5 }, (_, i) => (
                <li key={'ph' + i} aria-hidden="true" className="h-[74px] animate-pulse rounded-md border border-line bg-mint-100" />
              ))}
            {nearby.map(({ course, miles }) => (
              <li
                key={course.id}
                onMouseEnter={() => setSelected(course.id)}
                className={`flex items-center gap-4 rounded-md border px-4 py-3.5 transition ${
                  selected === course.id ? "border-pine-600 bg-mint-50" : "border-line bg-tile"
                }`}
              >
                <Link to={`/courses/${course.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-[17px] font-bold text-ink-900">{course.name}</p>
                  <p className="truncate text-sm text-ink-500">
                    {courseSummary(course)}
                  </p>
                </Link>
                <span className="hidden font-tile text-[20px] whitespace-nowrap text-pine-600 sm:block">
                  {miles < 100 ? miles.toFixed(1) : Math.round(miles).toLocaleString()} mi
                </span>
                <Link
                  to={`/play/${course.id}`}
                  className="font-board rounded-md bg-pine-900 px-4 py-2 text-[15px] font-extrabold tracking-[0.06em] text-cream uppercase transition hover:bg-pine-950"
                >
                  Start<span className="sr-only"> {course.name}</span>
                </Link>
              </li>
            ))}
            {coursesError && (
              <li className="rounded-md border border-flag/30 bg-flag/10 px-4 py-3 text-sm font-medium text-flag-700">
                Couldn't load courses: {coursesError}
              </li>
            )}
            {search.loading && (
              <li role="status" className="py-3 text-center text-sm text-ink-500">
                Searching for “{query.trim()}”…
              </li>
            )}
            {!nearby.length && !coursesError && !coursesLoading && !search.loading && (
              <li className="py-8 text-center text-ink-500">
                {query ? `No golf courses named “${query.trim()}” near you.` : 'No courses found near you yet.'}
              </li>
            )}
          </ul>
        </Card>

        <Card className="lg:sticky lg:top-22">
          <h2 className="mb-4 font-board text-[26px] leading-none font-black text-ink-900 uppercase">Your progress</h2>
          {roundsError ? (
            <p className="rounded-md border border-flag/30 bg-flag/10 px-4 py-3 text-sm font-medium text-flag-700">
              Couldn't load your rounds: {roundsError}
            </p>
          ) : (
            <ProgressPanel rounds={rounds} courses={allCourses} />
          )}
        </Card>
      </div>
    </div>
  )
}
