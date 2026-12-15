import api from '../api'

const token = sessionStorage.getItem('token')

class RFQService {
  //Add new RFQ
  static async addRFQ(formData, fabricatorName, rfqProjectName) {
    const token = sessionStorage.getItem('token')

    const response = await api.post(`rfq?fabricatorName=${encodeURIComponent(fabricatorName)}&rfqProjectName=${encodeURIComponent(rfqProjectName)}`, formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data'
      }
    })

    return response.data
  }

  // Helper to build query parameters for RFQ list requests
  static _buildParams(page, limit = 10, ...rest) {
    const params = {}
    if (page !== undefined && page !== null) params.page = page
    if (limit !== undefined && limit !== null) params.limit = limit

    if (rest.length > 0) {
      if (typeof rest[0] === 'object' && rest[0] !== null) {
        const opts = rest[0]
        Object.keys(opts).forEach((key) => {
          const val = opts[key]
          if (
            val !== undefined &&
            val !== null &&
            val !== '' &&
            val !== 'ALL' &&
            val !== 'ALL FABRICATOR' &&
            val !== 'All Fabricators' &&
            val !== 'All Statuses'
          ) {
            params[key] = val
          }
        })
      } else {
        const [searchByProjectName, status, fabricatorName, startDate, endDate, mtoType] = rest
        if (searchByProjectName) params.searchByProjectName = searchByProjectName
        if (status && status !== 'ALL' && status !== 'All Statuses') params.status = status
        if (fabricatorName && fabricatorName !== 'ALL FABRICATOR' && fabricatorName !== 'All Fabricators') {
          params.fabricatorName = fabricatorName
        }
        if (startDate) {
          params.startDate = startDate
          params.createdDate = startDate
          params.createdAt = startDate
        }
        if (endDate) {
          params.endDate = endDate
          params.dueDate = endDate
          params.estimationDate = endDate
        }
        if (mtoType && mtoType !== 'ALL') {
          params.mtoType = mtoType
        }
      }
    }

    return params
  }

  //Fetch all the RFQ
  static async FetchAllRFQ(page, limit = 10, ...rest) {
    try {
      const params = RFQService._buildParams(page, limit, ...rest)
      const response = await api.get(`rfq/all`, {
        params,
        headers: {
          'Content-Type': 'application/json'
        }
      })
      console.log(' All Data fetched:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot find rfqs', error)
    }
  }

  // api for sents :
  static async RfqSent(page, limit = 10, ...rest) {
    try {
      const params = RFQService._buildParams(page, limit, ...rest)
      const response = await api.get(`rfq/sents`, {
        params,
        headers: {
          'Content-Type': 'application/json'
        }
      })
      console.log(' RFQ sents:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot find rfqs', error)
    }
  }

  //api for recieved:
  static async RFQRecieved(page, limit = 10, ...rest) {
    try {
      const params = RFQService._buildParams(page, limit, ...rest)
      const token = sessionStorage.getItem('token')
      const response = await api.get(`rfq/received`, {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      console.log('  RFQ received:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot find rfqs', error)
    }
  }

  //getting rfqbyID
  static async GetRFQbyId(rfqId) {
    try {
      const response = await api.get(`rfq/getById/${rfqId}`, {
        headers: {
          'Content-Type': 'application/json'
        }
      })
      console.log(' All rfq fetched by rfq ID:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot find rfq', error)
    }
  }

  //Delete RFQ by ID
  static async DeleteRFQById(rfqId) {
    try {
      const response = await api.delete(`rfq/delete/${rfqId}`)
      console.log('RFQ deleted:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot delete rfq', error)
      throw error
    }
  }

  // GET RFQ responses by ID
  static async getRFQResponses(rfqId) {
    try {
      const response = await api.get(`rfq/${rfqId}/responses`)
      console.log('RFQ responses fetched:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot find rfq responses', error)
      throw error
    }
  }

  // GET single RFQ response by ID
  static async getRFQResponseById(id) {
    try {
      const response = await api.get(`rfq/responses/${id}`)
      console.log('RFQ response fetched by ID:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot find rfq response by ID', error)
      throw error
    }
  }

  // Update RFQ by ID
  static async UpdateRFQById(rfqId, data, fabricatorName, rfqProjectName) {
    try {
      const response = await api.put(`rfq/update/${rfqId}?fabricatorName=${encodeURIComponent(fabricatorName)}&rfqProjectName=${encodeURIComponent(rfqProjectName)}`, data)
      console.log('RFQ updated:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot update rfq', error)
    }
  }

  //RESPONSES
  //response post request
  static async addResponse(formData, responseId, fabricatorName, rfqProjectName) {
    const token = sessionStorage.getItem('token')

    const response = await api.post(`rfq/${responseId}/responses?fabricatorName=${encodeURIComponent(fabricatorName)}&rfqProjectName=${encodeURIComponent(rfqProjectName)}`, formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data'
      }
    })

    return response.data
  }

  //rfq followups:
  static async addRFQFollowups(formData, rfqId, fabricatorName, rfqProjectName) {
    try {
      const response = await api.post(`rfq/${rfqId}/followups?fabricatorName=${encodeURIComponent(fabricatorName)}&rfqProjectName=${encodeURIComponent(rfqProjectName)}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })
      console.log('RFQ followups added:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot add RFQ followups', error)
    }
  }
//rfq get followup route 
static async getRFQFollowups(rfqId) {
  try {
    const response = await api.get(`rfq/${rfqId}/followups`)
    console.log('RFQ followups fetched:', response.data)
    return response.data
  } catch (error) {
    console.error('cannot fetch RFQ followups', error)
  }
}

//get followups by id 
static async getRFQFollowupsById(followupId) {
  try {
    const response = await api.get(`rfq/followups/${followupId}`)
    console.log('RFQ followups fetched by ID:', response.data)
    return response.data
  } catch (error) {
    console.error('cannot fetch RFQ followups by ID', error)
  }
}

  //rfq file
  static async viewRfqFile(Id, fileId) {
    try {
      const response = await api.get(`rfq/followups/viewFile/${Id}/${fileId}`, {
        responseType: 'blob'
      })
      console.log('RFQ file fetched:', response.data)
      return response.data
    } catch (error) {
      console.error('cannot fetch RFQ file', error)
    }
  }

  //pending rfq
  static async GetPendingRfq() {
    try {
      const response = await api.get(`rfq/pendingRFQs`)
      return response.data
    } catch (error) {
      console.error('Error fetching pending rfq:', error)
      throw error
    }
  }

  //pending rfq clientSide
  static async GetPendingRfqClientSide() {
    try {
      const response = await api.get(`rfq/pending/clientSide`)
      return response.data
    } catch (error) {
      console.error('Error fetching pending rfq:', error)
      throw error
    }
  }

  //pending rfq operation executive
  static async GetPendingRfqOperationExecutive() {
    try {
      const response = await api.get(`rfq/pending/operationExecutive`)
      return response.data
    } catch (error) {
      console.error('Error fetching pending rfq:', error)
      throw error
    }
  }


  //-------------Proposal Share-----------------
  static async _request(requestPromise, errorMessage) {
    try {
      const response = await requestPromise
      return response.data
    } catch (error) {
      console.error(errorMessage, error)
      throw error
    }
  }

  // POST /rfq/{rfqId}/proposal-links - Create external proposal share link
  static async createProposalLink(rfqId, data = {}) {
    return RFQService._request(
      api.post(`rfq/${encodeURIComponent(rfqId)}/proposal-links`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error creating proposal share link:'
    )
  }

  // Alias supporting either (rfqId, data) or (data, rfqId)
  static async addProposal(rfqIdOrData, dataOrRfqId = {}) {
    const isFirstArgPayload = typeof rfqIdOrData === 'object' && rfqIdOrData !== null
    const rfqId = isFirstArgPayload ? dataOrRfqId : rfqIdOrData
    const data = isFirstArgPayload ? rfqIdOrData : dataOrRfqId
    return RFQService.createProposalLink(rfqId, data)
  }

  // GET /rfq/{rfqId}/proposal-links - List proposal share links for an RFQ
  static async getProposalLinks(rfqId) {
    return RFQService._request(
      api.get(`rfq/${encodeURIComponent(rfqId)}/proposal-links`),
      'Error fetching proposal share links:'
    )
  }

  // GET /public/proposals/{token} - Public proposal preview metadata
  static async getPublicProposal(token) {
    return RFQService._request(
      api.get(`public/proposals/${encodeURIComponent(token)}`),
      'Error fetching public proposal preview:'
    )
  }

  // GET /public/proposals/{token}/file - Stream proposal file inline
  static async viewPublicProposalFile(token) {
    return RFQService._request(
      api.get(`public/proposals/${encodeURIComponent(token)}/file`, {
        responseType: 'blob'
      }),
      'Error streaming public proposal file:'
    )
  }

  // GET /public/proposals/{token}/download - Download proposal file
  static async downloadPublicProposalFile(token) {
    return RFQService._request(
      api.get(`public/proposals/${encodeURIComponent(token)}/download`, {
        responseType: 'blob'
      }),
      'Error downloading public proposal file:'
    )
  }

  // POST /public/proposals/{token}/sign - Digitally sign proposal
  static async signPublicProposal(token, data = {}) {
    return RFQService._request(
      api.post(`public/proposals/${encodeURIComponent(token)}/sign`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error signing public proposal:'
    )
  }

  // POST /public/proposals/{token}/verify-signer - Verify viewer signing authorization
  static async verifyPublicProposalSigner(token, data = {}) {
    return RFQService._request(
      api.post(`public/proposals/${encodeURIComponent(token)}/verify-signer`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error verifying public proposal signer:'
    )
  }

  // POST /public/proposals/{token}/decline - Decline proposal
  static async declinePublicProposal(token, data = {}) {
    return RFQService._request(
      api.post(`public/proposals/${encodeURIComponent(token)}/decline`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error declining public proposal:'
    )
  }

  // POST /public/proposals/{token}/permission-tickets - Request signing permission
  static async requestProposalSigningPermission(token, data = {}) {
    return RFQService._request(
      api.post(`public/proposals/${encodeURIComponent(token)}/permission-tickets`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error requesting proposal signing permission:'
    )
  }

  // GET /permission-tickets - List signing permission tickets for internal review
  static async getProposalPermissionTickets(params = {}) {
    return RFQService._request(
      api.get('permission-tickets', { params }),
      'Error fetching proposal signing permission tickets:'
    )
  }

  // PATCH /permission-tickets/{ticketId} - Approve or reject a signing permission ticket
  static async reviewProposalPermissionTicket(ticketId, data = {}) {
    return RFQService._request(
      api.patch(`permission-tickets/${encodeURIComponent(ticketId)}`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error reviewing proposal signing permission ticket:'
    )
  }

  // GET /rfq/{rfqId}/proposal-links - List proposal share links for an RFQ
  static async getProposalLinks(rfqId) {
    return RFQService._request(
      api.get(`rfq/${encodeURIComponent(rfqId)}/proposal-links`),
      'Error fetching proposal share links:'
    )
  }

  // GET /public/proposals/{token} - Public proposal preview metadata
  static async getPublicProposal(token) {
    return RFQService._request(
      api.get(`public/proposals/${encodeURIComponent(token)}`),
      'Error fetching public proposal preview:'
    )
  }

  // GET /public/proposals/{token}/file - Stream proposal file inline
  static async viewPublicProposalFile(token) {
    return RFQService._request(
      api.get(`public/proposals/${encodeURIComponent(token)}/file`, {
        responseType: 'blob'
      }),
      'Error streaming public proposal file:'
    )
  }

  // GET /public/proposals/{token}/download - Download proposal file
  static async downloadPublicProposalFile(token) {
    return RFQService._request(
      api.get(`public/proposals/${encodeURIComponent(token)}/download`, {
        responseType: 'blob'
      }),
      'Error downloading public proposal file:'
    )
  }

  // POST /public/proposals/{token}/sign - Digitally sign proposal
  static async signPublicProposal(token, data = {}) {
    return RFQService._request(
      api.post(`public/proposals/${encodeURIComponent(token)}/sign`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error signing public proposal:'
    )
  }

  // POST /public/proposals/{token}/decline - Decline proposal
  static async declinePublicProposal(token, data = {}) {
    return RFQService._request(
      api.post(`public/proposals/${encodeURIComponent(token)}/decline`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error declining public proposal:'
    )
  }

  // POST /public/proposals/{token}/permission-tickets - Request signing permission
  static async requestProposalSigningPermission(token, data = {}) {
    return RFQService._request(
      api.post(`public/proposals/${encodeURIComponent(token)}/permission-tickets`, data, {
        headers: {
          'Content-Type': 'application/json'
        }
      }),
      'Error requesting proposal signing permission:'
    )
  }
}

export default RFQService
