import React, { useEffect, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  Loader2,
  Calendar,
  User,
  FileText,
  Clock4,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Building2,
  Hash,
  Timer,
  Users,
  Pause,
  Play,
  Square,
  ClipboardList,
  Clock,
  GraduationCap,
  Target,
  ProjectorIcon
} from 'lucide-react'
import Service from '../../api/Service'
import { toast } from 'react-toastify'
import { Button } from '../ui/button'
import EditTask from './EditTask'
import { Edit } from 'lucide-react'
import Comment from './comments/Comment'
import RequestTrainingModal from '../training/RequestTrainingModal'
import { useFloatingTimer } from '../../hooks/useFloatingTimer'

const FetchTaskByID = ({ id, onClose, refresh, readOnly = false }) => {
  const [task, setTask] = useState(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [showWorkSummary, setShowWorkSummary] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [staffData, setStaffData] = useState([])
  const [isEndModalOpen, setIsEndModalOpen] = useState(false)
  const [endComment, setEndComment] = useState('')
  const [completionPercentage, setCompletionPercentage] = useState('')
  const userRole = sessionStorage.getItem('userRole')?.toLowerCase() || ''
  const currentUserId = sessionStorage.getItem('userId')
  const assignedUserId = task?.user_id || task?.userId || task?.assignedToId || task?.user?.id
  const isAssignedUser = currentUserId != null && assignedUserId != null && String(currentUserId) === String(assignedUserId)
  const canControlTask = !readOnly && isAssignedUser
  const [isRequestingTraining, setIsRequestingTraining] = useState(false)
  const [expandedWorkingDates, setExpandedWorkingDates] = useState({})

  // The app-level listener handles widget controls even when this task modal
  // is closed. This hook instance only sends timer updates from this view.
  const timer = useFloatingTimer()

  const toggleWorkingDate = (date) => {
    setExpandedWorkingDates((prev) => ({ ...prev, [date]: !prev[date] }))
  }

  const fetchTask = async () => {
    if (!id) return
    try {
      setLoading(true)
      const response = await Service.GetTaskById(id.toString())
      let loadedTask = response?.data || null
      if (loadedTask && isReworkMode(loadedTask) && Array.isArray(loadedTask.workingHourTask)) {
        loadedTask = {
          ...loadedTask,
          workingHourTask: loadedTask.workingHourTask.map((wh) => {
            const isOpen =
              wh?.ended_at === null ||
              wh?.ended_at === undefined ||
              String(wh.ended_at).toLowerCase() === 'null' ||
              !wh.ended_at
            return isOpen ? { ...wh, type: 'REWORK' } : wh
          })
        }
      }
      setTask(loadedTask)
      if (String(sessionStorage.getItem('widgetPendingStopTaskId')) === String(loadedTask?.id)) {
        sessionStorage.removeItem('widgetPendingStopTaskId')
        setEndComment('')
        setIsEndModalOpen(true)
      }
    } catch (error) {
      console.error('Error fetching task:', error)
      toast.error('Failed to load task details')
    } finally {
      setLoading(false)
    }
  }

  const commentsRef = React.useRef(null)

  useEffect(() => {
    if (!task?.id) return
    const observer = new IntersectionObserver(
      async (entries) => {
        if (entries[0].isIntersecting) {
          try {
            const fetchUnread = [
              'admin',
              'deputy_manager',
              'dept_manager',
              'project_manager'
            ].includes(userRole)
              ? Service.FetchUnreadCommentsMyTeam()
              : Service.FetchUnreadCommentsMyTasks()
            const unreadRes = await fetchUnread
            const unreads = unreadRes?.data || unreadRes || []
            const taskUnreads = unreads.filter(
              (c) => String(c.task_id) === String(id) || String(c.taskId) === String(id)
            )
            if (taskUnreads.length > 0) {
              await Service.MarkCommentsAsRead({
                commentIds: taskUnreads.map((c) => c.id || c._id)
              })
              if (refresh) refresh()
            }
          } catch (err) {
            console.error('Failed to mark comments as read on scroll', err)
          }
          observer.disconnect()
        }
      },
      { threshold: 0.1 }
    )
    if (commentsRef.current) observer.observe(commentsRef.current)
    return () => observer.disconnect()
  }, [task?.id, id, refresh])

  useEffect(() => {
    fetchTask()
    const fetchStaff = async () => {
      try {
        const data = await Service.FetchAllEmployee()
        setStaffData(data || [])
      } catch (err) {
        console.error('Failed to fetch staff', err)
      }
    }
    fetchStaff()

    const handleTaskUpdated = () => {
      import('react-toastify').then(({ toast }) => {
        toast.info('Auto-refreshing task details...', { autoClose: 3000 })
      })
      fetchTask()
      if (refresh) refresh()
    }
    window.addEventListener('task-updated', handleTaskUpdated)
    return () => window.removeEventListener('task-updated', handleTaskUpdated)
  }, [id])

  useEffect(() => {
    const openEndDialogFromWidget = (event) => {
      if (String(event.detail?.taskId) !== String(id)) return
      sessionStorage.removeItem('widgetPendingStopTaskId')
      setEndComment('')
      setIsEndModalOpen(true)
    }
    window.addEventListener('taskmatrix:open-task', openEndDialogFromWidget)
    return () => window.removeEventListener('taskmatrix:open-task', openEndDialogFromWidget)
  }, [id])

  const handleAddComment = async (data) => {
    try {
      const user_id = sessionStorage.getItem('userId')
      const payload = {
        task_id: task.id,
        user_id: Number(user_id),
        data: data.comment
      }
      await Service.AddTaskComment(payload)
      toast.success('Comment added successfully')
      fetchTask()
    } catch (error) {
      console.error(error)
      toast.error('Failed to add comment')
    }
  }

  const handleAcknowledgeComment = async (commentId, data) => {
    try {
      const payload = {
        ...data
      }
      await Service.AddTaskCommentAcknowledged(commentId, payload)
      toast.success('Comment acknowledged')
      fetchTask()
    } catch (error) {
      console.error(error)
      toast.error('Failed to acknowledge comment')
    }
  }

  const resolveLatestWorkId = (workingHourTask) => {
    if (!Array.isArray(workingHourTask) || workingHourTask.length === 0) return null

    const active = workingHourTask.find(
      (wh) =>
        wh?.ended_at === null ||
        wh?.ended_at === undefined ||
        String(wh.ended_at).toLowerCase() === 'null' ||
        !wh.ended_at
    )
    if (active) {
      const activeId = active.id || active._id
      if (activeId) return String(activeId)
    }

    const getTimestamp = (wh) => {
      const raw = wh?.updated_at || wh?.ended_at || wh?.started_at || wh?.created_at
      const ms = raw ? Date.parse(raw) : NaN
      return Number.isFinite(ms) ? ms : -1
    }

    let latest = workingHourTask[workingHourTask.length - 1]
    let latestTs = getTimestamp(latest)

    for (let i = 0; i < workingHourTask.length; i += 1) {
      const candidate = workingHourTask[i]
      const ts = getTimestamp(candidate)
      if (ts > latestTs) {
        latest = candidate
        latestTs = ts
      }
    }

    const latestId = latest?.id || latest?._id
    return latestId ? String(latestId) : null
  }

  const getActiveWorkID = () => {
    const id = resolveLatestWorkId(task?.workingHourTask)
    return id
  }

  const activeWorkID = getActiveWorkID()

  const formatSecondsToHHMM = (totalSeconds) => {
    if (!totalSeconds || isNaN(totalSeconds)) return '00:00'
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
  }

  const totalDurationSeconds =
    task?.workingHourTask?.reduce((acc, wh) => acc + (Number(wh.duration_seconds) || 0), 0) || 0

  const toIST = (dateString) => {
    if (!dateString) return '—'
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(dateString))
  }

  const formatDate = (dateString) => {
    if (!dateString) return '—'
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(new Date(dateString))
  }

  const getLatestWorkType = (workingHourTask) => {
    if (!Array.isArray(workingHourTask) || workingHourTask.length === 0) return ''
    const active = workingHourTask.find(
      (wh) =>
        wh?.ended_at === null ||
        wh?.ended_at === undefined ||
        String(wh.ended_at).toLowerCase() === 'null' ||
        !wh.ended_at
    )
    if (active) return String(active.type || '').trim().toUpperCase()
    const sorted = [...workingHourTask].sort((a, b) => {
      const ta = Date.parse(a?.updated_at || a?.ended_at || a?.started_at || a?.created_at || '') || 0
      const tb = Date.parse(b?.updated_at || b?.ended_at || b?.started_at || b?.created_at || '') || 0
      return tb - ta
    })
    return String(sorted[0]?.type || '').trim().toUpperCase()
  }

  const isReworkMode = (targetTask) => {
    const tId = targetTask?.id ?? id
    const statusUpper = String(targetTask?.status || '').trim().toUpperCase()
    const hasLatestReworkSession =
      ['IN_PROGRESS', 'BREAK', 'PAUSE', 'PAUSED'].includes(statusUpper) &&
      getLatestWorkType(targetTask?.workingHourTask) === 'REWORK'
    return (
      statusUpper === 'REWORK' ||
      String(targetTask?.taskType || '').trim().toUpperCase() === 'REWORK' ||
      Boolean(targetTask?.isRework) ||
      hasLatestReworkSession ||
      (tId != null && sessionStorage.getItem(`reworkTask_${tId}`) === 'true')
    )
  }

  const getEffectiveStatus = (targetTask) => {
    const rawStatus = String(targetTask?.status || '').trim().toUpperCase()
    if (rawStatus !== 'REWORK') return rawStatus

    const tId = targetTask?.id ?? id
    const storedPhase = tId != null ? sessionStorage.getItem(`reworkPhase_${tId}`) : null
    const hasOpenSession =
      Array.isArray(targetTask?.workingHourTask) &&
      targetTask.workingHourTask.some(
        (wh) =>
          wh?.ended_at === null ||
          wh?.ended_at === undefined ||
          String(wh.ended_at).toLowerCase() === 'null' ||
          !wh.ended_at
      )

    if (hasOpenSession) return 'IN_PROGRESS'
    if (storedPhase === 'IN_PROGRESS' || storedPhase === 'BREAK') return storedPhase
    return 'REWORK'
  }

  const handleAction = async (action) => {
    console.log('FetchTaskByID handleAction action:', action, 'task?.id:', task?.id, 'activeWorkID:', activeWorkID)
    if (!isAssignedUser) {
      toast.error('Only the assigned user can control this task')
      return
    }
    if (!task?.id) return
    try {
      setProcessing(true)
      const taskId = task.id.toString()
      const rework = isReworkMode(task)
      switch (action) {
        case 'start':
          console.log('FetchTaskByID handleAction start taskId:', taskId, 'rework:', rework)
          if (rework) {
            await Service.ReworkStart(taskId, {
              reworkStartTime: new Date().toISOString(),
              type: 'REWORK'
            })
            sessionStorage.setItem(`reworkTask_${taskId}`, 'true')
            sessionStorage.setItem(`reworkPhase_${taskId}`, 'IN_PROGRESS')
          } else {
            await Service.TaskStart(taskId)
          }
          toast.success('Task started')
          // Fetch fresh task data then start the widget
          {
            const freshRes = await Service.GetTaskById(taskId)
            const freshTask = freshRes?.data || null
            if (freshTask) timer.startTask(freshTask)
          }
          break
        case 'pause': {
          console.log('FetchTaskByID handleAction pause taskId:', taskId, 'activeWorkID:', activeWorkID)
          let whIdToUse = activeWorkID
          if (!whIdToUse) {
            console.warn('FetchTaskByID handleAction pause: no work session found. Attempting self-healing restart...')
            if (rework) {
              await Service.ReworkStart(taskId, {
                reworkStartTime: new Date().toISOString(),
                type: 'REWORK'
              })
            } else {
              await Service.TaskResume(taskId)
            }
            const freshTaskRes = await Service.GetTaskById(taskId)
            const freshTask = freshTaskRes?.data || freshTaskRes
            whIdToUse = resolveLatestWorkId(freshTask?.workingHourTask)
            console.log('FetchTaskByID handleAction pause: Self-healing resolved session ID:', whIdToUse)
            if (!whIdToUse) {
              return toast.error('Failed to auto-resume task session to pause it. Please try again.')
            }
          }
          await Service.TaskPause(taskId, { whId: whIdToUse })
          if (rework) {
            sessionStorage.setItem(`reworkPhase_${taskId}`, 'BREAK')
          }
          toast.info('Task paused')
          timer.pauseTask()
          break
        }
        case 'resume':
          console.log('FetchTaskByID handleAction resume taskId:', taskId, 'rework:', rework)
          if (rework) {
            await Service.ReworkStart(taskId, {
              reworkStartTime: new Date().toISOString(),
              type: 'REWORK'
            })
            sessionStorage.setItem(`reworkTask_${taskId}`, 'true')
            sessionStorage.setItem(`reworkPhase_${taskId}`, 'IN_PROGRESS')
          } else {
            await Service.TaskResume(taskId)
          }
          toast.success('Task resumed')
          timer.resumeTask()
          break
        case 'end': {
          console.log('FetchTaskByID handleAction end taskId:', taskId, 'activeWorkID:', activeWorkID)
          let whIdToUse = activeWorkID
          if (!whIdToUse) {
            console.warn('FetchTaskByID handleAction end: no work session found. Attempting self-healing restart...')
            if (rework) {
              await Service.ReworkStart(taskId, {
                reworkStartTime: new Date().toISOString(),
                type: 'REWORK'
              })
            } else {
              await Service.TaskResume(taskId)
            }
            const freshTaskRes = await Service.GetTaskById(taskId)
            const freshTask = freshTaskRes?.data || freshTaskRes
            whIdToUse = resolveLatestWorkId(freshTask?.workingHourTask)
            console.log('FetchTaskByID handleAction end: Self-healing resolved session ID:', whIdToUse)
            if (!whIdToUse) {
              return toast.error('Failed to auto-resume task session to end it. Please try again.')
            }
          }
          if (rework) {
            await Service.ReworkEnd(taskId, { whId: whIdToUse })
            sessionStorage.removeItem(`reworkTask_${taskId}`)
            sessionStorage.removeItem(`reworkPhase_${taskId}`)
          } else {
            await Service.TaskEnd(taskId, { whId: whIdToUse })
          }
          toast.success('Task completed')
          timer.stopTask()
          break
        }
      }
      await fetchTask()
      if (refresh) refresh()
      window.dispatchEvent(new Event('task-updated'))
    } catch (error) {
      console.error('FetchTaskByID handleAction error:', error)
      toast.error('Action failed. Please try again.')
    } finally {
      setProcessing(false)
    }
  }

  // Keep a ref up-to-date so the widget action callback (registered in the hook)
  // can call the latest handleAction without stale closures.
  const handleEndTask = async (e) => {
    if (!isAssignedUser) {
      toast.error('Only the assigned user can end this task')
      return
    }
    if (e) e.preventDefault()

    const cleanComment = endComment.replace(/[.,]/g, '').trim()

    if (cleanComment.length < 10) {
      toast.warning(
        'Please provide a meaningful summary of at least 10 characters before ending the task'
      )
      return
    }

    if (!completionPercentage) {
      toast.warning('Please select the completion percentage')
      return
    }
    console.log('FetchTaskByID handleEndTask task?.id:', task?.id, 'activeWorkID:', activeWorkID)
    
    let whIdToUse = activeWorkID
    const taskId = task?.id?.toString()
    if (!taskId) return

    if (!whIdToUse) {
      console.warn('FetchTaskByID handleEndTask: no work session found. Attempting self-healing restart...')
      try {
        if (isReworkMode(task)) {
          await Service.ReworkStart(taskId, {
            reworkStartTime: new Date().toISOString(),
            type: 'REWORK'
          })
        } else {
          await Service.TaskResume(taskId)
        }
        const freshTaskRes = await Service.GetTaskById(taskId)
        const freshTask = freshTaskRes?.data || freshTaskRes
        whIdToUse = resolveLatestWorkId(freshTask?.workingHourTask)
        console.log('FetchTaskByID handleEndTask: Self-healing resolved session ID:', whIdToUse)
      } catch (resumeErr) {
        console.error('FetchTaskByID handleEndTask: Self-healing resume failed:', resumeErr)
      }
      if (!whIdToUse) {
        toast.error('Cannot end task: No active session could be started.')
        return
      }
    }

    try {
      setProcessing(true)

      // Step 1: Update Task Completion Percentage
      console.log('FetchTaskByID handleEndTask: Updating task completion percentage to:', completionPercentage)
      await Service.UpdateTaskById(taskId, {
        lineItemCompletion: completionPercentage
      })

      // Step 2: Format the completion range (e.g., 81-90%)
      const formattedRange = completionPercentage.replace('RANGE_', '').replace(/_/g, '-') + '%'

      // Step 3: Add the structured comment
      const user_id = sessionStorage.getItem('userId')
      const commentPayload = {
        task_id: task.id,
        user_id: Number(user_id),
        data: `
          <div style="margin-bottom: 12px; font-family: sans-serif;">
            <div style="display: inline-block; background-color: #ecfdf5; color: #065f46; border: 1px solid #10b981; padding: 4px 12px; border-radius: 9999px; font-weight: 700; font-size: 13px; margin-bottom: 8px;">
              WBS Item Completion: ${formattedRange}
            </div>
            <div style="color: #374151; line-height: 1.6; white-space: pre-wrap;">
              ${endComment.replace(/\n/g, '<br/>')}
            </div>
          </div>
        `
      }
      console.log('FetchTaskByID handleEndTask: Adding comment:', commentPayload)
      await Service.AddTaskComment(commentPayload)

      // Step 3: End the task session
      console.log('FetchTaskByID handleEndTask: Ending task session with activeWorkID:', whIdToUse)
      if (isReworkMode(task)) {
        await Service.ReworkEnd(taskId, { whId: whIdToUse })
        sessionStorage.removeItem(`reworkTask_${taskId}`)
        sessionStorage.removeItem(`reworkPhase_${taskId}`)
      } else {
        await Service.TaskEnd(taskId, { whId: whIdToUse })
      }

      toast.success('Task completed successfully')
      setIsEndModalOpen(false)
      setEndComment('')
      setCompletionPercentage('')
      timer.stopTask()  // close the floating widget
      await fetchTask()
      if (refresh) refresh()
      window.dispatchEvent(new Event('task-updated'))
    } catch (error) {
      console.error('FetchTaskByID handleEndTask error:', error)
      toast.error('Failed to end task. Please try again.')
    } finally {
      setProcessing(false)
    }
  }

  const getStatusConfig = (status) => {
    const configs = {
      ASSIGNED: {
        label: 'Assigned',
        bg: 'bg-purple-200',
        text: 'text-purple-700',
        border: 'border-purple-300'
      },
      IN_PROGRESS: {
        label: 'In Progress',
        bg: 'bg-blue-100',
        text: 'text-blue-700',
        border: 'border-blue-300'
      },
      BREAK: {
        label: 'On Break',
        bg: 'bg-orange-100',
        text: 'text-orange-700',
        border: 'border-orange-300'
      },
      COMPLETED: {
        label: 'Completed',
        bg: 'bg-green-100',
        text: 'text-green-700',
        border: 'border-green-300'
      },
      PENDING: {
        label: 'Pending',
        bg: 'bg-yellow-100',
        text: 'text-yellow-700',
        border: 'border-yellow-300'
      },
      REWORK: {
        label: 'Rework',
        bg: 'bg-orange-100',
        text: 'text-orange-700',
        border: 'border-orange-300'
      }
    }
    return (
      configs[status?.toUpperCase() || ''] || {
        label: status || 'Unknown',
        bg: 'bg-gray-100',
        text: 'text-gray-700',
        border: 'border-gray-300'
      }
    )
  }

  const getPriorityLabel = (priority) => {
    switch (priority) {
      case 1:
        return { label: 'Low', color: 'text-yellow-600', bg: 'bg-yellow-50' }
      case 2:
        return { label: 'Medium', color: 'text-blue-600', bg: 'bg-blue-50' }
      case 3:
        return { label: 'High', color: 'text-orange-600', bg: 'bg-orange-50' }
      case 4:
        return { label: 'Critical', color: 'text-red-600', bg: 'bg-red-50' }
      default:
        return { label: 'Normal', color: 'text-gray-500', bg: 'bg-gray-50' }
    }
  }

  if (loading) {
    return createPortal(
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-100">
        <div className="bg-white rounded-2xl shadow-2xl p-10 flex flex-col items-center">
          <Loader2 className="w-12 h-12 animate-spin text-[#6bbd45]" />
          <p className="mt-4 text-lg font-medium text-gray-700">Loading task details...</p>
        </div>
      </div>,
      document.body
    )
  }

  if (!task) {
    return createPortal(
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-100">
        <div className="bg-white rounded-2xl shadow-2xl p-10 text-center w-full max-w-md">
          <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-4 flex items-center justify-center">
            <FileText className="w-10 h-10 text-gray-400" />
          </div>
          <p className="text-xl font-semibold text-gray-700">Task Not Found</p>
          <p className="text-gray-700 mt-2">This task may have been deleted or is inaccessible.</p>
          <Button
            onClick={onClose}
            className="mt-6 px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-none hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm inline-flex items-center justify-center cursor-pointer"
          >
            Close
          </Button>
        </div>
      </div>,
      document.body
    )
  }

  const effectiveStatus = getEffectiveStatus(task)
  const statusConfig = getStatusConfig(effectiveStatus)
  const priority = getPriorityLabel(task.priority)

  const allSessions = [...(task?.workingHourTask || [])].reverse()
  const dailyTotals = allSessions.reduce((acc, session) => {
    const dateStr = toIST(session.started_at).split(',')[0].trim()
    acc[dateStr] = (acc[dateStr] || 0) + (Number(session.duration_seconds) || 0)
    return acc
  }, {})

  const groupedDisplay = []
  allSessions.forEach((session) => {
    const dateStr = toIST(session.started_at).split(',')[0].trim()
    let group = groupedDisplay.find((g) => g.date === dateStr)
    if (!group) {
      group = { date: dateStr, totalDuration: dailyTotals[dateStr], sessions: [] }
      groupedDisplay.push(group)
    }
    group.sessions.push(session)
  })

  return createPortal(
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[90vh] overflow-hidden flex flex-col relative">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-gray-100 bg-gray-50/50">
          <div className="flex items-center gap-4">
            <div className="p-2 bg-[#6bbd45]/15 rounded-xl text-[#6bbd45]">
              <ClipboardList className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-bold text-gray-800">
                {task.name}{task.wbsType ? ` - ${String(task.wbsType).replace(/_/g, ' ')}` : ''}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Action Bar */}
            <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap gap-3 items-center justify-end bg-white">
              {(userRole === 'admin' ||
                userRole === 'operation_executive' ||
                userRole === 'operation_executive_trainee' ||
                userRole === 'project_manager' ||
                userRole === 'department_manager' ||
                userRole === 'deputy_manager') && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-[#6bbd45]/20 text-black border border-black rounded-lg text-xs font-bold uppercase hover:bg-[#6bbd45]/30 transition-colors"
                  >
                    <Edit className="w-4 h-4" /> Edit Task
                  </button>
                )}
              {/* Request Training — visible to all roles */}
              <button
                onClick={() => setIsRequestingTraining(true)}
                className="flex items-center gap-2 px-6 py-1.5 bg-green-50 text-black border-primary border-2 rounded-lg text-sm font-bold uppercase hover:bg-green-100 transition-colors"
              >
                Request Training
              </button>
            </div>
            <button
              onClick={onClose}
              className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-none hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm inline-flex items-center justify-center cursor-pointer"
            >
              Close
            </button>

          </div>
        </div>



        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <>
            {/* Task Info Card */}
            <div className="bg-zinc-100 rounded-2xl p-4">
             

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 text-sm">
                <InfoItem icon={<Building2 />} label="Project" value={task.project?.name || '—'} />
                <InfoItem
                  icon={<Building2 />}
                  label="WBS Item"
                  value={task.projectBundle?.bundleKey?.replace(/_/g, ' ') || '—'}
                />
                <InfoItem icon={<Hash />} label="Stage" value={task.Stage || '—'} />
                <InfoItem
                  icon={<User />}
                  label="Assigned To"
                  value={task.user ? `${task.user.firstName} ${task.user.lastName}` : 'Unassigned'}
                />
                <InfoItem icon={<Calendar />} label="Due Date" value={formatDate(task.due_date)} />
                <InfoItem
                  icon={<Clock />}
                  label="Assigned Hrs"
                  value={task.allocationLog?.allocatedHours}
                />
                <InfoItem
                  icon={<Clock />}
                  label="Assigned WBS Item Completion %"
                  value={
                    task.LineItemCompletion
                      ? task.LineItemCompletion.replace('RANGE_', '').replace(/_/g, '-') + '%'
                      : '—'
                  }
                />

                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-white shadow-sm shrink-0">
                    <div className='bg-primary/10'>
                      <Target className="w-6 h-6 text-primary"/>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-black">Priority</p>
                    <p className={` mt-1 ${priority.color}`}>{priority.label}</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="p-3 bg-white rounded-xl shadow-sm shrink-0">
                    <div className="w-6 h-6 rounded-full"><ProjectorIcon className='text-primary'/></div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-black">Status</p>
                    <span
                      className={`inline-block mt-1 px-2 py-1 rounded-full font-semibold text-sm ${statusConfig.bg} ${statusConfig.text}`}
                    >
                      {statusConfig.label.replace(/_/g, ' ') || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Description */}
              {task.description && (
                <div className="mt-8 p-6 bg-white/70 backdrop-blur rounded-xl border border-green-100">
                  <h4 className="font-semibold text-black mb-3 flex items-center gap-2 text-md">
                    <FileText className="w-5 h-5 text-green-600" />
                    Description
                  </h4>
                  <div
                    className="text-black leading-relaxed prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: task.description }}
                  />
                </div>
              )}

              {/* Training Batch Context */}
              {task.trainingBatchContext?.trainees?.length > 0 && (
                <div className="mt-8 p-6 bg-white/70 backdrop-blur rounded-xl border border-green-100">
                  <h4 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-green-600" />
                    Training Details: <span className="font-bold text-gray-800">{task.trainingBatchContext.topic}</span>
                  </h4>
                  <div className="space-y-4">
                    {Object.values(
                      task.trainingBatchContext.trainees.reduce((acc, trainee) => {
                        if (!acc[trainee.traineeId]) {
                          acc[trainee.traineeId] = {
                            name: trainee.traineeName,
                            requests: []
                          }
                        }
                        acc[trainee.traineeId].requests.push(trainee)
                        return acc
                      }, {})
                    ).map((student, index) => (
                      <div key={index} className="p-4 bg-white rounded-lg border border-green-200 shadow-sm">
                        <div className="font-bold text-gray-800 flex items-center gap-2 mb-3">
                          <User className="w-4 h-4 text-green-600" /> {student.name}
                        </div>
                        <div className="space-y-3">
                          {student.requests.map((req, idx) => (
                            <div key={idx} className="ml-6 pl-4 border-l-2 border-green-300">
                              <p className="text-sm font-medium text-gray-700">
                                Original Task: <span className="font-semibold">{req.originalTaskName || 'N/A'}</span> 
                              </p>
                              <p className="text-sm text-gray-600 mt-1">
                                <span className="font-medium text-gray-700">Reason:</span> <span className="italic">{req.reasonForRequest ? `"${req.reasonForRequest}"` : 'No reason provided'}</span>
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              {canControlTask && <div className="mt-8 pt-6">
                <div className="flex flex-wrap items-center gap-4">
                  {(effectiveStatus === 'ASSIGNED' || effectiveStatus === 'REWORK') && (
                    <ActionButton
                      icon={<Play />}
                      color="green"
                      onClick={() => handleAction('start')}
                      disabled={processing}
                    >
                      Start Task
                    </ActionButton>
                  )}
                  {effectiveStatus === 'IN_PROGRESS' && (
                    <>
                      <ActionButton
                        icon={<Pause />}
                        color="amber"
                        onClick={() => handleAction('pause')}
                        disabled={processing}
                      >
                        Pause
                      </ActionButton>
                      <ActionButton
                        icon={<Square />}
                        color="red"
                        onClick={() => {
                          setEndComment('')
                          setIsEndModalOpen(true)
                        }}
                        disabled={processing}
                      >
                        End Task
                      </ActionButton>
                    </>
                  )}
                  {effectiveStatus === 'BREAK' && (
                    <ActionButton
                      icon={<Play />}
                      color="green"
                      onClick={() => handleAction('resume')}
                      disabled={processing}
                    >
                      Resume Task
                    </ActionButton>
                  )}
                  {processing && (
                    <div className="flex items-center gap-2 text-gray-700">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Processing...</span>
                    </div>
                  )}
                </div>
              </div>}
            </div>

            {/* Work Summary */}
            {task.workingHourTask &&
              task.workingHourTask.length > 0 &&
              [
                'admin',
                'deputy_manager',
                'human_resource',
                'operation_executive',
                'operation_executive_trainee',
                'staff',
                'project_manager',
                'department_manager'
              ].includes(userRole) && (
                <div className="bg-green-50 rounded-2xl p-6 border border-green-200">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl  text-indigo-900 flex items-center gap-3">
                      <Timer className="w-6 h-6" />
                      Work Summary
                    </h3>
                    <button
                      onClick={() => setShowWorkSummary(!showWorkSummary)}
                      className="text-indigo-600 hover:text-indigo-800"
                    >
                      {showWorkSummary ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                    </button>
                  </div>
                  {showWorkSummary && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <SummaryCard
                        icon={<Clock4 />}
                        label="Total Time"
                        value={formatSecondsToHHMM(totalDurationSeconds)}
                      />
                      <SummaryCardSession
                        icon={<Users />}
                        label="Sessions"
                        value={task.workingHourTask.length}
                      />
                      <SummaryCardStatus
                        icon={<Timer />}
                        label="Current Status"
                        value={statusConfig.label}
                        color={statusConfig.text}
                      />
                    </div>
                  )}
                  {showWorkSummary &&
                    ['admin', 'human_resource', 'operation_executive', 'operation_executive_trainee'].includes(userRole) && (
                      <div className="mt-6 bg-white/50 rounded-xl border border-indigo-100 overflow-hidden">
                        <table className="w-full text-left text-sm">
                          <thead>
                            <tr className="bg-indigo-50/50 text-indigo-700  border-b border-indigo-100">
                              <th className="px-4 py-3">Activity</th>
                              <th className="px-4 py-3">Start Time</th>
                              <th className="px-4 py-3">End Time</th>
                              <th className="px-4 py-3 text-right">Duration</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-indigo-100">
                            {groupedDisplay.map((group, groupIdx) => {
                              const isExpanded = expandedWorkingDates[group.date]
                              return (
                                <React.Fragment key={groupIdx}>
                                  <tr 
                                    className="bg-indigo-50/30 cursor-pointer hover:bg-indigo-50 transition-colors"
                                    onClick={() => toggleWorkingDate(group.date)}
                                  >
                                    <td colSpan="4" className="px-4 py-3 font-bold text-indigo-900 border-y border-indigo-100">
                                      <div className="flex justify-between items-center w-full">
                                        <div className="flex items-center gap-2">
                                          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                          <span>{group.date} ({group.sessions.length})</span>
                                        </div>
                                        <span>
                                          Total: {group.totalDuration ? formatSecondsToHHMM(group.totalDuration) : '—'}
                                        </span>
                                      </div>
                                    </td>
                                  </tr>
                                  {isExpanded && group.sessions.map((session, idx) => (
                                    <tr
                                      key={session.id || `${groupIdx}-${idx}`}
                                      className="hover:bg-indigo-50/30 transition-colors"
                                    >
                                      <td className="px-4 py-3 font-semibold text-indigo-900 capitalize">
                                        {session.type?.toLowerCase() || 'Work'}
                                      </td>
                                      <td className="px-4 py-3 text-gray-700">
                                        <div className="font-medium">
                                          {toIST(session.started_at).split(',')[1]}
                                        </div>
                                        <div className="text-xs text-gray-500 uppercase">
                                          {toIST(session.started_at).split(',')[0]}
                                        </div>
                                      </td>
                                      <td className="px-4 py-3 text-gray-700">
                                        {session.ended_at ? (
                                          <>
                                            <div className="font-medium">
                                              {toIST(session.ended_at).split(',')[1]}
                                            </div>
                                            <div className="text-xs text-gray-500 uppercase">
                                              {toIST(session.ended_at).split(',')[0]}
                                            </div>
                                          </>
                                        ) : (
                                          <span className="text-emerald-600 animate-pulse flex items-center gap-1">
                                            <Play className="w-3 h-3 fill-current" /> Running...
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-4 py-3 text-right font-mono text-indigo-700">
                                        {session.duration_seconds
                                          ? formatSecondsToHHMM(session.duration_seconds)
                                          : '—'}
                                      </td>
                                    </tr>
                                  ))}
                                </React.Fragment>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                </div>
              )}

            {/* Comments Section */}
            <div ref={commentsRef} className="bg-white rounded-2xl p-6 border border-gray-200 mt-6">
              <Comment
                comments={task.taskcomment}
                onAddComment={handleAddComment}
                staffData={staffData}
                onAcknowledge={handleAcknowledgeComment}
              />
            </div>
          </>
        </div>
      </div>
      {isEditing && (
        <EditTask
          id={task.id}
          onClose={() => setIsEditing(false)}
          refresh={() => {
            fetchTask()
            if (refresh) refresh()
          }}
        />
      )}
      {isRequestingTraining && (
        <RequestTrainingModal taskId={task.id} onClose={() => setIsRequestingTraining(false)} />
      )}

      {/* End Task Comment Modal */}
      {isEndModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 space-y-6">
            <div className="flex items-center gap-3 text-red-600">
              <Square className="w-6 h-6 fill-current" />
              <h3 className="text-xl ">End Task session</h3>
            </div>
            <p className="text-gray-600">
              Please provide a brief summary or feedback about the work done before ending the
              session.
            </p>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  WBS Item Completion (%) *
                </label>
                <select
                  value={completionPercentage}
                  onChange={(e) => setCompletionPercentage(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-red-500 focus:ring-2 focus:ring-red-200 transition-all outline-none text-gray-700 bg-white"
                >
                  <option value="" disabled>
                    Select completion range
                  </option>
                  {[
                    '0-10',
                    '11-20',
                    '21-30',
                    '31-40',
                    '41-50',
                    '51-60',
                    '61-70',
                    '71-80',
                    '81-90',
                    '91-100'
                  ].map((range) => (
                    <option key={range} value={range}>
                      {range}%
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Completion Summary *</label>
                <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg text-xs text-blue-800 mb-2">
                  <strong>Please answer:</strong>
                  <ul className="list-disc ml-4 mt-1 space-y-1">
                    <li>What you achieved?</li>
                    <li>What are the things you completed?</li>
                    <li>What are the issues you faced during completion?</li>
                    <li>What are pending things left?</li>
                  </ul>
                </div>
                <textarea
                  value={endComment}
                  onChange={(e) => setEndComment(e.target.value)}
                  className="w-full h-40 px-4 py-3 rounded-xl border border-gray-200 focus:border-red-500 focus:ring-2 focus:ring-red-200 transition-all outline-none resize-none text-gray-700"
                  placeholder="Type your answers here..."
                />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                onClick={() => {
                  setIsEndModalOpen(false)
                  setEndComment('')
                  setCompletionPercentage('')
                }}
                variant="outline"
                className="flex-1 py-3 text-red-600 font-semibold border-red-200"
              >
                Cancel
              </Button>
              <Button
                onClick={handleEndTask}
                disabled={
                  processing ||
                  endComment.replace(/[.,]/g, '').trim().length < 10 ||
                  !completionPercentage
                }
                className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-semibold flex items-center justify-center gap-2"
              >
                {processing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Square className="w-4 h-4" />
                )}
                Submit & End
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  )
}

// Helper Components
const InfoItem = ({ icon, label, value }) => (
  <div className="flex items-start gap-4">
    <div className="p-3 bg-white rounded-xl shadow-sm shrink-0">
      {icon && <div className="w-6 h-6 text-green-600">{icon}</div>}
    </div>
    <div>
      <p className="text-md font-semibold text-black">{label}</p>
      <p className="font-normal text-gray-700 mt-1">{value}</p>
    </div>
  </div>
)

const ActionButton = ({ children, icon, color, onClick, disabled }) => {
  const colors = {
    emerald: 'bg-emerald-600 hover:bg-emerald-700',
    amber: 'bg-amber-600 hover:bg-amber-700',
    red: 'bg-red-600 hover:bg-red-700',
    green: 'bg-green-600 hover:bg-green-700'
  }
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-2 px-6 py-3 ${colors[color]} text-white font-semibold rounded-md shadow-md hover:shadow-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed`}
    >
      {icon}
      {children}
    </button>
  )
}

const SummaryCard = ({ icon, label, value, color = 'text-indigo-700' }) => (
  <div className="bg-white p-4 rounded-xl border border-gray-300 shadow-sm flex items-center justify-between min-h-[80px] w-full">
    <div className="flex items-center gap-3">
      <div className="p-2.5 bg-green-50 rounded-xl border border-green-200 shadow-sm text-green-600 shrink-0">
        {React.cloneElement(icon, { className: 'w-5 h-5', strokeWidth: 2.5 })}
      </div>
      <span className="text-[15px] font-black text-gray-700 uppercase tracking-widest">
        {label}
      </span>
    </div>
    <span className={`text-lg font-black tracking-tight shrink-0 ${color}`}>{value} hrs</span>
  </div>
)
const SummaryCardSession = ({ icon, label, value, color = 'text-indigo-700' }) => (
  <div className="bg-white p-4 rounded-xl border border-gray-300 shadow-sm flex items-center justify-between min-h-[80px] w-full">
    <div className="flex items-center gap-3">
      <div className="p-2.5 bg-blue-50 rounded-xl border border-blue-200 shadow-sm text-blue-600 shrink-0">
        {React.cloneElement(icon, { className: 'w-5 h-5', strokeWidth: 2.5 })}
      </div>
      <span className="text-[15px] font-black text-gray-700 uppercase tracking-widest">
        {label}
      </span>
    </div>
    <span className={`text-lg font-black tracking-tight shrink-0 ${color}`}>{value}</span>
  </div>
)
const SummaryCardStatus = ({ icon, label, value, color = 'text-indigo-700' }) => (
  <div className="bg-white p-4 rounded-xl border border-gray-300 shadow-sm flex items-center justify-between min-h-[80px] w-full">
    <div className="flex items-center gap-3">
      <div className="p-2.5 bg-yellow-50 rounded-xl border border-yellow-200 shadow-sm text-yellow-600 shrink-0">
        {React.cloneElement(icon, { className: 'w-5 h-5', strokeWidth: 2.5 })}
      </div>
      <span className="text-[15px] font-black text-gray-700 uppercase tracking-widest">
        {label}
      </span>
    </div>
    <span className={`text-lg font-black tracking-tight shrink-0 ${color}`}>{value}</span>
  </div>
)

export default FetchTaskByID
