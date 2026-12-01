import React, { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ArrowRight, FileQuestion } from 'lucide-react'
import { calculateOverallProjectProgress } from '../../../utils/projectProgressUtils'
import GetRFIByID from '../../rfi/GetRFIByID'

const ProjectOverallProgressCard = ({
  milestones = [],
  submittalData = [],
  rfiData = [],
  setActiveTab,
  onRfiUpdated
}) => {
  const [selectedRfiId, setSelectedRfiId] = useState(null)

  const summary = useMemo(
    () => calculateOverallProjectProgress(milestones, submittalData, rfiData),
    [milestones, submittalData, rfiData]
  )

  const getRfiLabel = (rfi, index) => {
    const code = rfi.serialNo || rfi.rfiNo || rfi.rfiNumber || rfi.code
    const subject = rfi.subject || rfi.title || 'Untitled RFI'
    return code ? `${code} — ${subject}` : `RFI #${index + 1} — ${subject}`
  }

  return (
    <section
      aria-label="Overall project progress"
      className="bg-white border border-gray-200 border-l-6 border-l-[#6BBD45] p-5 shadow-sm"
    >
      {/* Top Row: Title + Status Badge + Overall Percentage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-black">
            Overall Project Progress
          </h3>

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

      {/* Multi-Segment Single Progress Bar */}
      <div className="mt-4">
        <div
          className="w-full h-3.5 bg-gray-200 overflow-hidden flex"
          role="progressbar"
          aria-valuenow={summary.overallPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          title={`Overall: ${summary.overallPercent}% (Completed: ${summary.completedCount}/${summary.totalCount}, In Progress: ${summary.inProgressCount}/${summary.totalCount})`}
        >
          {summary.completedSegmentPercent > 0 && (
            <div
              className="h-full bg-[#6BBD45] transition-all duration-500"
              style={{ width: `${Math.min(100, summary.completedSegmentPercent)}%` }}
              title={`Completed milestones: ${summary.completedCount} / ${summary.totalCount}`}
            />
          )}
          {summary.inProgressSegmentPercent > 0 && (
            <div
              className="h-full bg-amber-400 transition-all duration-500"
              style={{
                width: `${Math.min(
                  100 - Math.min(100, summary.completedSegmentPercent),
                  summary.inProgressSegmentPercent
                )}%`
              }}
              title={
                summary.inProgressMilestones.length > 0
                  ? summary.inProgressMilestones
                      .map((m) => `${m.name}: ${m.percentage}%`)
                      .join(', ')
                  : `In progress: ${summary.inProgressCount} / ${summary.totalCount}`
              }
            />
          )}
        </div>
      </div>

      {/* Breakdown Legend & Counts */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold uppercase tracking-wide">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-gray-800">
            <span className="w-2.5 h-2.5 bg-[#6BBD45] inline-block shrink-0" />
            Completed: {summary.completedCount} / {summary.totalCount}
          </span>
          <span className="inline-flex items-center gap-1.5 text-gray-800">
            <span className="w-2.5 h-2.5 bg-amber-400 inline-block shrink-0" />
            In Progress: {summary.inProgressCount} / {summary.totalCount}
          </span>
          <span className="inline-flex items-center gap-1.5 text-gray-600">
            <span className="w-2.5 h-2.5 bg-gray-300 inline-block shrink-0" />
            Pending / Not Started: {summary.pendingCount} / {summary.totalCount}
          </span>
        </div>

        {summary.inProgressMilestones.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {summary.inProgressMilestones.map((m) => (
              <span
                key={m.id || m.name}
                className="px-2 py-0.5 bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold"
                title={`${m.name} (${m.percentage}%)`}
              >
                {m.name}: {m.percentage}%
              </span>
            ))}
          </div>
        )}
      </div>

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
