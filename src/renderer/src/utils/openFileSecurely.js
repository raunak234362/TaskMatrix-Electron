import Service from '../api/Service'
import { toast } from 'react-toastify'
import platform from '../platform'
import { getAuthSessionItem } from './authSession'

const getDownloadUrl = (table, parentId, fileId, versionId) => {
  const baseURL = import.meta.env.VITE_BASE_URL?.replace(/\/$/, '')
  switch (table) {
    case 'bfa':
      return versionId
        ? `${baseURL}/bfa/viewFile/${parentId}/${versionId}/${fileId}`
        : `${baseURL}/bfa/viewFile/${parentId}/${fileId}`
    case 'project':
      return `${baseURL}/project/viewFile/${parentId}/${fileId}`
    case 'estimation':
      return `${baseURL}/estimation/viewFile/${parentId}/${fileId}`
    case 'rFI':
    case 'RFI':
      return `${baseURL}/rfi/viewfile/${parentId}/${fileId}`
    case 'rFIResponse':
      return `${baseURL}/rfi/response/viewfile/${parentId}/${fileId}`
    case 'submittals':
      return `${baseURL}/submittal/${parentId}/versions/${versionId}/${fileId}`
    case 'submittalsResponse':
    case 'submittal/response':
      return `${baseURL}/submittal/response/${parentId}/viewfile/${fileId}`
    case 'rFQ':
      return `${baseURL}/rfq/viewFile/${parentId}/${fileId}`
    case 'rfqResponse':
    case 'rFQResponse':
    case 'rFQresponse':
    case 'rfq/response':
      return `${baseURL}/rfq/response/viewFile/${parentId}/${fileId}`
    case 'rfqFollowup':
    case 'rfq/followup':
      return `${baseURL}/rfq/followUps/viewFile/${parentId}/${fileId}`
    case 'changeOrders':
      return `${baseURL}/changeOrder/viewFile/${parentId}/${fileId}`
    case 'changeOrder/response':
    case 'cOResponse':
      return `${baseURL}/changeOrder/viewFile/${parentId}/files/${fileId}`
    case 'projectNotes':
      return `${baseURL}/projectNotes/note/viewfile/${parentId}/${fileId}`
    case 'connection-designer':
      return `${baseURL}/connectionDesign/viewFile/${parentId}/${fileId}`
    case 'designDrawings':
      return `${baseURL}/${table}/viewfile/${parentId}/${fileId}`
    case 'teamMeetingNotes':
      return `${baseURL}/team-meeting-notes/viewFile/${parentId}/${fileId}`
    case 'teamMeetingResponse':
    case 'teamMeetingNotesResponse':
      return `${baseURL}/team-meeting-notes/responses/viewFile/${parentId}/${fileId}`
    case 'quotation':
      return `${baseURL}/connectionDesignerQuota/viewFile/${parentId}/${fileId}`
    case 'quotationResponse':
      return `${baseURL}/connectionDesignerQuota/replies/viewFile/${parentId}/${fileId}`
    default:
      return `${baseURL}/${table}/viewFile/${parentId}/${fileId}`
  }
}

export const openFileSecurely = async (type, id, fileId, versionId) => {
  const downloadUrl = getDownloadUrl(type, id, fileId, versionId)
  const preOpenedWindow = platform.files.preOpenWindow()
  try {
    const token = getAuthSessionItem('token')
    if (!token) {
      if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close()
      toast.error('Authentication token missing')
      return { success: false, error: 'Authentication token missing' }
    }

    const response = await fetch(downloadUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`
      }
    })

    if (!response.ok) {
      const errorMsg =
        response.status === 404
          ? 'File not found'
          : response.status === 403
            ? 'Access denied'
            : 'Server error'
      throw new Error(errorMsg)
    }

    const blob = await response.blob()
    await platform.files.open({
      blob,
      preOpenedWindow,
      filename: fileId || 'document'
    })
    return { success: true }
  } catch (err) {
    if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close()
    console.error('File open failed:', err)
    return { success: false, error: err.message || 'Unable to open file' }
  }
}

export const downloadFileSecurely = async (type, id, fileId, originalName, versionId) => {
  const downloadUrl = getDownloadUrl(type, id, fileId, versionId)
  try {
    const token = getAuthSessionItem('token')
    if (!token) {
      toast.error('Authentication token missing')
      return { success: false, error: 'Authentication token missing' }
    }

    const response = await fetch(downloadUrl, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })

    if (!response.ok) {
      const errorMsg =
        response.status === 404
          ? 'File not found'
          : response.status === 403
            ? 'Access denied'
            : 'Server error'
      throw new Error(errorMsg)
    }

    const blob = await response.blob()
    await platform.files.save({ blob, filename: originalName || 'download' })
    toast.success('Download started')
    return { success: true }
  } catch (error) {
    console.error('Error downloading file:', error)
    return { success: false, error: error.message || 'Error downloading file' }
  }
}

export const shareFileSecurely = async (type, id, fileId, versionId) => {
  try {
    let response
    if (type === 'submittals') {
      response = await Service.createShareLink(
        'submittalVersion',
        String(versionId),
        String(fileId)
      )
    } else if (type === 'bfa') {
      response = await Service.createShareLink(
        'bfaVersion',
        String(versionId || id),
        String(fileId)
      )
    } else if (type === 'rfqResponse' || type === 'rFQResponse' || type === 'rFQresponse') {
      response = await Service.createShareLink(
        'rFQResponse',
        String(id),
        String(fileId),
        versionId ? String(versionId) : undefined
      )
    } else {
      response = await Service.createShareLink(
        type,
        String(id),
        String(fileId),
        versionId ? String(versionId) : undefined
      )
    }
    const shareUrl = response?.shareUrl || response?.data?.shareUrl || (typeof response === 'string' ? response : null)
    if (shareUrl) {
      await navigator.clipboard.writeText(shareUrl)
      toast.success('Link copied to clipboard!')
    } else {
      toast.error('Failed to generate link')
    }
  } catch (error) {
    console.error('Error sharing file:', error)
    toast.error('Error generating share link')
  }
}
