const normalizeBundleName = (name) =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/^modelling/, 'modeling')

export const getWbsBundleSortRank = (name) => {
  const normalized = normalizeBundleName(name)

  if (normalized.includes('modeling') && normalized.includes('mainsteelplacement')) return 0
  if (
    normalized.includes('modeling') &&
    normalized.includes('mainsteelconnection') &&
    !normalized.includes('placement')
  ) {
    return 1
  }
  if (normalized.includes('miscsteelplacementandconnection')) return 2
  if (normalized.includes('erection') && normalized.includes('mainsteel')) return 3
  if (normalized.includes('erection') && normalized.includes('miscsteel')) return 4
  if (
    (normalized.includes('detailing') || normalized.includes('detail')) &&
    normalized.includes('mainsteel')
  ) {
    return 5
  }
  if (
    (normalized.includes('detailing') || normalized.includes('detail')) &&
    normalized.includes('miscsteel')
  ) {
    return 6
  }
  if (normalized.includes('other')) return 7

  return 8
}

export const compareWbsBundleNames = (left, right) => {
  const rankDifference = getWbsBundleSortRank(left) - getWbsBundleSortRank(right)
  if (rankDifference !== 0) return rankDifference

  return String(left || '').localeCompare(String(right || ''), undefined, {
    numeric: true,
    sensitivity: 'base'
  })
}
