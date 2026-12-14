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

const RESOLVED_CO_STATUSES = new Set(['APPROVED', 'COMPLETED', 'COMPLETE', 'CLOSED'])

export function getMilestoneStageGroup(stage) {
  const normalized = String(stage || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
  if (normalized.includes('RIFA') || normalized === 'IFA' || normalized.startsWith('IFA')) {
    return 'IFA'
  }
  if (normalized.includes('RIFC') || normalized === 'IFC' || normalized.startsWith('IFC')) {
    return 'IFC'
  }
  if (
    normalized === 'CO' ||
    normalized === 'COR' ||
    normalized.includes('CHANGEORDER')
  ) {
    return 'COR'
  }
  return 'OTHER'
}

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
  let completedTasksCount = 0
  if (totalTasks > 0) {
    completedTasksCount = validTasks.filter((t) => {
      const s = String(t?.status || '').trim().toUpperCase().replace(/\s+/g, '_')
      return (
        COMPLETED_TASK_STATUSES.has(s) ||
        COMPLETED_TASK_STATUSES.has(String(t?.status || '').trim().toUpperCase())
      )
    }).length
    taskProgress = Math.round((completedTasksCount / totalTasks) * 100)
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
    completedTasksCount,
    totalTasksCount: totalTasks,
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

export function calculateOverallProjectProgress(
  milestones = [],
  submittalList = [],
  rfiList = [],
  options = {}
) {
  const { changeOrderCount = 0, changeOrderData = [], projectStage = '' } = options || {}
  const list = Array.isArray(milestones) ? milestones : []
  const coList = Array.isArray(changeOrderData) ? changeOrderData : []
  const totalCount = list.length

  const computedMilestones = list.map((ms) => computeMilestoneProgress(ms, submittalList))

  let completedCount = 0
  let inProgressCount = 0
  let pendingCount = 0

  const completedMilestones = []
  const inProgressMilestones = []
  const pendingMilestones = []
  const allMilestones = []

  const stageBuckets = {
    IFA: [],
    IFC: [],
    COR: [],
    OTHER: []
  }

  computedMilestones.forEach((ms) => {
    const pct = ms.progress
    const isDone = ms.isCompleted || pct >= 100
    const category = isDone ? 'completed' : pct > 0 ? 'in_progress' : 'pending'
    const stageGroup = getMilestoneStageGroup(ms.stage || projectStage)

    const item = {
      id: ms.id || ms._id,
      name: ms.subject || ms.name || 'Milestone',
      stage: ms.stage || projectStage || '—',
      stageGroup,
      percentage: pct,
      remainingPercentage: Math.max(0, 100 - pct),
      category,
      isCompleted: isDone,
      completedTasksCount: ms.completedTasksCount || 0,
      totalTasksCount: ms.totalTasksCount || 0
    }

    allMilestones.push(item)
    stageBuckets[stageGroup].push(item)

    if (isDone) {
      completedCount += 1
      completedMilestones.push(item)
    } else if (pct > 0) {
      inProgressCount += 1
      inProgressMilestones.push(item)
    } else {
      pendingCount += 1
      pendingMilestones.push(item)
    }
  })

  const hasChangeOrder =
    stageBuckets.COR.length > 0 ||
    Number(changeOrderCount) > 0 ||
    coList.length > 0 ||
    getMilestoneStageGroup(projectStage) === 'COR'

  const stageWeights = {
    IFA: hasChangeOrder ? 55 : 70,
    IFC: 30,
    COR: hasChangeOrder ? 15 : 0
  }

  const avgBucketPercent = (items) => {
    if (!items || items.length === 0) return 0
    const sum = items.reduce((acc, m) => acc + m.percentage, 0)
    return sum / items.length
  }

  // If OTHER milestones exist alongside recognized stage buckets, include them in fallback/IFA bucket;
  // if NO recognized stage buckets exist at all, compute unweighted average across all milestones.
  const hasAnyRecognizedStage =
    stageBuckets.IFA.length > 0 ||
    stageBuckets.IFC.length > 0 ||
    stageBuckets.COR.length > 0

  let completedSegmentPercent = 0
  let inProgressSegmentPercent = 0
  let ifaProgress = 0
  let ifcProgress = 0
  let corProgress = 0

  if (!hasAnyRecognizedStage && !hasChangeOrder && allMilestones.length > 0) {
    const share = 100 / allMilestones.length
    allMilestones.forEach((m) => {
      if (m.isCompleted) completedSegmentPercent += share
      else if (m.percentage > 0) inProgressSegmentPercent += (share * m.percentage) / 100
    })
  } else {
    const effectiveIfaItems =
      stageBuckets.OTHER.length > 0
        ? [...stageBuckets.IFA, ...stageBuckets.OTHER]
        : stageBuckets.IFA

    ifaProgress = Math.round(avgBucketPercent(effectiveIfaItems))
    ifcProgress = Math.round(avgBucketPercent(stageBuckets.IFC))

    if (stageBuckets.COR.length > 0) {
      corProgress = Math.round(avgBucketPercent(stageBuckets.COR))
    } else if (coList.length > 0) {
      const resolvedCos = coList.filter((co) => {
        const s = String(co?.status || '')
          .trim()
          .toUpperCase()
          .replace(/\s+/g, '_')
        return RESOLVED_CO_STATUSES.has(s) || co?.isCompleted === true
      }).length
      corProgress = Math.round((resolvedCos / coList.length) * 100)
    }

    const addBucketSegments = (bucketItems, weightPct) => {
      if (!bucketItems.length || weightPct <= 0) return
      const perItemWeight = weightPct / bucketItems.length
      bucketItems.forEach((m) => {
        if (m.isCompleted) {
          completedSegmentPercent += perItemWeight
        } else if (m.percentage > 0) {
          inProgressSegmentPercent += (perItemWeight * m.percentage) / 100
        }
      })
    }

    addBucketSegments(effectiveIfaItems, stageWeights.IFA)
    addBucketSegments(stageBuckets.IFC, stageWeights.IFC)

    if (stageBuckets.COR.length > 0) {
      addBucketSegments(stageBuckets.COR, stageWeights.COR)
    } else if (hasChangeOrder && corProgress > 0) {
      if (corProgress >= 100) completedSegmentPercent += stageWeights.COR
      else inProgressSegmentPercent += (stageWeights.COR * corProgress) / 100
    }
  }

  const overallPercent =
    totalCount === 0 && !hasChangeOrder
      ? 0
      : Math.min(100, Math.round(completedSegmentPercent + inProgressSegmentPercent))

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
    hasChangeOrder,
    stageWeights,
    stageBreakdown: [
      {
        key: 'IFA',
        label: 'IFA / RIFA',
        weight: stageWeights.IFA,
        progress: ifaProgress,
        count:
          stageBuckets.IFA.length +
          (hasAnyRecognizedStage ? stageBuckets.OTHER.length : 0)
      },
      {
        key: 'IFC',
        label: 'IFC / RIFC',
        weight: stageWeights.IFC,
        progress: ifcProgress,
        count: stageBuckets.IFC.length
      },
      ...(hasChangeOrder
        ? [
            {
              key: 'COR',
              label: 'COR',
              weight: stageWeights.COR,
              progress: corProgress,
              count: stageBuckets.COR.length || coList.length || Number(changeOrderCount) || 0
            }
          ]
        : [])
    ],
    completedCount,
    inProgressCount,
    pendingCount,
    completedSegmentPercent,
    inProgressSegmentPercent,
    completedMilestones,
    inProgressMilestones,
    pendingMilestones,
    allMilestones,
    allMilestonesCompleted,
    pendingRfis,
    waitingForRfiResponse,
    allMilestonesAndRfisComplete
  }
}
