import React, { useMemo } from 'react'
import {
    Clock,
    Calendar,
    Bell,
    MessageCircleWarning
} from 'lucide-react'
import UserStatsWidget from './components/UserStatsWidget'
import LiveTaskTimer from './components/LiveTaskTimer'

const StaffDashboardView = ({
    userStats,
    loading,
    tasks,
    selfTasks = [],
    projectNotes,
    unreadComments,
    handlers
}) => {
    const {
        setDetailTaskId,
        setDetailSelfTaskId,
        setShowDeadlinesPopup,
        setShowNotesPopup
    } = handlers

    const getTaskPriorityValue = (task) => {
        const priorityValue = Number(task?.priority)
        if (Number.isFinite(priorityValue)) return priorityValue

        const normalizedPriority = `${task?.priority ?? ''}`.toUpperCase()
        if (normalizedPriority.includes('CRITICAL')) return 4
        if (normalizedPriority.includes('HIGH')) return 3
        if (normalizedPriority.includes('MEDIUM')) return 2
        if (normalizedPriority.includes('LOW')) return 1

        return 0
    }

    const normalizeTaskStatus = (status) =>
        String(status || '').trim().toUpperCase().replace(/[\s-]+/g, '_')

    const displayTask = useMemo(() => {
        const normalizedTasks = [
            ...(Array.isArray(tasks) ? tasks : []),
            ...(Array.isArray(selfTasks) ? selfTasks : [])
        ]
        const actionableStatuses = new Set(['IN_PROGRESS', 'BREAK', 'ASSIGNED', 'REWORK'])
        const actionableTasks = normalizedTasks.filter((task) =>
            actionableStatuses.has(normalizeTaskStatus(task?.status))
        )

        if (actionableTasks.length === 0) return null

        const statusWeight = (status) => {
            const s = normalizeTaskStatus(status)
            if (s === 'IN_PROGRESS') return 4
            if (s === 'BREAK') return 3
            if (s === 'ASSIGNED') return 2
            if (s === 'REWORK') return 2
            return 0
        }

        const priorities = actionableTasks.map(getTaskPriorityValue)
        const maxPriority = priorities.length ? Math.max(...priorities) : 0

        if (maxPriority >= 3) {
            const candidates = actionableTasks.filter(
                (task) => getTaskPriorityValue(task) === maxPriority
            )

            if (candidates.length > 0) {
                candidates.sort((a, b) => {
                    const wa = statusWeight(a.status)
                    const wb = statusWeight(b.status)
                    if (wa !== wb) return wb - wa

                    // Tie-break: earliest start date (or create date)
                    const da = new Date(a.start_date || a.startDate || a.date || 0).getTime() || 0
                    const db = new Date(b.start_date || b.startDate || b.date || 0).getTime() || 0
                    return da - db
                })

                return candidates[0]
            }
        }

        const inProgress = actionableTasks.find((task) =>
            ['IN_PROGRESS', 'BREAK'].includes(normalizeTaskStatus(task?.status))
        )
        if (inProgress) return inProgress

        const assigned = actionableTasks.find((task) =>
            ['ASSIGNED', 'REWORK'].includes(normalizeTaskStatus(task?.status))
        )
        return assigned || null
    }, [tasks, selfTasks])

    return (
        <div className="flex flex-col gap-8 lg:gap-10 transition-all duration-300 ease-in-out">
            {/* Row 1: Priority Header Row */}
            <div className="relative">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 relative z-10">
                    {/* 1. Priority Focus */}
                    <div
                        className="bg-green-50/60 p-4 rounded-lg border border-black shadow-sm flex flex-col justify-between hover:shadow-md transition-all cursor-pointer hover:-translate-y-1 group"
                        onClick={() => {
                            if (!displayTask) return
                            if (displayTask.taskType === 'SELF_TASK') setDetailSelfTaskId(displayTask.id ?? displayTask._id)
                            else setDetailTaskId(displayTask.id)
                        }}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-green-100 rounded-xl border border-primary/20 shadow-sm transition-transform group-hover:scale-110">
                                    <Clock className="w-5 h-5 text-primary" strokeWidth={2.5} />
                                </div>

                                <span className="text-sm font-semibold text-black uppercase tracking-normal">Priority Focus</span>
                            </div>

                            {displayTask && (
                                <div className="flex items-center gap-2">
                                    <LiveTaskTimer task={displayTask} />
                                    <span className="w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_8px_rgba(22,163,74,0.5)]"></span>
                                </div>
                            )}
                        </div>
                        <div className="flex-1 mt-auto">
                            <h3 className="text-sm font-semibold text-primary line-clamp-1 group-hover:text-primary transition-colors">
                                {displayTask
                                    ? displayTask.project?.name || (displayTask.taskType === 'SELF_TASK' ? 'Self Task' : 'Active Task')
                                    : 'No Active Task'}
                            </h3>
                            <p className="text-xs font-semibold  tracking-normal mt-1">
                                {displayTask?.name || 'Ready to start'}
                            </p>
                        </div>
                    </div>

                    {/* 2. Deadlines Trigger */}
                    <div
                        className="bg-green-50/60 p-4 rounded-lg border border-black shadow-sm flex flex-col justify-center hover:shadow-md transition-all cursor-pointer hover:-translate-y-1 group min-h-[100px]"
                        onClick={() => setShowDeadlinesPopup(true)}
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-blue-100/60 rounded-xl border border-blue-200 shadow-sm group-hover:scale-110 transition-transform">
                                    <Calendar className="w-5 h-5 text-blue-600" strokeWidth={2.5} />
                                </div>
                                <span className="text-sm font-semibold text-black uppercase tracking-normal">Upcoming Assigned Task Deadlines</span>
                            </div>
                            <span className="text-3xl font-black text-blue-600 tracking-tighter">
                                {[...(Array.isArray(tasks) ? tasks : []), ...(Array.isArray(selfTasks) ? selfTasks : [])].filter(t => t.status === 'ASSIGNED' || t.status === 'REWORK').length}
                            </span>
                        </div>
                    </div>

                    {/* 3. Notes Trigger */}
                    <div
                        className="bg-green-50/60 p-4 rounded-lg border border-black shadow-sm flex flex-col justify-center hover:shadow-md transition-all cursor-pointer hover:-translate-y-1 group min-h-[100px]"
                        onClick={() => setShowNotesPopup(true)}
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-amber-100/60 rounded-xl border border-amber-200 shadow-sm group-hover:scale-110 transition-transform">
                                    <Bell className="w-5 h-5 text-amber-600" strokeWidth={2.5} />
                                </div>
                                <span className="text-sm font-semibold text-black uppercase tracking-normal">Notes & Updates</span>
                            </div>
                            <span className="text-3xl font-black text-amber-600 tracking-tighter">
                                {projectNotes?.length || 0}
                            </span>
                        </div>
                    </div>

                    {/* 4. Unread Comments Trigger */}
                    <div
                        className="bg-green-50/60 p-4 rounded-lg border border-black shadow-sm flex flex-col justify-center hover:shadow-md transition-all cursor-pointer hover:-translate-y-1 group min-h-[100px]"
                        onClick={() => handlers.setShowUnreadCommentsPopup?.(true)}
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-red-100/60 rounded-xl border border-red-200 shadow-sm group-hover:scale-110 transition-transform">
                                    <MessageCircleWarning className="w-5 h-5 text-red-600" strokeWidth={2.5} />
                                </div>
                                <span className="text-sm font-semibold text-black uppercase tracking-normal">Unread Comments</span>
                            </div>
                            <span className="text-3xl font-black text-red-600 tracking-tighter">
                                {unreadComments?.length || 0}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Row 2: Stats */}
            <UserStatsWidget stats={userStats} loading={loading} />
        </div>
    )
}

export default StaffDashboardView
