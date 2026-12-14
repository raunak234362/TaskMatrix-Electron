import React, { useState, useEffect, useMemo } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { toast } from 'react-toastify'
import { useSelector } from 'react-redux'
import ReactSelect from 'react-select'
import {
  Users,
  RotateCcw,
  Save,
  UserCheck,
  CheckCircle2,
  AlertCircle
} from 'lucide-react'

import SelfTaskService from '../../../api/services/selftask.service'

const PRIORITY_OPTIONS = [
  { value: 1, label: 'Low' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'High' },
  { value: 4, label: 'Critical' }
]

const QUICK_CATEGORIES = [
  'Training',
  'Task Assignment',
  'Meeting',
  'Report Update',
  'Operations',
  'Research',
  'Daily Server Check',
  'Hourly Basis Report',
  'Development',
  'Bug Fix',
  'Code Review',
  'Documentation',
  'Testing',
]

const dropdownStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: '42px',
    backgroundColor: '#ffffff',
    borderColor: state.isFocused ? '#6bbd45' : '#000000',
    borderWidth: '1px',
    borderRadius: '0px',
    boxShadow: state.isFocused ? '0 0 0 2px rgba(107, 189, 69, 0.25)' : 'none',
    fontSize: '0.875rem',
    fontWeight: 400,
    letterSpacing: 'normal',
    color: '#000000',
    cursor: 'pointer',
    '&:hover': {
      borderColor: state.isFocused ? '#6bbd45' : '#000000'
    }
  }),
  valueContainer: (base) => ({
    ...base,
    padding: '2px 10px'
  }),
  input: (base) => ({
    ...base,
    color: '#000000',
    fontSize: '0.875rem',
    fontWeight: 400,
    letterSpacing: 'normal'
  }),
  singleValue: (base) => ({
    ...base,
    color: '#000000',
    fontSize: '0.875rem',
    fontWeight: 400,
    letterSpacing: 'normal'
  }),
  placeholder: (base) => ({
    ...base,
    color: '#9ca3af',
    fontSize: '0.875rem',
    fontWeight: 400,
    letterSpacing: 'normal'
  }),
  multiValue: (base) => ({
    ...base,
    backgroundColor: '#f4f9f0',
    border: '1px solid #6bbd45',
    borderRadius: '0px'
  }),
  multiValueLabel: (base) => ({
    ...base,
    color: '#000000',
    fontSize: '0.8125rem',
    fontWeight: 400,
    letterSpacing: 'normal'
  }),
  multiValueRemove: (base) => ({
    ...base,
    color: '#000000',
    '&:hover': {
      backgroundColor: '#fee2e2',
      color: '#dc2626'
    }
  }),
  indicatorSeparator: () => ({
    display: 'none'
  }),
  dropdownIndicator: (base) => ({
    ...base,
    color: '#000000',
    '&:hover': {
      color: '#000000'
    }
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 99999
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '0px',
    border: '1px solid #000000',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)'
  }),
  option: (base, state) => ({
    ...base,
    fontSize: '0.875rem',
    fontWeight: 400,
    letterSpacing: 'normal',
    color: '#000000',
    backgroundColor: state.isSelected
      ? '#d5e7c3'
      : state.isFocused
        ? '#f4f9f0'
        : '#ffffff',
    cursor: 'pointer',
    '&:active': {
      backgroundColor: '#d5e7c3'
    }
  })
}

const normalizeAccessValue = (value) =>
  String(value || '').toLowerCase().trim().replace(/[\s-]+/g, '_')

const getUserTeam = (record) => {
  const membership = record?.teamMember?.[0] || record?.teamMembers?.[0]
  const team = record?.team || membership?.team || record?.managedTeam?.[0]
  const id = record?.teamId || team?.id || team?._id || membership?.teamId
  const manager = team?.managerID || team?.managerId || team?.manager
  const managerId = typeof manager === 'object' ? manager?.id || manager?._id : manager
  return id ? { id: String(id), name: team?.name || '', managerId: managerId ? String(managerId) : '' } : null
}

const AddSelfTask = ({ onCancel, onSuccess }) => {
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Redux state
  const userDetail = useSelector((state) => state.userInfo?.userDetail)
  const staffData = useSelector((state) => state.userInfo?.staffData || [])

  // Auto-fetch User ID from user details / session
  const currentUserId = useMemo(() => {
    return (
      userDetail?.id ||
      userDetail?._id ||
      sessionStorage.getItem('userId') ||
      ''
    )
  }, [userDetail])

  const currentUserRoleValue = normalizeAccessValue(
    userDetail?.role || sessionStorage.getItem('userRole')
  )
  const canAssignToOtherUser = [
    'admin',
    'deputy_manager',
    'operation_executive'
  ].includes(currentUserRoleValue)
  const assignableStaff = useMemo(
    () =>
      staffData
        .filter((staff) => {
          const id = staff?.id ?? staff?._id ?? staff?.userId ?? staff?.user_id
          return id != null && String(id) !== String(currentUserId)
        })
        .sort((a, b) =>
          `${a.firstName || ''} ${a.lastName || ''}`.localeCompare(
            `${b.firstName || ''} ${b.lastName || ''}`
          )
        ),
    [staffData, currentUserId]
  )

  // Current user display name
  const currentUserName = useMemo(() => {
    if (userDetail?.firstName || userDetail?.lastName) {
      return `${userDetail.firstName || ''} ${userDetail.lastName || ''}`.trim()
    }
    return (
      sessionStorage.getItem('firstName') ||
      sessionStorage.getItem('username') ||
      'Current User'
    )
  }, [userDetail])

  // Current user role
  const currentUserRole = useMemo(() => {
    return (
      userDetail?.role ||
      userDetail?.designation ||
      sessionStorage.getItem('designation') ||
      sessionStorage.getItem('userRole') ||
      'Staff'
    )
  }, [userDetail])

  // Find matched staff record if available for department fallback
  const matchedStaff = useMemo(() => {
    if (!currentUserId && !sessionStorage.getItem('username')) return null
    return staffData.find(
      (s) =>
        (currentUserId &&
          (String(s.id) === String(currentUserId) ||
            String(s._id) === String(currentUserId))) ||
        (s.username &&
          String(s.username).toUpperCase() ===
            String(sessionStorage.getItem('username') || '').toUpperCase())
    )
  }, [staffData, currentUserId])

  const resolvedTeam = useMemo(
    () => getUserTeam(userDetail) || getUserTeam(matchedStaff),
    [userDetail, matchedStaff]
  )

  // Today's date in YYYY-MM-DD
  const todayDate = useMemo(() => new Date().toISOString().split('T')[0], [])

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    control,
    formState: { errors }
  } = useForm({
    defaultValues: {
      name: '',
      description: '',
      priority: 2,
      start_date: todayDate,
      teamId: canAssignToOtherUser ? '' : resolvedTeam?.id || '',
      categoryTag: '',
      user_id: canAssignToOtherUser ? '' : currentUserId
    }
  })

  const watchedCategoryTag = watch('categoryTag')
  const selectedUserId = watch('user_id')
  const selectedAssignee = assignableStaff.find((staff) =>
    [staff.id, staff._id, staff.userId, staff.user_id]
      .filter(Boolean)
      .some((id) => String(id) === String(selectedUserId))
  )
  const assignedUserName = selectedAssignee
    ? `${selectedAssignee.firstName || ''} ${selectedAssignee.lastName || ''}`.trim() ||
      selectedAssignee.username ||
      'Selected User'
    : currentUserName
  const assignedTeam = useMemo(
    () =>
      canAssignToOtherUser
        ? selectedAssignee
          ? getUserTeam(selectedAssignee)
          : resolvedTeam
        : resolvedTeam,
    [canAssignToOtherUser, selectedAssignee, resolvedTeam]
  )

  const assignOptions = useMemo(
    () => [
      { label: `Myself (${currentUserName})`, value: '' },
      ...assignableStaff.map((staff) => {
        const id = staff.id ?? staff._id ?? staff.userId ?? staff.user_id
        const name =
          `${staff.firstName || ''} ${staff.lastName || ''}`.trim() ||
          staff.username ||
          'Unnamed User'
        const roleLabel = staff.role || staff.designation
        return {
          label: roleLabel ? `${name} (${roleLabel})` : name,
          value: String(id)
        }
      })
    ],
    [assignableStaff, currentUserName]
  )

  // Keep form values in sync with fetched user details
  useEffect(() => {
    setValue('teamId', assignedTeam?.id || '')
    if (currentUserId && !canAssignToOtherUser) {
      setValue('user_id', currentUserId)
    }
    if (!watch('start_date')) {
      setValue('start_date', todayDate)
    }
  }, [assignedTeam, currentUserId, canAssignToOtherUser, todayDate, setValue])

  const selectedCategories = String(watchedCategoryTag || '')
    .split(',')
    .map((category) => category.trim())
    .filter(Boolean)

  const handleQuickCategory = (cat) => {
    const categories = selectedCategories.includes(cat)
      ? selectedCategories.filter((category) => category !== cat)
      : [...selectedCategories, cat]
    setValue('categoryTag', categories.join(', '), { shouldValidate: true })
  }

  const onSubmit = async (data) => {
    try {
      setIsSubmitting(true)

      const finalUserId = canAssignToOtherUser
        ? data.user_id || currentUserId || sessionStorage.getItem('userId') || ''
        : currentUserId || sessionStorage.getItem('userId') || ''
      if (!finalUserId) {
        throw new Error(
          canAssignToOtherUser
            ? 'Select a user for this task.'
            : 'Could not determine the task owner.'
        )
      }
      const finalTeamId = canAssignToOtherUser
        ? assignedTeam?.id || ''
        : data.teamId || resolvedTeam?.id || ''
      const finalPriority = Number(data.priority) || 2
      const finalStartDate = data.start_date || todayDate

      const payload = {
        name: data.name.trim(),
        description: data.description?.trim() || '',
        status: 'ASSIGNED',
        priority: finalPriority,
        start_date: finalStartDate,
        categoryTag: data.categoryTag.trim(),
        user_id: String(finalUserId).trim()
      }
      if (String(finalTeamId).trim()) {
        payload.teamId = String(finalTeamId).trim()
      }

      console.log('Sending Self-Task Payload:', payload)

      const managerId = assignedTeam?.managerId || currentUserId || sessionStorage.getItem('userId') || ''
      const response = await SelfTaskService.addSelfTask(payload, managerId)

      if (
        !response ||
        response.success === false ||
        response.status === false ||
        response.status === 'error' ||
        response.error
      ) {
        throw new Error(response?.message || 'Failed to create self task.')
      }

      toast.success('Self task created successfully!')
      window.dispatchEvent(new Event('task-updated'))
      window.dispatchEvent(new Event('dashboard-refresh'))

      // Reset form with defaults
      reset({
        name: '',
        description: '',
        priority: 2,
        start_date: todayDate,
        teamId: canAssignToOtherUser ? '' : resolvedTeam?.id || '',
        categoryTag: '',
        user_id: canAssignToOtherUser ? '' : currentUserId
      })

      if (onSuccess) {
        onSuccess(response)
      }
    } catch (error) {
      console.error('Error creating self task:', error)
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          'Failed to create self task. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputBaseClass =
    'w-full px-3.5 py-2.5 bg-white border border-black text-sm font-normal text-black tracking-normal placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#6bbd45]/25 focus:border-[#6bbd45] transition'
  const labelClass = 'block text-sm font-medium text-black tracking-normal mb-1.5'
  const errorClass = 'text-xs text-rose-600 font-normal tracking-normal mt-1.5 flex items-center gap-1'

  const handleReset = () => {
    reset({
      name: '',
      description: '',
      priority: 2,
      start_date: todayDate,
      teamId: canAssignToOtherUser ? '' : resolvedTeam?.id || '',
      categoryTag: '',
      user_id: canAssignToOtherUser ? '' : currentUserId
    })
  }

  return (
    <div className="w-full mx-auto">
      <div className="bg-white border border-black/15 overflow-hidden">
        {/* User Details & Team Context Banner */}
        <div className="px-6 sm:px-8 py-3 bg-[#f4f9f0]/70 border-b border-black/10 text-sm text-black tracking-normal flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6 flex-wrap">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#6bbd45] shrink-0" />
              <span className="font-medium text-black">Assigned To:</span>
              <span className="font-normal text-black">
                {assignedUserName} ({selectedAssignee?.role || currentUserRole})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#6bbd45] shrink-0" />
              <span className="font-medium text-black">Team:</span>
              <span className="font-normal text-black">
                {assignedTeam?.name || 'No team assigned'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-sm font-normal text-black">
            <CheckCircle2 className="w-4 h-4 text-[#6bbd45] shrink-0" />
            <span>
              {canAssignToOtherUser && selectedUserId
                ? 'Assigned to selected user'
                : 'Auto-linked to your profile'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 sm:p-8 space-y-6">
          {/* Section Header */}
          <div className="flex items-center gap-3 border-b border-black/10 pb-3">
            <div className="w-1.5 h-6 bg-[#6bbd45] rounded-full" />
            <h3 className="text-base font-medium text-black tracking-normal">
              Task Details
            </h3>
          </div>

          {/* Assign To */}
          {canAssignToOtherUser ? (
            <div>
              <label className={labelClass}>Assign To</label>
              <Controller
                name="user_id"
                control={control}
                render={({ field }) => {
                  const selectedOption =
                    assignOptions.find((opt) => String(opt.value) === String(field.value || '')) ||
                    assignOptions[0]
                  return (
                    <ReactSelect
                      options={assignOptions}
                      value={selectedOption}
                      onChange={(opt) => field.onChange(opt ? opt.value : '')}
                      placeholder="Select user"
                      styles={dropdownStyles}
                      menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                      classNamePrefix="react-select"
                    />
                  )
                }}
              />
            </div>
          ) : (
            <input type="hidden" {...register('user_id')} />
          )}

          {/* Task Name */}
          <div>
            <label className={labelClass}>
              Task Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="Enter task name"
              className={inputBaseClass}
              {...register('name', {
                required: 'Task name is required',
                validate: (v) => v.trim().length > 0 || 'Task name cannot be empty'
              })}
            />
            {errors.name && (
              <p className={errorClass}>
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Task Description */}
          <div>
            <label className={labelClass}>Task Description</label>
            <textarea
              rows={4}
              placeholder="Enter task description"
              className={`${inputBaseClass} resize-y min-h-[100px]`}
              {...register('description')}
            />
          </div>

          {/* Priority & Start Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Priority Dropdown */}
            <div>
              <label className={labelClass}>
                Priority <span className="text-rose-500">*</span>
              </label>
              <Controller
                name="priority"
                control={control}
                rules={{ required: 'Priority is required' }}
                render={({ field }) => {
                  const selectedOption =
                    PRIORITY_OPTIONS.find((opt) => Number(opt.value) === Number(field.value)) || null

                  return (
                    <ReactSelect
                      isSearchable={false}
                      options={PRIORITY_OPTIONS}
                      value={selectedOption}
                      onChange={(opt) => field.onChange(opt ? Number(opt.value) : 2)}
                      placeholder="Select priority"
                      styles={dropdownStyles}
                      menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                      classNamePrefix="react-select"
                    />
                  )
                }}
              />
              {errors.priority && (
                <p className={errorClass}>
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.priority.message}
                </p>
              )}
            </div>

            {/* Start Date */}
            <div>
              <label className={labelClass}>
                Start Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                min={todayDate}
                className={inputBaseClass}
                {...register('start_date', {
                  required: 'Start date is required'
                })}
              />
              {errors.start_date && (
                <p className={errorClass}>
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.start_date.message}
                </p>
              )}
            </div>
          </div>

          {/* Category Tag (Writable + Clickable Suggestions) */}
          <div>
            <label className={labelClass}>
              Category Tag <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="Enter categories or select from below"
              className={inputBaseClass}
              {...register('categoryTag', {
                required: 'Category is required',
                validate: (v) => v.trim().length > 0 || 'Category cannot be empty'
              })}
            />
            {errors.categoryTag && (
              <p className={errorClass}>
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.categoryTag.message}
              </p>
            )}

            <div className="mt-2.5 p-3 bg-gray-50/70 border border-black/15">
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_CATEGORIES.map((cat) => {
                  const isSelected = selectedCategories.includes(cat)
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleQuickCategory(cat)}
                      aria-pressed={isSelected}
                      className={`px-3 py-1 text-sm tracking-normal border transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#d5e7c3] text-black border-[#6bbd45] font-medium'
                          : 'bg-white text-black border-black/25 font-normal hover:bg-[#f4f9f0] hover:border-[#6bbd45]'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Actions Bar */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleReset}
              disabled={isSubmitting}
              className="px-5 py-2 border border-black text-sm font-medium tracking-normal text-black bg-white hover:bg-gray-50 transition flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2 bg-[#6bbd45] hover:bg-[#5aa838] text-white text-sm font-medium tracking-normal transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Create Self Task
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddSelfTask
