export const WBS_STAGE_SEQUENCE = ['IFA', 'RIFA', 'IFC', 'RIFC', 'CO']

export const normalizeWbsStage = (stage, fallback = '') =>
  String(stage || fallback || '')
    .trim()
    .toUpperCase()

export const getWbsTaskStage = (task, fallback = '') =>
  normalizeWbsStage(task.Stage || task.stage || task.projectBundle?.stage, fallback)
