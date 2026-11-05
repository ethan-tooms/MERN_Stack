import { Flag, LocateFixed, Play, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CourseMap } from '../components/CourseMap'
import { ProgressPanel } from '../components/ProgressPanel'
import { Card, Eyebrow, btnSecondary, inputCls } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { courseSummary, distanceMiles } from '../data/courses'
import { useCourses, useNearbyCourses, useRounds, useUserLocation } from '../hooks/useData'
import { getActiveRound } from '../lib/activeRound'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function DashboardPage() {
  const { user } = useAuth()
  const { coords, source, locate } = useUserLocation()
  const { courses: allCourses } = useCourses()
  const { courses, loading: coursesLoading, error: coursesError } = useNearbyCourses(coords, source !== 'pending')
  const { rounds, error: roundsError } = useRounds()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const active = getActiveRound()
  const activeCourse = allCourses.find((c) => c.id === active?.courseId)
  const homeCourse = allCourses.find((c) => c.id === user?.homeCourseId)

  const nearby = useMemo(() => {
    const q = query.trim().toLowerCase()
    return courses
      .map((c) => ({ course: c, miles: distanceMiles(coords, c) }))
      .filter(({ course }) => !q || `${course.name} ${course.city}`.toLowerCase().includes(q))
      .sort((a, b) => a.miles - b.miles)
  }, [courses, coords, query])

  const farAway = source === 'device' && nearby.length > 0 && nearby[0].miles > 75

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-ink-500">{greeting()},</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink-900">{user?.name.split(' ')[0]}</h1>
        </div>
        {homeCourse && !active && (
          <Link to={`/play/${homeCourse.id}`} className={btnSecondary}>
            <Flag className="size-4 text-pine-600" /> Play {homeCourse.name}
          </Link>
        )}
      </div>

      {active && activeCourse && (
        <Link
          to={`/play/${activeCourse.id}`}
          className="flex items-center gap-4 rounded-2xl bg-pine-900 p-4 text-white transition hover:bg-pine-950 sm:p-5"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-pine-500">
            <Play className="size-5 fill-white" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold tracking-[0.12em] text-white/60 uppercase">Round in progress</span>
            <span className="block truncate text-lg font-bold">{activeCourse.name}</span>
          </span>
          <span className="hidden text-sm font-semibold sm:block">
            Resume on hole {active.current + 1} →
          </span>
        </Link>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Eyebrow>Start a round</Eyebrow>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-900">Courses near you</h2>
            </div>
            <label className="relative sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" />
              <input
                className={`${inputCls} rounded-full py-2.5 pl-10`}
                placeholder="Search courses or cities"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-mint-50 px-4 py-2.5 text-sm text-ink-700">
            <span>
              {source === 'pending' && 'Finding your location…'}
              {source === 'sample' && "Location unavailable — showing courses near a sample location by UCF."}
              {source === 'device' &&
                (farAway
                  ? 'No courses in our list near you yet — distances are from your current location.'
                  : 'Showing courses near your current location.')}
            </span>
            {source === 'sample' && (
              <button onClick={locate} className="inline-flex shrink-0 items-center gap-1 font-semibold text-pine-600 hover:underline">
                <LocateFixed className="size-4" /> Retry
              </button>
            )}
          </div>

          <CourseMap
            className="mt-4 h-[300px] sm:h-[380px]"
            courses={nearby.map((n) => n.course)}
            center={coords}
            showUser={!farAway}
            selectedId={selected}
            onSelect={setSelected}
          />

          <ul className="mt-4 space-y-2.5">
            {nearby.map(({ course, miles }) => (
              <li
                key={course.id}
                onMouseEnter={() => setSelected(course.id)}
                className={`flex items-center gap-4 rounded-xl border px-4 py-3.5 transition ${
                  selected === course.id ? 'border-pine-500/40 bg-mint-50' : 'border-black/[0.07] bg-white'
                }`}
              >
                <Link to={`/courses/${course.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-[17px] font-bold text-ink-900">{course.name}</p>
                  <p className="truncate text-sm text-ink-500">
                    {courseSummary(course)}
                  </p>
                </Link>
                <span className="hidden text-[17px] font-bold whitespace-nowrap text-pine-600 tabular-nums sm:block">
                  {miles < 100 ? miles.toFixed(1) : Math.round(miles).toLocaleString()} mi
                </span>
                <Link
                  to={`/play/${course.id}`}
                  className="rounded-full bg-pine-600 px-4 py-2 text-[15px] font-bold text-white transition hover:bg-pine-700"
                >
                  Start
                </Link>
              </li>
            ))}
            {coursesError && (
              <li className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                Couldn't load courses: {coursesError}
              </li>
            )}
            {!nearby.length && !coursesError && !coursesLoading && (
              <li className="py-8 text-center text-ink-500">
                {query ? `No courses match “${query}”.` : 'No courses found near you yet.'}
              </li>
            )}
          </ul>
        </Card>

        <Card className="lg:sticky lg:top-22">
          <h2 className="mb-4 text-xl font-extrabold tracking-tight text-ink-900">Your progress</h2>
          {roundsError ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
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
