const HOURS_IN_MS = 60 * 60 * 1000
const REVIEW_GRACE_PERIOD_MS = 24 * HOURS_IN_MS

const normalizeStatus = (status) =>
  String(status || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_')

const getAssignedUserIds = (task) => {
  const assignee = task.assignedTo ?? task.assigned_to
  const assignedToId =
    assignee && typeof assignee === 'object'
      ? (assignee.id ?? assignee._id ?? assignee.userId ?? assignee.user_id)
      : assignee

  return [task.userId, task.user_id, task.assignedToId, task.assigned_to_id, assignedToId]
    .filter((id) => id !== undefined && id !== null)
    .map(String)
}

const getWorkingHourEndMs = (session) => {
  const endTime = session?.end ?? session?.endTime ?? session?.endedAt ?? session?.ended_at
  if (!endTime) return null

  const endMs = new Date(endTime).getTime()
  return Number.isFinite(endMs) ? endMs : null
}

const formatDuration = (durationMs) => {
  const totalMinutes = Math.floor(durationMs / (60 * 1000))
  if (totalMinutes === 0) return 'less than 1 minute overdue'

  const days = Math.floor(totalMinutes / (24 * 60))
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60)
  const minutes = totalMinutes % 60
  const parts = []

  if (days) parts.push(`${days} day${days === 1 ? '' : 's'}`)
  if (hours) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`)
  if (minutes) {
    parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`)
  }

  return `${parts.join(' ')} overdue`
}

export const checkTaskCreationRestriction = (userTasks, currentUserId, now = new Date()) => {
  if (!Array.isArray(userTasks) || currentUserId === undefined || currentUserId === null) {
    return { isRestricted: false }
  }

  const nowMs = new Date(now).getTime()
  if (!Number.isFinite(nowMs)) return { isRestricted: false }

  let blockingTask
  let latestTaskEndMs = Infinity

  for (const task of userTasks) {
    if (!task || typeof task !== 'object') continue

    const status = normalizeStatus(task.status)
    if (
      ['COMPLETED', 'COMPLETE'].includes(status) ||
      !['IN_REVIEW', 'UNDER_REVIEW'].includes(status) ||
      !getAssignedUserIds(task).includes(String(currentUserId))
    ) {
      continue
    }

    const sessions = [
      ...(Array.isArray(task.workingHours) ? task.workingHours : []),
      ...(Array.isArray(task.workingHourTask) ? task.workingHourTask : [])
    ]
    const taskEndMs = sessions.reduce((latest, session) => {
      const endMs = getWorkingHourEndMs(session)
      return endMs !== null && endMs > latest ? endMs : latest
    }, -Infinity)

    if (
      Number.isFinite(taskEndMs) &&
      nowMs - taskEndMs >= REVIEW_GRACE_PERIOD_MS &&
      taskEndMs < latestTaskEndMs
    ) {
      blockingTask = task
      latestTaskEndMs = taskEndMs
    }
  }

  if (!blockingTask) return { isRestricted: false }

  const elapsedMs = nowMs - latestTaskEndMs
  return {
    isRestricted: true,
    blockingTask,
    lastEndTime: new Date(latestTaskEndMs),
    overdueFormatted: formatDuration(elapsedMs - REVIEW_GRACE_PERIOD_MS)
  }
}
