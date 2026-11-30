import React, { useEffect, useMemo, useState } from 'react'
import { getWbsTaskStage } from './wbsStages'
import { compareWbsBundleNames } from './wbsBundleOrder'

const WBS_CATEGORY_META = [
  { key: 'modelling', label: 'Modeling', color: 'bg-green-600', isChecking: false },
  {
    key: 'modelling_checking',
    label: 'Modeling Checking',
    color: 'bg-slate-400',
    isChecking: true
  },
  { key: 'detailing', label: 'Detailing', color: 'bg-green-600', isChecking: false },
  {
    key: 'detailing_checking',
    label: 'Detailing Checking',
    color: 'bg-slate-400',
    isChecking: true
  },
  { key: 'erection', label: 'Erection', color: 'bg-green-600', isChecking: false },
  { key: 'erection_checking', label: 'Erection Checking', color: 'bg-slate-400', isChecking: true },
  { key: 'others', label: 'Others', color: 'bg-slate-400', isChecking: false }
]

const STATUS_COLORS = {
  completed: 'bg-green-50 text-green-700 border-green-200',
  complete: 'bg-green-50 text-green-700 border-green-200',
  validate_complete: 'bg-green-50 text-green-700 border-green-200',
  assigned: 'bg-slate-50 text-slate-600 border-slate-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  rework: 'bg-amber-50 text-amber-700 border-amber-200',
  break: 'bg-slate-50 text-slate-600 border-slate-200',
  in_review: 'bg-violet-50 text-violet-700 border-violet-200'
}

const formatDuration = (seconds) => {
  const totalMinutes = Math.floor((Number(seconds) || 0) / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

const getTaskSeconds = (task) =>
  (task.workingHourTask || []).reduce(
    (sum, entry) => sum + (Number(entry.duration_seconds) || 0),
    0
  )

const parseAllocatedSeconds = (value) => {
  if (!value || typeof value !== 'string') return 0
  const [hours, minutes] = value.split(':').map(Number)
  return ((hours || 0) * 60 + (minutes || 0)) * 60
}

const getAssigneeName = (task) => {
  const user = task.user || task.assignedTo || task.assignee
  if (!user) return 'Unassigned'
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim()
  return name || user.username || 'Unassigned'
}

const getInitials = (name) =>
  name === 'Unassigned'
    ? '?'
    : name
        .split(' ')
        .map((part) => part[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)

const getStatusColor = (status) =>
  STATUS_COLORS[(status || '').toLowerCase()] || 'bg-slate-50 text-slate-600 border-slate-200'

const TimeSummary = ({ worked, allocated, compact = false }) => (
  <div className={`grid grid-cols-2 ${compact ? 'gap-1.5' : 'gap-2'}`}>
    <div
      className={`rounded-md border border-green-100 bg-green-50 ${compact ? 'px-2 py-1' : 'px-2.5 py-1.5'}`}
    >
      <span className="block text-[10px] font-bold uppercase tracking-wide text-green-700">
        W · Worked
      </span>
      <span className="block whitespace-nowrap text-xs font-bold tabular-nums text-slate-800">
        {formatDuration(worked)} hrs
      </span>
    </div>
    <div
      className={`rounded-md border border-blue-100 bg-blue-50 ${compact ? 'px-2 py-1' : 'px-2.5 py-1.5'}`}
    >
      <span className="block text-[10px] font-bold uppercase tracking-wide text-blue-700">
        A · Allocated
      </span>
      <span className="block whitespace-nowrap text-xs font-bold tabular-nums text-slate-800">
        {formatDuration(allocated)} hrs
      </span>
    </div>
  </div>
)

export default function WbsBreakdownPanel({
  wbsTasksByBundle,
  selectedStage = 'ALL',
  projectStage = ''
}) {
  const bundleDataByStage = useMemo(() => {
    return Object.fromEntries(
      Object.entries(wbsTasksByBundle || {}).map(([bundleKey, categories]) => [
        bundleKey,
        Object.fromEntries(
          Object.entries(categories || {})
            .map(([categoryKey, tasks]) => [
              categoryKey,
              (tasks || []).filter(
                (task) =>
                  selectedStage === 'ALL' || getWbsTaskStage(task, projectStage) === selectedStage
              )
            ])
            .filter(([, tasks]) => tasks.length > 0)
        )
      ])
    )
  }, [wbsTasksByBundle, selectedStage, projectStage])
  const bundleKeys = useMemo(
    () =>
      Object.keys(bundleDataByStage)
        .filter((key) => Object.values(bundleDataByStage[key]).some((tasks) => tasks.length > 0))
        .sort(compareWbsBundleNames),
    [bundleDataByStage]
  )
  const [selectedBundle, setSelectedBundle] = useState(bundleKeys[0] || '')

  useEffect(() => {
    if (!bundleKeys.includes(selectedBundle)) {
      setSelectedBundle(bundleKeys[0] || '')
    }
  }, [bundleKeys, selectedBundle])

  if (bundleKeys.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
        No WBS task details found{selectedStage === 'ALL' ? '.' : ` for ${selectedStage}.`}
      </div>
    )
  }

  const totalTaskCount = bundleKeys.reduce(
    (sum, key) => sum + Object.values(bundleDataByStage[key] || {}).flat().length,
    0
  )
  const currentBundleData = bundleDataByStage[selectedBundle] || {}
  const selectedBundleTasks = Object.values(currentBundleData).flat()
  const selectedWorked = selectedBundleTasks.reduce((sum, task) => sum + getTaskSeconds(task), 0)
  const selectedAllocated = selectedBundleTasks.reduce(
    (sum, task) => sum + parseAllocatedSeconds(task.allocationLog?.allocatedHours),
    0
  )
  const populatedCategories = WBS_CATEGORY_META.filter(
    (category) => (currentBundleData[category.key] || []).length > 0
  )

  return (
    <section className="flex h-[680px] min-h-[560px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 border-l-4 border-l-green-600 bg-slate-50 px-5 py-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900">
            WBS task breakdown
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Time totals are shown as hours and minutes.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
          {totalTaskCount} {totalTaskCount === 1 ? 'task' : 'tasks'}
        </span>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-slate-50/70">
          <div className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Bundles · {selectedStage === 'ALL' ? 'All stages' : selectedStage}
            </h3>
          </div>
          <nav className="space-y-2 p-2" aria-label="WBS bundles">
            {bundleKeys.map((key) => {
              const tasks = Object.values(bundleDataByStage[key] || {}).flat()
              const worked = tasks.reduce((sum, task) => sum + getTaskSeconds(task), 0)
              const allocated = tasks.reduce(
                (sum, task) => sum + parseAllocatedSeconds(task.allocationLog?.allocatedHours),
                0
              )
              const isActive = selectedBundle === key

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedBundle(key)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    isActive
                      ? 'border-green-300 bg-white shadow-sm ring-1 ring-green-100'
                      : 'border-transparent bg-transparent hover:border-slate-200 hover:bg-white'
                  }`}
                >
                  <span className="mb-2 block text-xs font-bold uppercase leading-5 text-slate-800">
                    {key.replace(/_/g, ' ')}
                  </span>
                  <span className="mb-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
                  </span>
                  <TimeSummary worked={worked} allocated={allocated} compact />
                </button>
              )
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Selected bundle
              </p>
              <h3 className="mt-1 text-base font-bold uppercase text-slate-900">
                {selectedBundle.replace(/_/g, ' ')}
              </h3>
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                Showing {selectedStage === 'ALL' ? 'all stages' : selectedStage}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-slate-500">
                {selectedBundleTasks.length} {selectedBundleTasks.length === 1 ? 'task' : 'tasks'}
              </span>
              <TimeSummary worked={selectedWorked} allocated={selectedAllocated} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {populatedCategories.map((category) => {
              const tasks = currentBundleData[category.key] || []
              const totalWorked = tasks.reduce((sum, task) => sum + getTaskSeconds(task), 0)
              const totalAllocated = tasks.reduce(
                (sum, task) => sum + parseAllocatedSeconds(task.allocationLog?.allocatedHours),
                0
              )

              return (
                <section
                  key={category.key}
                  className="flex min-h-[210px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white"
                >
                  <header className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${category.color}`} />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                        {category.label}
                      </h4>
                      {category.isChecking && (
                        <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-500">
                          Checking
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[11px] font-semibold text-slate-600">
                        {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
                      </p>
                      <p className="mt-0.5 whitespace-nowrap text-[10px] font-medium tabular-nums text-slate-500">
                        <span className="text-green-700">W {formatDuration(totalWorked)}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="text-blue-700">A {formatDuration(totalAllocated)}</span>
                      </p>
                    </div>
                  </header>

                  <div className="max-h-[330px] flex-1 divide-y divide-slate-100 overflow-y-auto">
                    {tasks.length === 0 ? (
                      <div className="flex min-h-[120px] items-center justify-center px-4 text-xs font-medium text-slate-400">
                        No tasks in this category
                      </div>
                    ) : (
                      tasks.map((task, index) => {
                        const assignee = getAssigneeName(task)
                        const status = (task.status || 'N/A').replace(/_/g, ' ')

                        return (
                          <article
                            key={task.id || index}
                            className="grid grid-cols-[minmax(0,1fr)_minmax(150px,0.8fr)] items-center gap-3 p-3 transition-colors hover:bg-slate-50"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                                {getInitials(assignee)}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold leading-4 text-slate-800">
                                  {task.name || task.title || 'Untitled task'}
                                </p>
                                <p className="mt-1 truncate text-[11px] text-slate-500">
                                  {assignee}
                                </p>
                              </div>
                            </div>
                            <div className="min-w-0">
                              <div className="mb-1.5 flex justify-end">
                                <span
                                  className={`max-w-full truncate rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase ${getStatusColor(task.status)}`}
                                >
                                  {status}
                                </span>
                              </div>
                              <TimeSummary
                                worked={getTaskSeconds(task)}
                                allocated={parseAllocatedSeconds(
                                  task.allocationLog?.allocatedHours
                                )}
                                compact
                              />
                            </div>
                          </article>
                        )
                      })
                    )}
                  </div>
                </section>
              )
            })}
          </div>
          {populatedCategories.length === 0 && (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-500">
              This bundle has no task details yet.
            </div>
          )}
        </main>
      </div>
    </section>
  )
}
