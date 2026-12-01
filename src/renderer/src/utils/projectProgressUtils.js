const COMPLETED_TASK_STATUSES = new Set([
  'COMPLETE',
  'VALIDATE_COMPLETE',
  'COMPLETE_OTHER',
  'USER_FAULT',
  'COMPLETED',
  'VALIDATE_COMPLETED'
])

const EXCLUDED_TASK_STATUSES = new Set(['WRONG_ALLOCATION', 'ABSENT', 'LEAVE'])

const COMPLETED_SUBMITTAL_STATUSES = new Set([
  'RELEASE_FOR_FABRICATION',
  'BFA_RECEIVED',
  'SUBMITTED_TO_EOR',
  'WAITING_FOR_BFA',
  'BFA_SENT',
  'COMPLETED',
  'COMPLETE',
  'CLOSED'
])

const COMPLETED_MILESTONE_STATUSES = new Set(['COMPLETED', 'COMPLETE', 'APPROVED'])

const RESOLVED_RFI_STATUSES = new Set([
  'CLOSED',
  'RECEIVED',
  'ANSWERED',
  'COMPLETED',
  'COMPLETE'
])

export function isSubmittalCompletedForMilestone(milestoneId, submittalList = []) {
  const mId = String(milestoneId)
  return (submittalList || []).some((sub) => {
    if (sub?.isAproovedByAdmin === false) return false

    let matches = false
    if (String(sub?.mileStoneId || sub?.milestoneId || sub?.milestone?.id) === mId) matches = true
    if (
      Array.isArray(sub?.mileStoneIds) &&
      sub.mileStoneIds.some((link) => {
        const linkId = typeof link === 'string' ? link : link?.id || link?.mileStoneId || link?.milestoneId
        return String(linkId) === mId
      })
    ) {
      matches = true
    }
    if (Array.isArray(sub?.mileStones) && sub.mileStones.some((m) => String(m?.id || m?._id) === mId)) {
      matches = true
    }
    if (
      sub?.mileStoneBelongsTo &&
      String(sub.mileStoneBelongsTo.id || sub.mileStoneBelongsTo._id) === mId
    ) {
      matches = true
    }

    if (!matches) return false

    const subStatus = String(sub.wbtStatus || sub.status || '')
      .toUpperCase()
      .replace(/\s+/g, '_')
    return COMPLETED_SUBMITTAL_STATUSES.has(subStatus)
  })
}

export function computeMilestoneProgress(ms, submittalList = []) {
  const msTasks = ms?.Tasks || ms?.tasks || []
  const validTasks = msTasks.filter((t) => {
    const s = String(t?.status || '').trim().toUpperCase().replace(/\s+/g, '_')
    return !EXCLUDED_TASK_STATUSES.has(s)
  })
  const totalTasks = validTasks.length

  let taskProgress = 0
  if (totalTasks > 0) {
    const completedCount = validTasks.filter((t) => {
      const s = String(t?.status || '').trim().toUpperCase().replace(/\s+/g, '_')
      return (
        COMPLETED_TASK_STATUSES.has(s) ||
        COMPLETED_TASK_STATUSES.has(String(t?.status || '').trim().toUpperCase())
      )
    }).length
    taskProgress = Math.round((completedCount / totalTasks) * 100)
  }

  let timeProgress = 0
  const start = new Date(ms?.startDate || ms?.StartDate)
  const approval = new Date(ms?.approvalDate || ms?.ApprovalDate)
  if (!isNaN(start.getTime()) && !isNaN(approval.getTime())) {
    const totalDuration = approval.getTime() - start.getTime()
    const elapsed = Date.now() - start.getTime()
    if (totalDuration > 0) {
      timeProgress = Math.min(100, Math.max(0, Math.round((elapsed / totalDuration) * 100)))
    } else if (Date.now() > approval.getTime()) {
      timeProgress = 100
    }
  }

  let manualProgress = 0
  if (Number(ms?.completeionPercentage) > 0) {
    manualProgress = Number(ms.completeionPercentage)
  } else if (Number(ms?.completionPercentage) > 0) {
    manualProgress = Number(ms.completionPercentage)
  } else if (Number(ms?.percentage) > 0) {
    manualProgress = Number(ms.percentage)
  }

  const rawStatus = String(ms?.status || '').trim().toUpperCase()
  const isCompleteStatus = COMPLETED_MILESTONE_STATUSES.has(rawStatus)
  const isSubmissionCompleted =
    isCompleteStatus || isSubmittalCompletedForMilestone(ms?.id || ms?._id, submittalList)

  let finalProgress = 0
  if (isSubmissionCompleted) {
    finalProgress = 100
  } else if (totalTasks > 0) {
    const rawProgress = manualProgress > 0 ? manualProgress : taskProgress
    finalProgress = Math.round((rawProgress * 80) / 100)
  } else if (manualProgress > 0) {
    finalProgress = manualProgress > 80 ? 80 : manualProgress
  }

  finalProgress = Math.min(100, Math.max(0, Math.round(finalProgress)))

  return {
    ...ms,
    progress: finalProgress,
    taskPercentage: taskProgress,
    timePercent: timeProgress,
    isCompleted: isCompleteStatus || finalProgress >= 100
  }
}

export function resolveRfiStatus(item) {
  if (!item) return 'PENDING'

  if (item.wbtStatus) {
    const statusStr = String(item.wbtStatus).trim().toUpperCase()
    return statusStr === 'COMPLETE' ? 'CLOSED' : statusStr
  }

  const responses = item.rfiresponse || []
  if (responses.length > 0) {
    const sorted = [...responses].sort(
      (a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0)
    )
    const latest = sorted[0]
    const rfiStatus = latest?.wbtStatus || latest?.status
    if (rfiStatus) {
      const statusStr = String(rfiStatus).trim().toUpperCase()
      return statusStr === 'COMPLETE' ? 'CLOSED' : statusStr
    }
  }

  if (item.status === false || item.status === 'OPEN' || item.status === 'PENDING') {
    return 'PENDING'
  }
  if (String(item.status || '').trim().toUpperCase() === 'COMPLETE') {
    return 'CLOSED'
  }
  return 'ANSWERED'
}

export function calculateOverallProjectProgress(milestones = [], submittalList = [], rfiList = []) {
  const list = Array.isArray(milestones) ? milestones : []
  const totalCount = list.length

  const computedMilestones = list.map((ms) => computeMilestoneProgress(ms, submittalList))

  let completedCount = 0
  let inProgressCount = 0
  let pendingCount = 0
  let totalPercentageSum = 0
  let inProgressPercentageSum = 0
  const inProgressMilestones = []

  computedMilestones.forEach((ms) => {
    const pct = ms.progress
    totalPercentageSum += pct

    if (ms.isCompleted || pct >= 100) {
      completedCount += 1
    } else if (pct > 0) {
      inProgressCount += 1
      inProgressPercentageSum += pct
      inProgressMilestones.push({
        id: ms.id || ms._id,
        name: ms.subject || ms.name || 'Milestone',
        percentage: pct
      })
    } else {
      pendingCount += 1
    }
  })

  const overallPercent = totalCount === 0 ? 0 : Math.round(totalPercentageSum / totalCount)
  const completedSegmentPercent = totalCount === 0 ? 0 : (completedCount / totalCount) * 100
  const inProgressSegmentPercent =
    totalCount === 0 ? 0 : (inProgressPercentageSum / (totalCount * 100)) * 100

  const allMilestonesCompleted = totalCount > 0 && completedCount === totalCount

  const pendingRfis = (Array.isArray(rfiList) ? rfiList : [])
    .map((rfi) => ({
      ...rfi,
      resolvedStatus: resolveRfiStatus(rfi)
    }))
    .filter((rfi) => !RESOLVED_RFI_STATUSES.has(rfi.resolvedStatus))

  const waitingForRfiResponse = allMilestonesCompleted && pendingRfis.length > 0
  const allMilestonesAndRfisComplete = allMilestonesCompleted && pendingRfis.length === 0

  return {
    totalCount,
    overallPercent,
    completedCount,
    inProgressCount,
    pendingCount,
    completedSegmentPercent,
    inProgressSegmentPercent,
    inProgressMilestones,
    allMilestonesCompleted,
    pendingRfis,
    waitingForRfiResponse,
    allMilestonesAndRfisComplete
  }
}
