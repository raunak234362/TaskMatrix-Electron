import { useCallback, useEffect, useState } from 'react'

// import { useSelector } from "react-redux";
import AllTasks from '../components/task/AllTasks'
import AddTask from '../components/task/AddTask'
import AllActiveTask from '../components/task/AllActiveTask'
import PendingTrainings from '../components/training/PendingTrainings'
import MyTrainings from '../components/training/MyTrainings'
import TrainingReport from '../components/training/TrainingReport'
import { AlertCircle, ChevronDown } from 'lucide-react'
import SelfassignedTask from '../components/task/Self_assignedtasks/SelftaskPage'
import Service from '../api/Service'
import { checkTaskCreationRestriction } from '../utils/taskCreationRestriction'

const TaskPage = () => {
  const normalizeAccessValue = (value) =>
    (value || '').toLowerCase().trim().replace(/[\s-]+/g, '_')
  const userRole = normalizeAccessValue(sessionStorage.getItem('userRole'))
  const designation = (sessionStorage.getItem('designation') || '').toLowerCase().trim()

  const canAddTask =
    [
      'admin',
      'operation_executive',
      'project_manager',
      'department_manager',
      'dept_manager',
    ].includes(userRole) ||
    [
      'software developer',
      'software_developer',
      'software engineer',
      'software_engineer',
      'software developer trainee',
      'software_developer_trainee',
    ].includes(designation)

  const canCreateSelfTask =
    [
      'admin',
      'dept_manager',
      'deputy_manager',
      'operation_executive',
      'operation_executive_trainee',
      'project_manager_officer',
      'human_resource',
      'project_manager',
    ].includes(userRole) ||
    (userRole === 'staff' &&
      [
        'software developer',
        'software engineer',
        'senior system administrator',
        'software developer trainee',
        'system admin',
        'hr recruiter',
      ].includes(designation))

  const currentUserId = sessionStorage.getItem('userId')
  const [userTasks, setUserTasks] = useState([])
  const [isLoadingUserTasks, setIsLoadingUserTasks] = useState(true)
  const [userTasksError, setUserTasksError] = useState(false)

  const refreshUserTasks = useCallback(async () => {
    try {
      setIsLoadingUserTasks(true)
      if (!currentUserId) {
        throw new Error('Unable to identify the signed-in user.')
      }

      const response = await Service.GetMyTask()
      const taskData = [
        response,
        response?.data,
        response?.tasks,
        response?.data?.data,
        response?.data?.tasks
      ].find(Array.isArray)

      if (!taskData) {
        throw new Error('The task list could not be verified.')
      }

      setUserTasks(taskData)
      setUserTasksError(false)
      return taskData
    } catch (error) {
      setUserTasksError(true)
      throw error
    } finally {
      setIsLoadingUserTasks(false)
    }
  }, [currentUserId])

  useEffect(() => {
    if (!canAddTask) return undefined

    const loadUserTasks = () => {
      refreshUserTasks().catch((error) =>
        console.error('Failed to check task creation restriction:', error)
      )
    }

    loadUserTasks()
    window.addEventListener('task-updated', loadUserTasks)
    return () => window.removeEventListener('task-updated', loadUserTasks)
  }, [canAddTask, refreshUserTasks])

  const taskCreationRestriction = checkTaskCreationRestriction(userTasks, currentUserId)
  const isAddTaskDisabled =
    isLoadingUserTasks || userTasksError || taskCreationRestriction.isRestricted
  const restrictionTaskName =
    taskCreationRestriction.blockingTask?.name ||
    taskCreationRestriction.blockingTask?.title ||
    'Unnamed task'

  const [isTrainingDropdownOpen, setIsTrainingDropdownOpen] = useState(false)
  const [activeTab, setActiveTab] = useState(
    userRole === 'connection_designer_engineer' ||
      userRole === 'estimation_head' ||
      userRole === 'project_manager' ||
      userRole === 'dept_manager' ||
      userRole === 'operation_executive_trainee'
      ? 'allTask'
      : 'activeTask'
  )
  //   const task = useSelector((state) => state.RFQInfos.RFQData);
  return (
    <div className="h-full w-full flex flex-col min-h-0">
      <div className="relative z-100 px-3 py-2 bg-white/95 rounded-none flex flex-wrap items-center justify-center md:justify-end gap-3 shrink-0">
        <button
          onClick={() => setActiveTab('activeTask')}
          className={`px-6 py-1.5 border-2 rounded-none text-sm font-bold uppercase tracking-tight shadow-sm inline-flex items-center justify-center transition-all cursor-pointer ${
            activeTab === 'activeTask'
              ? 'bg-green-200 text-black border-green-700/80'
              : 'bg-green-50 text-black border-green-700/80 hover:bg-green-100'
          }`}
        >
          Active Tasks
        </button>
        <button
          onClick={() => setActiveTab('allTask')}
          className={`px-6 py-1.5 border-2 rounded-none text-sm font-bold uppercase tracking-tight shadow-sm inline-flex items-center justify-center transition-all cursor-pointer ${
            activeTab === 'allTask'
              ? 'bg-green-200 text-black border-green-700/80'
              : 'bg-green-50 text-black border-green-700/80 hover:bg-green-100'
          }`}
        >
          All Task
        </button>
        {canAddTask ? (
          <button
            onClick={() => setActiveTab('addTask')}
            disabled={isAddTaskDisabled}
            title={
              isLoadingUserTasks
                ? 'Checking your task review status'
                : userTasksError
                  ? 'Unable to verify your task review status'
                  : taskCreationRestriction.isRestricted
                    ? 'Complete your overdue IN REVIEW task before adding new tasks'
                    : undefined
            }
            className={`px-6 py-1.5 border-2 rounded-none text-sm font-bold uppercase tracking-tight shadow-sm inline-flex items-center justify-center transition-all cursor-pointer ${
              activeTab === 'addTask'
                ? 'bg-green-200 text-black border-green-700/80'
                : 'bg-green-50 text-black border-green-700/80 hover:bg-green-100'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Add Task
          </button>
        ) : null}
        
        {canCreateSelfTask && (
          <button
            onClick={() => setActiveTab('selfTask')}
            className={`px-6 py-1.5 border-2 rounded-none text-sm font-bold uppercase tracking-tight shadow-sm inline-flex items-center justify-center transition-all cursor-pointer ${
              activeTab === 'selfTask'
                ? 'bg-green-200 text-black border-green-700/80'
                : 'bg-green-50 text-black border-green-700/80 hover:bg-green-100'
            }`}
          >
            Self Task
          </button>
        )}
        
        {/* Training Dropdown */}
        <div className="relative group">
          <button
            onClick={() => setIsTrainingDropdownOpen(!isTrainingDropdownOpen)}
            onBlur={() => setTimeout(() => setIsTrainingDropdownOpen(false), 200)}
            className={`px-5 py-1.5 border-2 rounded-none text-sm font-bold uppercase tracking-tight shadow-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
              ['pendingTraining', 'myTraining', 'trainingReport'].includes(activeTab)
                ? 'bg-green-200 text-black border-green-700/80'
                : 'bg-green-50 text-black border-green-700/80 hover:bg-green-100'
            }`}
          >
            Training <ChevronDown className="w-4 h-4 ml-1" />
          </button>

          {/* Dropdown Menu */}
          {isTrainingDropdownOpen && (
            <div className="absolute top-full mt-1 right-0 w-48 bg-white border border-gray-200 shadow-xl rounded-none flex flex-col z-50 overflow-hidden animate-in slide-in-from-top-2 duration-200">
              {['admin', 'operation_executive', 'deputy_manager', 'human_resource'].includes(
                userRole
              ) && (
                <button
                  onClick={() => setActiveTab('pendingTraining')}
                  className={`px-4 py-3 text-sm font-bold text-left uppercase hover:bg-green-50 transition-colors border-b border-gray-100 ${activeTab === 'pendingTraining' ? 'bg-green-100 text-green-800' : 'text-gray-700'}`}
                >
                  Pending Training
                </button>
              )}
              <button
                onClick={() => setActiveTab('myTraining')}
                className={`px-4 py-3 text-sm font-bold text-left uppercase hover:bg-green-50 transition-colors border-b border-gray-100 ${activeTab === 'myTraining' ? 'bg-green-100 text-green-800' : 'text-gray-700'}`}
              >
                My Trainings
              </button>
              {[
                'admin',
                'deputy_manager',
                'operation_executive',
                'project_manager',
                'dept_manager'
              ].includes(userRole) && (
                <button
                  onClick={() => setActiveTab('trainingReport')}
                  className={`px-4 py-3 text-sm font-bold text-left uppercase hover:bg-green-50 transition-colors ${activeTab === 'trainingReport' ? 'bg-green-100 text-green-800' : 'text-gray-700'}`}
                >
                  Training Report
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {canAddTask && (taskCreationRestriction.isRestricted || userTasksError) && (
        <div
          role="alert"
          className="mx-3 mt-2 flex items-start gap-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {taskCreationRestriction.isRestricted ? (
            <p>
              Task creation is locked because <strong>{restrictionTaskName}</strong> has been in{' '}
              <strong>IN REVIEW</strong> for over 24 hours since its last working session ended at{' '}
              <strong>{taskCreationRestriction.lastEndTime.toLocaleString()}</strong>{' '}
              ({taskCreationRestriction.overdueFormatted}). Mark the task COMPLETED before adding
              new tasks.
            </p>
          ) : (
            <div className="flex flex-1 items-center justify-between gap-3">
              <p>
                Task creation is unavailable because your task review status could not be verified.
              </p>
              <button
                type="button"
                onClick={() =>
                  refreshUserTasks().catch((error) =>
                    console.error('Failed to check task creation restriction:', error)
                  )
                }
                className="shrink-0 font-semibold underline"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 min-h-0 bg-white p-2 rounded-b-2xl overflow-y-auto">
        {activeTab === 'activeTask' && (
          <div>
            <AllActiveTask />
          </div>
        )}
        {activeTab === 'allTask' && (
          <div>
            <AllTasks />
          </div>
        )}
        {canAddTask && activeTab === 'addTask' && (
          <div>
            <AddTask
              currentUserId={currentUserId}
              isTaskCreationRestricted={taskCreationRestriction.isRestricted}
              refreshUserTasks={refreshUserTasks}
            />
          </div>
        )}
        {canCreateSelfTask && activeTab === 'selfTask' && (
          <div>
            <SelfassignedTask />
          </div>
        )}
        {activeTab === 'pendingTraining' && (
          <div className="p-4">
            <PendingTrainings />
          </div>
        )}
        {activeTab === 'myTraining' && (
          <div className="p-4 h-full">
            <MyTrainings />
          </div>
        )}
        {activeTab === 'trainingReport' && (
          <div className="p-4 h-full">
            <TrainingReport />
          </div>
        )}
      </div>
    </div>
  )
}

export default TaskPage
