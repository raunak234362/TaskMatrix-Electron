import { useEffect, useRef, useState } from 'react'
import { GripHorizontal, Minimize2, Maximize2, Pause, Play, Square, X } from 'lucide-react'
import platform from '../../platform'

const formatHHMMSS = (totalSec) => {
  const safe = Math.max(0, Math.floor(totalSec || 0))
  const h = Math.floor(safe / 3600)
  const m = Math.floor((safe % 3600) / 60)
  const s = safe % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const parseAllocToSeconds = (str) => {
  if (!str) return 0
  const parts = String(str).split(/[:\s]+/)
  const h = parseFloat(parts[0]) || 0
  const m = parseFloat(parts[1]) || 0
  return h * 3600 + m * 60
}

const computeBaseState = (data) => {
  const status = String(data?.status || '').toUpperCase()
  const paused = ['BREAK', 'PAUSED', 'PAUSE'].includes(status)
  let baseSeconds = (data?.workingHourTask || []).reduce(
    (acc, wh) => acc + (Number(wh.duration_seconds) || 0),
    0
  )

  const openSession = (data?.workingHourTask || []).find(
    (wh) => !wh.ended_at || String(wh.ended_at).toLowerCase() === 'null'
  )

  let sessionStart = null
  if (openSession?.started_at) {
    sessionStart = new Date(openSession.started_at).getTime()
    baseSeconds -= Number(openSession.duration_seconds) || 0
  } else if (!paused) {
    sessionStart = Date.now()
  }

  return {
    isPaused: paused,
    baseSeconds: Math.max(0, baseSeconds),
    sessionStart,
    allocSeconds: parseAllocToSeconds(data?.allocationLog?.allocatedHours)
  }
}

const WebFloatingTimer = () => {
  const [taskData, setTaskData] = useState(null)
  const [timerState, setTimerState] = useState({
    isPaused: false,
    baseSeconds: 0,
    sessionStart: null,
    allocSeconds: 0
  })
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 })

  useEffect(() => {
    if (platform.isElectron) return undefined

    return platform.window.onTimerCommand(({ type, taskData: nextTask }) => {
      if (type === 'start' || type === 'update') {
        if (!nextTask) return
        setTaskData(nextTask)
        setDismissed(false)
        const next = computeBaseState(nextTask)
        setTimerState(next)
        setElapsedSeconds(
          next.isPaused || !next.sessionStart
            ? next.baseSeconds
            : next.baseSeconds + Math.max(0, Math.floor((Date.now() - next.sessionStart) / 1000))
        )
      } else if (type === 'pause') {
        setTimerState((prev) => {
          const currentElapsed =
            prev.isPaused || !prev.sessionStart
              ? prev.baseSeconds
              : prev.baseSeconds + Math.max(0, Math.floor((Date.now() - prev.sessionStart) / 1000))
          setElapsedSeconds(currentElapsed)
          return { ...prev, isPaused: true, baseSeconds: currentElapsed, sessionStart: null }
        })
      } else if (type === 'resume') {
        setTimerState((prev) => ({
          ...prev,
          isPaused: false,
          sessionStart: Date.now()
        }))
      } else if (type === 'stop') {
        setTaskData(null)
        setDismissed(false)
        setOffset({ x: 0, y: 0 })
      }
    })
  }, [])

  useEffect(() => {
    if (!taskData || timerState.isPaused || !timerState.sessionStart) return undefined

    const syncTick = () => {
      const current =
        timerState.baseSeconds +
        Math.max(0, Math.floor((Date.now() - timerState.sessionStart) / 1000))
      setElapsedSeconds(current)
    }
    syncTick()
    const id = setInterval(syncTick, 1000)
    return () => clearInterval(id)
  }, [taskData, timerState.isPaused, timerState.baseSeconds, timerState.sessionStart])

  useEffect(() => {
    const onPointerMove = (e) => {
      if (!dragRef.current.active) return
      const dx = e.clientX - dragRef.current.startX
      const dy = e.clientY - dragRef.current.startY
      setOffset({
        x: dragRef.current.origX + dx,
        y: dragRef.current.origY + dy
      })
    }
    const onPointerUp = () => {
      dragRef.current.active = false
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }
  }, [])

  if (platform.isElectron || !taskData || dismissed) return null

  const { isPaused, allocSeconds } = timerState
  const isOverdue = allocSeconds > 0 && elapsedSeconds >= allocSeconds + 1
  const isNearLimit = !isOverdue && allocSeconds > 0 && elapsedSeconds >= allocSeconds - 20 * 60

  const handleTogglePause = () => {
    const nextAction = isPaused ? 'resume' : 'pause'
    platform.window.emitWidgetAction({
      action: nextAction,
      taskId: taskData.id,
      taskType: taskData.taskType || 'TASK'
    })
  }

  const handleStop = () => {
    platform.window.emitWidgetAction({
      action: 'stop',
      taskId: taskData.id,
      taskType: taskData.taskType || 'TASK'
    })
  }

  const startDrag = (e) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y
    }
  }

  return (
    <aside
      aria-label="Active task timer"
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        bottom: 'max(1rem, env(safe-area-inset-bottom))',
        right: 'max(1rem, env(safe-area-inset-right))'
      }}
      className="fixed z-[9998] w-64 bg-white border border-gray-300 border-l-4 border-l-[#6bbd45] shadow-2xl select-none"
    >
      <div
        onPointerDown={startDrag}
        className="flex items-center justify-between gap-2 px-3 py-1.5 bg-gray-50 border-b border-gray-200 cursor-grab active:cursor-grabbing touch-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <span className="text-[11px] font-bold text-gray-900 truncate">
            {taskData.name || 'Active Task'}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand timer' : 'Minimize timer'}
            className="p-1 text-gray-500 hover:text-black"
          >
            {collapsed ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setDismissed(true)}
            aria-label="Hide floating timer"
            className="p-1 text-gray-500 hover:text-red-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-xl font-extrabold font-mono tabular-nums ${
                isOverdue ? 'text-red-600' : isNearLimit ? 'text-amber-600' : 'text-[#6bbd45]'
              }`}
            >
              {formatHHMMSS(elapsedSeconds)}
            </span>
            <span
              className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                isPaused
                  ? 'bg-amber-100 text-amber-800'
                  : isOverdue
                    ? 'bg-red-100 text-red-700'
                    : 'bg-green-100 text-green-800'
              }`}
            >
              {isPaused ? 'Paused' : isOverdue ? 'Overdue' : 'Running'}
            </span>
          </div>

          {taskData.project?.name && (
            <p className="text-[10px] font-semibold text-gray-600 truncate">
              {taskData.project.name}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleTogglePause}
              className={`flex-1 min-h-[38px] px-2.5 py-1.5 text-xs font-bold uppercase flex items-center justify-center gap-1.5 ${
                isPaused
                  ? 'bg-green-100 text-green-800 hover:bg-green-200'
                  : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
              }`}
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={handleStop}
              className="flex-1 min-h-[38px] px-2.5 py-1.5 text-xs font-bold uppercase bg-gray-100 text-gray-800 hover:bg-gray-200 flex items-center justify-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5" />
              Stop
            </button>
          </div>
        </div>
      )}
    </aside>
  )
}

export default WebFloatingTimer
