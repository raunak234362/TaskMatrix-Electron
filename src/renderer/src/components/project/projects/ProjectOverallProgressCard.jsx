import React, { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ArrowRight, FileQuestion, X } from 'lucide-react'
import { calculateOverallProjectProgress } from '../../../utils/projectProgressUtils'
import GetRFIByID from '../../rfi/GetRFIByID'

const FILTER_TABS = [
  { key: 'completed', label: 'Completed', dotClass: 'bg-[#6BBD45]' },
  { key: 'in_progress', label: 'In Progress', dotClass: 'bg-amber-400' },
  { key: 'pending', label: 'Pending / Not Started', dotClass: 'bg-gray-300' }
]

const STAGE_DEFINITIONS = [
  { key: 'IFA', label: 'IFA', weightKey: 'IFA', weightGroup: 'IFA / RIFA' },
  { key: 'RIFA', label: 'RIFA', weightKey: 'IFA', weightGroup: 'IFA / RIFA' },
  { key: 'IFC', label: 'IFC', weightKey: 'IFC', weightGroup: 'IFC / RIFC' },
  { key: 'RIFC', label: 'RIFC', weightKey: 'IFC', weightGroup: 'IFC / RIFC' },
  { key: 'COR', label: 'COR', weightKey: 'COR', weightGroup: null }
]

const getDetailedStageKey = (stage) => {
  const normalized = String(stage || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .replace(/^RE/, 'R')
  if (normalized.includes('RIFA')) return 'RIFA'
  if (normalized.includes('RIFC')) return 'RIFC'
  if (normalized.startsWith('IFA')) return 'IFA'
  if (normalized.startsWith('IFC')) return 'IFC'
  if (normalized.startsWith('CO') || normalized.includes('CHANGEORDER')) return 'COR'
  return 'OTHER'
}

const ProjectOverallProgressCard = ({
  milestones = [],
  submittalData = [],
  rfiData = [],
  changeOrderCount = 0,
  changeOrderData = [],
  projectStage = '',
  setActiveTab,
  onRfiUpdated
}) => {
  const [selectedRfiId, setSelectedRfiId] = useState(null)
  const [isHoveringBar, setIsHoveringBar] = useState(false)
  const [activeFilter, setActiveFilter] = useState(null)
  const [isStageBreakdownOpen, setIsStageBreakdownOpen] = useState(false)
  const [expandedStageKey, setExpandedStageKey] = useState(null)

  const summary = useMemo(
    () =>
      calculateOverallProjectProgress(milestones, submittalData, rfiData, {
        changeOrderCount,
        changeOrderData,
        projectStage
      }),
    [milestones, submittalData, rfiData, changeOrderCount, changeOrderData, projectStage]
  )

  const toggleFilter = (filterKey) => {
    setActiveFilter((prev) => (prev === filterKey ? null : filterKey))
    setIsStageBreakdownOpen(true)
    setExpandedStageKey(null)
    setIsHoveringBar(false)
  }

  const getCountForFilter = (filterKey) => {
    if (filterKey === 'completed') return summary.completedCount
    if (filterKey === 'in_progress') return summary.inProgressCount
    return summary.pendingCount
  }

  const filteredMilestones = useMemo(() => {
    if (activeFilter === 'completed') return summary.completedMilestones
    if (activeFilter === 'in_progress') return summary.inProgressMilestones
    if (activeFilter === 'pending') return summary.pendingMilestones
    return []
  }, [activeFilter, summary])
  const milestonesToDisplay = activeFilter ? filteredMilestones : summary.allMilestones
  const stageMilestoneGroups = useMemo(() => {
    const groups = STAGE_DEFINITIONS.map((definition) => {
      const allStageMilestones = summary.allMilestones.filter(
        (milestone) => getDetailedStageKey(milestone.stage) === definition.key
      )
      const groupSummary = summary.stageBreakdown.find(
        (stage) => stage.key === definition.weightKey
      )
      const corSummary = summary.stageBreakdown.find((stage) => stage.key === 'COR')
      const progress =
        allStageMilestones.length > 0
          ? Math.round(
              allStageMilestones.reduce((sum, milestone) => sum + milestone.percentage, 0) /
                allStageMilestones.length
            )
          : definition.key === 'COR'
            ? corSummary?.progress || 0
            : 0

      return {
        ...definition,
        progress,
        count: allStageMilestones.length || (definition.key === 'COR' ? corSummary?.count || 0 : 0),
        weight: groupSummary?.weight || 0,
        milestones: milestonesToDisplay.filter(
          (milestone) => getDetailedStageKey(milestone.stage) === definition.key
        )
      }
    })

    if (
      summary.allMilestones.some((milestone) => getDetailedStageKey(milestone.stage) === 'OTHER')
    ) {
      const otherMilestones = summary.allMilestones.filter(
        (milestone) => getDetailedStageKey(milestone.stage) === 'OTHER'
      )
      groups.push({
        key: 'OTHER',
        label: 'Other',
        weightGroup: 'Included with IFA / RIFA',
        weight: summary.stageWeights.IFA,
        progress: Math.round(
          otherMilestones.reduce((sum, milestone) => sum + milestone.percentage, 0) /
            otherMilestones.length
        ),
        count: otherMilestones.length,
        milestones: milestonesToDisplay.filter(
          (milestone) => getDetailedStageKey(milestone.stage) === 'OTHER'
        )
      })
    }

    return groups
  }, [milestonesToDisplay, summary])

  const openStageBreakdown = () => {
    setActiveFilter(null)
    setIsStageBreakdownOpen(true)
    setExpandedStageKey(null)
    setIsHoveringBar(false)
  }

  const closeStageBreakdown = () => {
    setActiveFilter(null)
    setIsStageBreakdownOpen(false)
    setExpandedStageKey(null)
  }

  const getRfiLabel = (rfi, index) => {
    const code = rfi.serialNo || rfi.rfiNo || rfi.rfiNumber || rfi.code
    const subject = rfi.subject || rfi.title || 'Untitled RFI'
    return code ? `${code} — ${subject}` : `RFI #${index + 1} — ${subject}`
  }

  const completedWidth = Math.min(100, Math.max(0, summary.completedSegmentPercent))
  const inProgressWidth = Math.min(
    100 - completedWidth,
    Math.max(0, summary.inProgressSegmentPercent)
  )

  return (
    <section
      aria-label="Overall project progress"
      className="bg-white border border-gray-200 border-l-6 border-l-[#6BBD45] p-5 shadow-sm"
    >
      {/* Top Row: Title + Stage Weights + Status Badge + Overall Percentage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-black">
            Overall Project Progress
          </h3>

          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-gray-50 text-gray-600 border border-gray-200 text-[11px] font-semibold uppercase tracking-wide">
            {summary.stageBreakdown.map((stage, idx) => (
              <React.Fragment key={stage.key}>
                {idx > 0 && <span className="text-gray-300">|</span>}
                <span>
                  {stage.label}: {stage.weight}%
                </span>
              </React.Fragment>
            ))}
          </span>

          {summary.waitingForRfiResponse && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-300 text-xs font-bold uppercase tracking-wide">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              Waiting for RFI Response
            </span>
          )}

          {summary.allMilestonesAndRfisComplete && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold uppercase tracking-wide">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              All Milestones &amp; RFIs Complete
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-extrabold text-black tabular-nums">
            {summary.overallPercent}%
          </span>
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            ({summary.completedCount} / {summary.totalCount} Milestones)
          </span>
        </div>
      </div>

      {/* Overall Progress Bar with Hover Summary and Clickable Stage Breakdown */}
      <div
        className="mt-4 relative"
        onMouseEnter={() => setIsHoveringBar(true)}
        onMouseLeave={() => setIsHoveringBar(false)}
      >
        <div
          className="w-full h-4 bg-gray-200 overflow-hidden flex cursor-pointer"
          role="progressbar"
          aria-valuenow={summary.overallPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {completedWidth > 0 && (
            <button
              type="button"
              onClick={openStageBreakdown}
              className="h-full bg-[#6BBD45] hover:brightness-95 transition-all duration-300 focus:outline-none"
              style={{ width: `${completedWidth}%` }}
              aria-label={`View stage progress. Overall progress: ${summary.overallPercent}%`}
            />
          )}
          {inProgressWidth > 0 && (
            <button
              type="button"
              onClick={openStageBreakdown}
              className="h-full bg-amber-400 hover:brightness-95 transition-all duration-300 focus:outline-none"
              style={{ width: `${inProgressWidth}%` }}
              aria-label={`View stage progress. Overall progress: ${summary.overallPercent}%`}
            />
          )}
          <button
            type="button"
            onClick={openStageBreakdown}
            className="flex-1 h-full bg-transparent focus:outline-none"
            aria-label={`View stage progress. Overall progress: ${summary.overallPercent}%`}
          />
        </div>

        {/* Hover Popover showing Completed, In Progress, Pending & Stage Progress */}
        {isHoveringBar && (
          <div className="absolute left-0 right-0 top-full pt-2 z-30">
            <div className="bg-white border border-gray-300 shadow-lg p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide">
                <div className="flex flex-wrap items-center gap-2">
                  {FILTER_TABS.map((tab) => {
                    const count = getCountForFilter(tab.key)
                    const isSelected = activeFilter === tab.key
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => toggleFilter(tab.key)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-gray-900 text-white border-gray-900'
                            : 'bg-gray-50 text-gray-800 border-gray-200 hover:border-gray-400 hover:bg-gray-100'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 inline-block shrink-0 ${tab.dotClass}`} />
                        <span>
                          {tab.label}: {count} / {summary.totalCount}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-600">
                  {summary.stageBreakdown.map((stage) => (
                    <span
                      key={stage.key}
                      className="px-2 py-0.5 bg-slate-50 border border-slate-200 text-slate-700"
                    >
                      {stage.label} ({stage.weight}%): {stage.progress}%
                    </span>
                  ))}
                </div>
              </div>
              <p className="mt-1.5 text-[10px] font-medium uppercase tracking-wide text-gray-500">
                Click the progress bar to view each stage and its milestone progress
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Expanded Stage Breakdown on Click */}
      {isStageBreakdownOpen && (
        <div className="mt-4 bg-slate-50 border border-gray-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-2">
              {FILTER_TABS.map((tab) => {
                const count = getCountForFilter(tab.key)
                const isSelected = activeFilter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => toggleFilter(tab.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                    }`}
                  >
                    <span className={`w-2 h-2 inline-block shrink-0 ${tab.dotClass}`} />
                    {tab.label} ({count})
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={closeStageBreakdown}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-gray-600 hover:text-black border border-transparent hover:border-gray-300"
              aria-label="Close stage breakdown"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
          </div>

          <div className="space-y-4">
            {stageMilestoneGroups.map((stage) => (
              <section key={stage.key} className="bg-white border border-gray-200 p-3">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedStageKey((prev) => (prev === stage.key ? null : stage.key))
                  }
                  aria-expanded={expandedStageKey === stage.key}
                  aria-controls={`stage-milestones-${stage.key}`}
                  aria-label={`${stage.label}: ${stage.progress}% complete, ${stage.count} items. ${
                    expandedStageKey === stage.key ? 'Hide' : 'Show'
                  } milestones`}
                  className="w-full text-left"
                >
                  <span className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-xs font-bold uppercase tracking-wide text-gray-900">
                      {stage.label}
                      <span className="ml-2 text-[10px] font-semibold text-gray-500">
                        {stage.key === 'COR'
                          ? `(${stage.weight}% of overall)`
                          : stage.weightGroup
                            ? `(part of ${stage.weight}% ${stage.weightGroup} weight)`
                            : '(included with IFA / RIFA)'}
                      </span>
                    </span>
                    <span className="text-right shrink-0">
                      <span className="text-xs font-extrabold text-black tabular-nums">
                        {stage.progress}% Complete
                      </span>
                      <span className="ml-2 text-[10px] font-semibold uppercase text-gray-500">
                        {stage.count} {stage.count === 1 ? 'Item' : 'Items'}
                      </span>
                    </span>
                  </span>

                  <span
                    className="block w-full h-2.5 bg-gray-200 overflow-hidden"
                    aria-hidden="true"
                  >
                    <span
                      className={`block h-full transition-all duration-300 ${
                        stage.progress >= 100
                          ? 'bg-[#6BBD45]'
                          : stage.progress > 0
                            ? 'bg-amber-400'
                            : 'bg-gray-300'
                      }`}
                      style={{ width: `${stage.progress}%` }}
                    />
                  </span>
                </button>

                <div id={`stage-milestones-${stage.key}`} hidden={expandedStageKey !== stage.key}>
                  {expandedStageKey === stage.key &&
                    (stage.milestones.length === 0 ? (
                      <p className="mt-2 text-[10px] font-medium uppercase tracking-wide text-gray-500">
                        {stage.key === 'COR' && stage.count > 0
                          ? `Progress includes ${stage.count} change orders; no linked milestones.`
                          : activeFilter
                            ? `No ${activeFilter.replace('_', ' ')} milestones in this stage.`
                            : 'No linked milestones in this stage.'}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mt-3">
                        {stage.milestones.map((ms, idx) => (
                          <div
                            key={ms.id || idx}
                            className="bg-white border border-gray-200 p-3 flex flex-col gap-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div
                                  className="text-xs font-bold text-gray-900 truncate"
                                  title={ms.name}
                                >
                                  {ms.name}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase text-gray-500">
                                  <span className="px-1.5 py-0.5 bg-gray-100 border border-gray-200 text-gray-700">
                                    {ms.stage}
                                  </span>
                                  {ms.totalTasksCount > 0 && (
                                    <span>
                                      {ms.completedTasksCount} / {ms.totalTasksCount} Tasks Done
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <div className="text-xs font-extrabold text-black tabular-nums">
                                  {ms.percentage}% Completed
                                </div>
                                {ms.remainingPercentage > 0 && (
                                  <div className="text-[10px] font-semibold text-gray-500 tabular-nums">
                                    {ms.remainingPercentage}% Remaining
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="w-full h-2 bg-gray-200 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  ms.isCompleted
                                    ? 'bg-[#6BBD45]'
                                    : ms.percentage > 0
                                      ? 'bg-amber-400'
                                      : 'bg-gray-300'
                                }`}
                                style={{ width: `${ms.percentage}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* Conditional Waiting for RFI Response Banner */}
      {summary.waitingForRfiResponse && (
        <div className="mt-4 bg-amber-50 border border-amber-300 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <FileQuestion className="w-4 h-4 text-amber-700 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wide text-amber-900">
                Waiting for RFI Response ({summary.pendingRfis.length} Pending)
              </span>
            </div>
            {typeof setActiveTab === 'function' && (
              <button
                type="button"
                onClick={() => setActiveTab('rfi')}
                className="touch-target inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-amber-900 hover:text-black underline underline-offset-2"
              >
                View RFI Tab
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            {summary.pendingRfis.map((rfi, index) => {
              const rfiId = rfi.id || rfi._id
              return (
                <button
                  key={rfiId || index}
                  type="button"
                  onClick={() => {
                    if (rfiId) setSelectedRfiId(rfiId)
                    else if (typeof setActiveTab === 'function') setActiveTab('rfi')
                  }}
                  className="touch-target w-full flex items-center justify-between gap-3 px-3 py-2 bg-white border border-amber-200 hover:border-amber-400 hover:bg-amber-50/40 text-left transition-colors"
                >
                  <span className="text-xs font-semibold text-gray-900 truncate">
                    {getRfiLabel(rfi, index)}
                  </span>
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold uppercase shrink-0">
                    {rfi.resolvedStatus}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {selectedRfiId && (
        <GetRFIByID
          id={selectedRfiId}
          onClose={() => {
            setSelectedRfiId(null)
            onRfiUpdated?.()
          }}
        />
      )}
    </section>
  )
}

export default ProjectOverallProgressCard
