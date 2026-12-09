const ALLOCATION_COUNTED_STATUSES = new Set(['USER_FAULT', 'TECHNICAL_ISSUE'])

const getAllocatedSeconds = (allocatedHours) => {
  if (typeof allocatedHours === 'number') {
    return Number.isFinite(allocatedHours) ? allocatedHours * 3600 : 0
  }

  if (typeof allocatedHours !== 'string' || !allocatedHours.trim()) return 0

  const [hours, minutes] = allocatedHours.split(':').map(Number)
  if (!Number.isFinite(hours)) return 0
  return hours * 3600 + (Number.isFinite(minutes) ? minutes * 60 : 0)
}

export const getProjectWorkedSeconds = (task) => {
  const status = String(task?.status || '').toUpperCase().trim()

  if (ALLOCATION_COUNTED_STATUSES.has(status)) {
    return getAllocatedSeconds(task?.allocationLog?.allocatedHours || task?.duration)
  }

  return (task?.workingHourTask || []).reduce(
    (sum, entry) => sum + (Number(entry?.duration_seconds) || 0),
    0
  )
}
