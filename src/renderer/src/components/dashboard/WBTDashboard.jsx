import { useState, Suspense, lazy, useMemo, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { setModalOpen } from '../../store/userSlice'
import { setMilestonesForProject } from '../../store/milestoneSlice'
import Service from '../../api/Service'
import { format } from 'date-fns'
import { Calendar } from 'lucide-react'
import Modal from '../ui/Modal'

// Hooks and Views
import { useDashboardData } from './hooks/useDashboardData'
import AdminDashboardView from './AdminDashboardView'
import StaffDashboardView from './StaffDashboardView'
import UpcomingSubmittals from './components/UpcomingSubmittals'
import UpcomingDeadlinesWidget from './components/UpcomingDeadlinesWidget'
import PersonalNotesWidget from './components/PersonalNotesWidget'
import UnreadCommentsWidget from './components/UnreadCommentsWidget'
import GetSelfTaskByID from '../task/Self_assignedtasks/GetSelfTaskByID'

// Lazy load components
const FetchTaskByID = lazy(() => import('../task/FetchTaskByID'))
const ProjectListModal = lazy(() => import('./components/ProjectListModal'))
const PendingActionList = lazy(() => import('./components/PendingActionList'))
const GetProjectById = lazy(() => import('../project/projects/GetProjectById'))

// Detail Components for Modals
const GetRFIByID = lazy(() => import('../rfi/GetRFIByID'))
const GetSubmittalByID = lazy(() => import('../submittals/GetSubmittalByID'))
const GetCOByID = lazy(() => import('../co/GetCOByID'))
const GetRFQByID = lazy(() => import('../rfq/GetRFQByID'))
const GetMilestoneByID = lazy(() => import('../project/mileStone/GetMilestoneByID'))
const GetInvoiceById = lazy(() => import('../invoices/GetInvoiceById'))

const DashboardSkeleton = () => (
  <div className="animate-pulse space-y-8 p-6 bg-white min-h-screen">
    <div className="flex justify-between items-center">
      <div className="h-10 w-1/3 bg-gray-100 rounded-lg"></div>
      <div className="h-10 w-24 bg-gray-100 rounded-lg"></div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-32 bg-gray-100 rounded-2xl"></div>
      ))}
    </div>
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
      <div className="xl:col-span-2 space-y-8">
        <div className="h-64 bg-gray-100 rounded-2xl"></div>
        <div className="h-96 bg-gray-100 rounded-2xl"></div>
      </div>
      <div className="h-full bg-gray-100 rounded-2xl"></div>
    </div>
  </div>
)

const WBTDashboard = () => {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const rawRole = sessionStorage.getItem('userRole') || ''
  const normalizedRole = rawRole.toLowerCase().trim().replace(/[\s-]+/g, '_')

  useEffect(() => {
    if (normalizedRole === 'human_resource') {
      navigate('/dashboard/manage-team', { replace: true })
    }
  }, [normalizedRole, navigate])

  if (normalizedRole === 'human_resource') {
    return null
  }

  // Use Custom Hook for Data
  const {
    loading,
    tasks,
    selfTasks,
    projectNotes,
    userRole,
    isAdminRole,
    userStats,
    adminData,
    memberStats,
    unreadComments,
    unapprovedListsCount,
    fetchData
  } = useDashboardData()

  // Modal States
  const [projectModal, setProjectModal] = useState({ isOpen: false, status: '', data: [] })
  const [actionModal, setActionModal] = useState({ isOpen: false, type: '', data: [] })
  const [selectedProject, setSelectedProject] = useState(null)

  // Detail Modal States
  const [detailModal, setDetailModal] = useState({
    isOpen: false,
    type: null, // 'RFI', 'SUBMITTAL', 'CO', 'RFQ'
    id: null,
    projectId: null
  })

  const [detailTaskId, setDetailTaskId] = useState(null)
  const [detailSelfTaskId, setDetailSelfTaskId] = useState(null)
  const [selectedMilestone, setSelectedMilestone] = useState(null) // New state for wrapper

  useEffect(() => {
    const openTaskFromWidget = (event) => {
      if (event.detail?.taskId) {
        if (event.detail?.taskType === 'SELF_TASK') setDetailSelfTaskId(event.detail.taskId)
        else setDetailTaskId(event.detail.taskId)
      }
    }
    window.addEventListener('taskmatrix:open-task', openTaskFromWidget)
    return () => window.removeEventListener('taskmatrix:open-task', openTaskFromWidget)
  }, [])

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

  const isHighPriorityTask = (task) => getTaskPriorityValue(task) >= 3

  const isFallbackTask = (task) => {
    const normalizedStatus = task?.status?.toUpperCase()
    return ['IN_PROGRESS', 'BREAK', 'ASSIGNED', 'REWORK'].includes(normalizedStatus)
  }

  // Popup States for Widgets
  const [showSubmittalsPopup, setShowSubmittalsPopup] = useState(false)
  const [showDeadlinesPopup, setShowDeadlinesPopup] = useState(false)
  const [showNotesPopup, setShowNotesPopup] = useState(false)
  const [showUnreadCommentsPopup, setShowUnreadCommentsPopup] = useState(false)

  // Sync Modal State with Redux
  useEffect(() => {
    const isAnyModalOpen =
      projectModal.isOpen ||
      actionModal.isOpen ||
      detailModal.isOpen ||
      detailTaskId !== null ||
      detailSelfTaskId !== null ||
      selectedProject !== null ||
      showSubmittalsPopup ||
      showDeadlinesPopup ||
      showNotesPopup ||
      showUnreadCommentsPopup
    dispatch(setModalOpen(isAnyModalOpen))
  }, [
    projectModal.isOpen,
    actionModal.isOpen,
    detailModal.isOpen,
    detailTaskId,
    detailSelfTaskId,
    selectedProject,
    showSubmittalsPopup,
    showDeadlinesPopup,
    showNotesPopup,
    showUnreadCommentsPopup,
    dispatch
  ])

  // Prefetch milestone tasks for upcoming milestones in the background so completion progress is instant
  const milestonesByProject = useSelector(
    (state) => state.milestoneInfo?.milestonesByProject || {}
  )
  const upcomingMilestones = adminData?.upcomingMilestones || []
  const prefetchingProjectsRef = useRef(new Set())

  useEffect(() => {
    if (!upcomingMilestones.length) return
    const ids = new Set()
    upcomingMilestones.forEach((m) => {
      const pid =
        m.project_id ||
        m.projectId ||
        m.project?.id ||
        m.project?._id
      if (
        pid &&
        !milestonesByProject[String(pid)] &&
        !prefetchingProjectsRef.current.has(String(pid))
      ) {
        ids.add(String(pid))
      }
    })

    ids.forEach(async (pid) => {
      prefetchingProjectsRef.current.add(pid)
      try {
        const response = await Service.GetProjectMilestoneById(pid)
        const milestoneList = Array.isArray(response?.data)
          ? response.data
          : Array.isArray(response)
          ? response
          : response?.data || []
        if (milestoneList && milestoneList.length > 0) {
          dispatch(
            setMilestonesForProject({
              projectId: pid,
              milestones: milestoneList,
            })
          )
        }
      } catch (err) {
        console.error(`Error prefetching milestones for project ${pid}:`, err)
      } finally {
        prefetchingProjectsRef.current.delete(pid)
      }
    })
  }, [upcomingMilestones, milestonesByProject, dispatch])

  const currentTask = useMemo(() => {
    const normalizedTasks = [
      ...(Array.isArray(tasks) ? tasks : []),
      ...(Array.isArray(selfTasks) ? selfTasks : [])
    ]

    const activeTask = normalizedTasks.find((task) => {
      const normalizedStatus = String(task?.status || '').toUpperCase()
      return normalizedStatus === 'IN_PROGRESS' || normalizedStatus === 'BREAK' || normalizedStatus === 'ON_HOLD'
    })

    if (activeTask) {
      return activeTask
    }

    const highPriorityTask = normalizedTasks.find((task) => {
      const normalizedStatus = String(task?.status || '').toUpperCase()
      return isHighPriorityTask(task) && normalizedStatus !== 'COMPLETED' && normalizedStatus !== 'IN_REVIEW'
    })

    if (highPriorityTask) {
      return highPriorityTask
    }

    return normalizedTasks.find((task) => isFallbackTask(task)) || null
  }, [tasks, selfTasks])

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good Morning'
    if (hour < 16) return 'Good Afternoon'
    return 'Good Evening'
  }

  const handleProjectStatClick = (status) => {
    const filteredProjects = adminData.projects.filter(p => {
      if (status === 'ACTIVE') return !p.status || p.status.toUpperCase() === 'ACTIVE' || p.status.toUpperCase() === 'IN_PROGRESS'
      if (status === 'COMPLETED') return p.status?.toUpperCase() === 'COMPLETED' || p.status?.toUpperCase() === 'COMPLETE'
      if (status === 'ON_HOLD') return p.status?.toUpperCase() === 'ON_HOLD' || p.status?.toUpperCase() === 'ON-HOLD'
      return p.status?.toUpperCase() === status
    })
    setProjectModal({ isOpen: true, status, data: filteredProjects })
  }

  const getActionModalData = (type) => {
    switch (type) {
      case 'PENDING_RFQ':
        return {
          wbt: adminData.pendingRFQ || [],
          clientSide: adminData.clientSidePendingRFQ || []
        }
      case 'PENDING_RFI':
        return {
          wbt: adminData.pendingRFI || [],
          clientSide: adminData.clientSidePendingRFI || []
        }
      case 'PENDING_SUBMITTALS':
        return {
          wbt: adminData.pendingSubmittals || [],
          clientSide: adminData.clientSidePendingSubmittals || []
        }
      case 'CHANGE_ORDERS':
        return {
          wbt: adminData.pendingCO || [],
          clientSide: adminData.clientSidePendingCO || []
        }
      case 'UNAPPROVED_CHANGE_ORDERS':
        return {
          wbt: adminData.unapprovedCO || [],
          clientSide: []
        }
      case 'PENDING_APPROVALS': {
        const d = adminData.unapprovedListsData || {};
        return {
          RFI: Array.isArray(d.unapprovedRFIsList) ? d.unapprovedRFIsList.map(r => ({ ...r, __approvalType: 'RFI' })) : [],
          Submittals: Array.isArray(d.unapprovedSubmittalsList) ? d.unapprovedSubmittalsList.map(s => ({ ...s, __approvalType: 'SUBMITTAL' })) : [],
          ChangeOrder: Array.isArray(d.unapprovedChangeOrdersList) ? d.unapprovedChangeOrdersList.map(c => ({ ...c, __approvalType: 'CO' })) : []
        };
      }
      default:
        return { wbt: [], clientSide: [] }
    }
  }

  const currentActionData = useMemo(() => {
    if (!actionModal.isOpen || !actionModal.type) return { wbt: [], clientSide: [] }
    return getActionModalData(actionModal.type)
  }, [actionModal.isOpen, actionModal.type, adminData])

  const handleActionClick = (type) => {
    const data = getActionModalData(type)
    setActionModal({ isOpen: true, type, data })
  }

  const handleItemSelect = (item) => {
    // 1. If Action Modal is open, determining type is explicit
    if (actionModal.isOpen) {
      let type = null
      switch (actionModal.type) {
        case 'PENDING_RFQ': type = 'RFQ'; break;
        case 'PENDING_RFI': type = 'RFI'; break;
        case 'PENDING_SUBMITTALS': type = 'SUBMITTAL'; break;
        case 'CHANGE_ORDERS': type = 'CO'; break;
        case 'UNAPPROVED_CHANGE_ORDERS': type = 'CO'; break;
        case 'PENDING_APPROVALS': type = item.__approvalType || 'RFI'; break;
      }

      if (type && (item.id || item._id)) {
        // Keep actionModal open so closing a particular item returns to the pending list
        const projectId = item.projectId || item.project?.id || item.project?._id || (typeof item.project === 'string' ? item.project : null);

        setDetailModal({
          isOpen: true,
          type,
          id: item.id || item._id,
          projectId
        })
        return
      }
    }

    // 2. If it's a project object (has projectNumber) - fallback for ProjectListModal
    if (item.projectNumber || item.fabricator) {
      setSelectedProject(item)
      return
    }

    // 3. Last resort heuristic
    let type = null
    if (item.rfiresponse !== undefined) type = 'RFI'

    if (type && (item.id || item._id)) {
      setDetailModal({
        isOpen: true,
        type,
        id: item.id || item._id,
        projectId: item.projectId || item.project?.id || item.project?._id
      })
    }
  }

  return (
    <div className="flex flex-col gap-8 p-1 laptop-fit">
      <Suspense fallback={<DashboardSkeleton />}>
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 px-1">
          <div>
            <h2 className="text-3xl font-semibold text-gray-900 tracking-tight">
              {getGreeting()}, {sessionStorage.getItem('firstName')?.split(' ')[0]}
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold text-black bg-green-50 px-4 py-2 rounded-xl border border-primary/10 shadow-sm">
            <Calendar className="w-4 h-4 text-black" />
            <span className="uppercase tracking-widest">{format(new Date(), 'MMMM dd, yyyy')}</span>
          </div>
        </div>

        {/* Dashboard Views */}
        {isAdminRole ? (
          <AdminDashboardView
            adminData={adminData}
            userStats={userStats}
            loading={loading}
            tasks={tasks}
            selfTasks={selfTasks}
            projectNotes={projectNotes}
            userRole={userRole}
            currentTask={currentTask}
            memberStats={memberStats}
            unreadComments={unreadComments}
            unapprovedListsCount={unapprovedListsCount}
            handlers={{
              handleProjectStatClick,
              handleActionClick,
              setDetailTaskId,
              setDetailSelfTaskId,
              setShowSubmittalsPopup,
              setShowDeadlinesPopup,
              setShowNotesPopup,
              setShowUnreadCommentsPopup,
              handleInvoiceClick: (id) => setDetailModal({ isOpen: true, type: 'INVOICE', id }),
              onRFQClick: (id) => setDetailModal({ isOpen: true, type: 'RFQ', id })
            }}
          />
        ) : (
          <StaffDashboardView
            userStats={userStats}
            loading={loading}
            tasks={tasks}
            selfTasks={selfTasks}
            projectNotes={projectNotes}
            unreadComments={unreadComments}
            handlers={{
              setDetailTaskId,
              setDetailSelfTaskId,
              setShowDeadlinesPopup,
              setShowNotesPopup,
              setShowUnreadCommentsPopup
            }}
          />
        )}

        {/* --- Modals & Popups --- */}

        {/* Task Detail Modal */}
        {detailTaskId && (
          <FetchTaskByID
            id={detailTaskId}
            onClose={() => setDetailTaskId(null)}
            refresh={fetchData}
          />
        )}
        {detailSelfTaskId && (
          <GetSelfTaskByID
            id={detailSelfTaskId}
            onClose={() => setDetailSelfTaskId(null)}
            refresh={fetchData}
          />
        )}

        {/* Admin Dashboard Project List Modal */}
        {projectModal.isOpen && (
          <ProjectListModal
            isOpen={projectModal.isOpen}
            onClose={() => setProjectModal({ ...projectModal, isOpen: false })}
            status={projectModal.status}
            projects={projectModal.data}
            onProjectSelect={(project) => setSelectedProject(project)}
          />
        )}

        {/* Admin Dashboard Actions List Modal */}
        {actionModal.isOpen && (
          <PendingActionList
            isOpen={actionModal.isOpen}
            onClose={() => setActionModal({ ...actionModal, isOpen: false })}
            type={actionModal.type}
            data={currentActionData}
            clientSideCount={{
              PENDING_RFQ: adminData?.dashboardStats?.pendingRfqClient,
              PENDING_RFI: adminData?.dashboardStats?.pendingRfiClient,
              PENDING_SUBMITTALS: adminData?.dashboardStats?.pendingSubmittalsClient,
              CHANGE_ORDERS: adminData?.dashboardStats?.pendingChangeOrdersClient,
            }[actionModal.type]}
            onItemSelect={handleItemSelect}
          />
        )}

        {/* Project Details Modal */}
        {selectedProject && (
          <Modal
            isOpen={!!selectedProject}
            onClose={() => setSelectedProject(null)}
            hideHeader={true}
          >
            <Suspense fallback={<div className="p-4 text-center">Loading project details...</div>}>
              <GetProjectById
                id={selectedProject.id}
                onClose={() => setSelectedProject(null)}
              />
            </Suspense>
          </Modal>
        )}

        {/* Widget Popups */}
        {showSubmittalsPopup && createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowSubmittalsPopup(false);
            }}
          >
            <div className="bg-white w-full max-w-6xl h-[88vh] max-h-[88vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-gray-200 animate-in zoom-in-95 duration-200">
              <UpcomingSubmittals
                pendingSubmittals={adminData.upcomingMilestones}
                invoices={adminData.invoices}
                onClose={() => setShowSubmittalsPopup(false)}
                onSubmittalClick={(submittal) => {
                  setSelectedMilestone(submittal);
                }}
              />
            </div>
          </div>,
          document.body
        )}

        {showDeadlinesPopup && createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-4xl max-h-[80vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
              <div className="flex-1 overflow-auto">
                <div className="sticky top-0 right-0 p-3 flex justify-end z-20 bg-white/80 backdrop-blur-sm">
                  <button
                    onClick={() => setShowDeadlinesPopup(false)}
                    className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-lg hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm"
                  >
                    Close
                  </button>
                </div>
                <div className="px-6 pb-6">
                  <UpcomingDeadlinesWidget
                    tasks={[...(Array.isArray(tasks) ? tasks : []), ...(Array.isArray(selfTasks) ? selfTasks : [])]}
                    onTaskClick={(taskId, clickedTask) => {
                      if (clickedTask?.taskType === 'SELF_TASK') {
                        setDetailSelfTaskId(clickedTask.id ?? clickedTask._id ?? taskId)
                      } else {
                        setDetailTaskId(taskId)
                      }
                      setShowDeadlinesPopup(false)
                    }}
                  />
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

        {showNotesPopup && createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-4xl max-h-[80vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
              <div className="flex-1 overflow-auto">
                <div className="sticky top-0 right-0 p-3 flex justify-end z-20 bg-white/80 backdrop-blur-sm">
                  <button
                    onClick={() => setShowNotesPopup(false)}
                    className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-lg hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm"
                  >
                    Close
                  </button>
                </div>
                <div className="px-6 pb-6">
                  <PersonalNotesWidget projectNotes={projectNotes} />
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

        {showUnreadCommentsPopup && createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-4xl max-h-[80vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
              <div className="flex-1 overflow-auto">
                <div className="sticky top-0 right-0 p-3 flex justify-end z-20 bg-white/80 backdrop-blur-sm">
                  <button
                    onClick={() => setShowUnreadCommentsPopup(false)}
                    className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-lg hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm"
                  >
                    Close
                  </button>
                </div>
                <div className="px-6 pb-6">
                  <UnreadCommentsWidget unreadComments={unreadComments} onTaskClick={(id) => { setDetailTaskId(id); setShowUnreadCommentsPopup(false); }} />
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* Item Detail Modal */}
        {detailModal.isOpen && createPortal(
          <Suspense fallback={<div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm"><div className="p-8 text-center text-xs font-bold uppercase tracking-widest text-white">Loading details...</div></div>}>
            {detailModal.type === 'RFQ' && (
              <GetRFQByID
                id={detailModal.id}
                onClose={() => {
                  setDetailModal({ isOpen: false, type: null, id: null, projectId: null })
                  fetchData()
                }}
              />
            )}
            {detailModal.type === 'RFI' && (
              <GetRFIByID
                id={detailModal.id}
                onClose={(wasDeleted) => {
                  setDetailModal({ isOpen: false, type: null, id: null, projectId: null })
                  fetchData()
                }}
              />
            )}
            {detailModal.type === 'SUBMITTAL' && (
              <GetSubmittalByID
                id={detailModal.id}
                onClose={(wasDeleted) => {
                  setDetailModal({ isOpen: false, type: null, id: null, projectId: null })
                  fetchData()
                }}
              />
            )}
            {detailModal.type === 'CO' && (
              <GetCOByID
                id={detailModal.id}
                projectId={detailModal.projectId}
                onClose={(wasDeleted) => {
                  setDetailModal({ isOpen: false, type: null, id: null, projectId: null })
                  fetchData()
                }}
              />
            )}
            {detailModal.type === 'INVOICE' && (
              <GetInvoiceById
                id={detailModal.id}
                onClose={() => {
                  setDetailModal({ isOpen: false, type: null, id: null, projectId: null })
                  fetchData()
                }}
              />
            )}
          </Suspense>,
          document.body
        )}
        {selectedMilestone && createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white w-[95%] max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-gray-100 animate-in fade-in zoom-in duration-200">
              <Suspense fallback={<div className="p-8 text-center text-xs font-bold uppercase tracking-widest text-gray-400">Loading milestone...</div>}>
                <GetMilestoneByID
                  row={selectedMilestone}
                  close={() => setSelectedMilestone(null)}
                />
              </Suspense>
            </div>
          </div>,
          document.body
        )}
      </Suspense>
    </div>
  )
}

export default WBTDashboard
