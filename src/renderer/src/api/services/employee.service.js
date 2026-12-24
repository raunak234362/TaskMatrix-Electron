import api from '../api'

const token = sessionStorage.getItem('token')

class EmployeeService {
  static async _request(promise, errorMessage) {
    try {
      const response = await promise
      return response?.data
    } catch (error) {
      console.error(errorMessage, error)
      throw error
    }
  }

  //Get Logged-In User Detail
  static async GetUserByToken() {
    try {
      const response = await api.get(`user/me`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      })
      console.log('Signed In User detail-', response)
      return response.data
    } catch (error) {
      console.log('Error while fetching logged-in user Detail', error)
    }
  }

  //Add New Employee (POST /employee)
  static async AddEmployee(employeeData) {
    try {
      if (employeeData instanceof FormData) {
        const response = await api.post(`employee`, employeeData, {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        })
        console.log(response)
        return response?.data
      }

      const rawUser = employeeData?.username || employeeData?.email || ''
      const payload = {
        ...employeeData,
        username: String(rawUser).trim().toUpperCase()
      }
      const response = await api.post(`employee`, payload, {
        headers: {
          'Content-Type': 'application/json'
        }
      })
      console.log(response)
      return response?.data
    } catch (error) {
      console.log('Error while adding New User', error)
      throw error
    }
  }

  // fetch all the users-
  static async FetchAllUsers() {
    try {
      const response = await api.get(`user/getAllUsers`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      })
      console.log(response)
      return response.data
    } catch (error) {
      console.log('Error fetching all users', error)
    }
  }

  //Fetch All Employee
  static async FetchAllEmployee() {
    try {
      const response = await api.get(`employee`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      })
      console.log(response)
      return response.data
    } catch (error) {
      console.log('Error fetching all Employee', error)
    }
  }

  //Fetch Employee by ROLE
  static async FetchEmployeeByRole(role) {
    try {
      const response = await api.get(`employee/role/${role}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      })
      console.log(response)
      return response.data
    } catch (error) {
      console.log('Error fetching all Employee', error)
    }
  }

  //
  static async FetchManagementUser() {
    try {
      const response = await api.get(`user/management-users`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      })
      console.log(response)
      return response.data
    } catch (error) {
      console.log('Error fetching management user', error)
    }
  }

  // Fetch Employee by ID
  static async FetchEmployeeByID(id) {
    try {
      const response = await api.get(`employee/${id}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      })
      console.log(response)
      return response.data
    } catch (error) {
      console.log('Error fetching Employee by ID', error)
    }
  }

  //Edit Employee By ID
  static async EditEmployeeByID(id, data) {
    try {
      const rawUser = data?.username || data?.email || ''
      const payload = {
        ...data,
        username: String(rawUser).trim().toUpperCase()
      }
      const response = await api.put(`employee/update/${id}`, payload, {
        headers: {
          'Content-Type': 'application/json'
        }
      })
      console.log(response)
      return response.data
    } catch (error) {
      console.log('Error updating Employee by ID', error)
      throw error
    }
  }

  //delete employee by id
  static async DeleteEmployeeByID(id, data = {}) {
    try {
      const response = await api.delete(`employee/id/${id}`, {
        data: data,
        headers: {
          'Content-Type': 'application/json'
        }
      })
      console.log(response)
      return response.data
    } catch (error) {
      console.log('Error deleting Employee by ID', error)
      throw error
    }
  }

  // Get User Stats
  static async getUsersStats(userId) {
    return EmployeeService._request(
      api.get(`task/user/stats/${userId}`),
      `Error fetching stats for user ${userId}:`
    )
  }

  // ── Profile ────────────────────────────────────────────────────────────────

  // GET /employee/{userId}/profile
  static async GetEmployeeProfile(userId) {
    return EmployeeService._request(
      api.get(`employee/${userId}/profile`),
      `Error fetching employee profile for ${userId}:`
    )
  }

  // PUT /employee/{userId}/profile
  static async UpsertEmployeeProfile(userId, data) {
    return EmployeeService._request(
      api.put(`employee/${(userId)}/profile`, data, {
        headers: { 'Content-Type': 'application/json' }
      }),
      `Error upserting employee profile for ${userId}:`
    )
  }

  // ── Qualifications ─────────────────────────────────────────────────────────

  // GET /employee/{userId}/qualifications
  static async GetEmployeeQualifications(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/qualifications`),
      `Error fetching qualifications for ${userId}:`
    )
  }

  // POST /employee/{userId}/qualifications
  static async AddEmployeeQualification(userId, data) {
    return EmployeeService._request(
      api.post(`employee/${encodeURIComponent(userId)}/qualifications`, data, {
        headers: { 'Content-Type': 'application/json' }
      }),
      `Error adding qualification for ${userId}:`
    )
  }

  // PUT /employee/{userId}/qualifications/{qualificationId}
  static async UpdateEmployeeQualification(userId, qualificationId, data) {
    return EmployeeService._request(
      api.put(
        `employee/${encodeURIComponent(userId)}/qualifications/${encodeURIComponent(qualificationId)}`,
        data,
        { headers: { 'Content-Type': 'application/json' } }
      ),
      `Error updating qualification ${qualificationId} for ${userId}:`
    )
  }

  // DELETE /employee/{userId}/qualifications/{qualificationId}
  static async DeleteEmployeeQualification(userId, qualificationId) {
    return EmployeeService._request(
      api.delete(
        `employee/${encodeURIComponent(userId)}/qualifications/${encodeURIComponent(qualificationId)}`
      ),
      `Error deleting qualification ${qualificationId} for ${userId}:`
    )
  }

  // ── Probation History ──────────────────────────────────────────────────────

  // GET /employee/{userId}/probation
  static async GetEmployeeProbationHistory(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/probation`),
      `Error fetching probation history for ${userId}:`
    )
  }

  // POST /employee/{userId}/probation
  static async RecordEmployeeProbationEvent(userId, data) {
    return EmployeeService._request(
      api.post(`employee/${encodeURIComponent(userId)}/probation`, data, {
        headers: { 'Content-Type': 'application/json' }
      }),
      `Error recording probation event for ${userId}:`
    )
  }

  // ── Family Members ─────────────────────────────────────────────────────────

  // GET /employee/{userId}/family
  static async GetEmployeeFamilyMembers(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/family`),
      `Error fetching family members for ${userId}:`
    )
  }

  // POST /employee/{userId}/family
  static async AddEmployeeFamilyMember(userId, data) {
    return EmployeeService._request(
      api.post(`employee/${encodeURIComponent(userId)}/family`, data, {
        headers: { 'Content-Type': 'application/json' }
      }),
      `Error adding family member for ${userId}:`
    )
  }

  // PUT /employee/{userId}/family/{memberId}
  static async UpdateEmployeeFamilyMember(userId, memberId, data) {
    return EmployeeService._request(
      api.put(
        `employee/${encodeURIComponent(userId)}/family/${encodeURIComponent(memberId)}`,
        data,
        { headers: { 'Content-Type': 'application/json' } }
      ),
      `Error updating family member ${memberId} for ${userId}:`
    )
  }

  // DELETE /employee/{userId}/family/{memberId}
  static async DeleteEmployeeFamilyMember(userId, memberId) {
    return EmployeeService._request(
      api.delete(
        `employee/${encodeURIComponent(userId)}/family/${encodeURIComponent(memberId)}`
      ),
      `Error deleting family member ${memberId} for ${userId}:`
    )
  }

  // ── Statutory Info ─────────────────────────────────────────────────────────

  // GET /employee/{userId}/statutory
  static async GetEmployeeStatutory(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/statutory`),
      `Error fetching statutory info for ${userId}:`
    )
  }

  // PUT /employee/{userId}/statutory
  static async UpsertEmployeeStatutory(userId, data) {
    return EmployeeService._request(
      api.put(`employee/${encodeURIComponent(userId)}/statutory`, data, {
        headers: { 'Content-Type': 'application/json' }
      }),
      `Error upserting statutory info for ${userId}:`
    )
  }

  // GET /employee/{userId}/statutory/reveal
  static async RevealEmployeeStatutory(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/statutory/reveal`),
      `Error revealing statutory info for ${userId}:`
    )
  }

  // ── Bank Details ───────────────────────────────────────────────────────────

  // GET /employee/{userId}/bank
  static async GetEmployeeBankDetails(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/bank`),
      `Error fetching bank details for ${userId}:`
    )
  }

  // POST /employee/{userId}/bank
  static async AddEmployeeBankDetail(userId, data) {
    return EmployeeService._request(
      api.post(`employee/${encodeURIComponent(userId)}/bank`, data, {
        headers: { 'Content-Type': 'application/json' }
      }),
      `Error adding bank detail for ${userId}:`
    )
  }

  // PUT /employee/{userId}/bank/{bankId}
  static async UpdateEmployeeBankDetail(userId, bankId, data) {
    return EmployeeService._request(
      api.put(
        `employee/${encodeURIComponent(userId)}/bank/${encodeURIComponent(bankId)}`,
        data,
        { headers: { 'Content-Type': 'application/json' } }
      ),
      `Error updating bank detail ${bankId} for ${userId}:`
    )
  }

  // DELETE /employee/{userId}/bank/{bankId}
  static async DeleteEmployeeBankDetail(userId, bankId) {
    return EmployeeService._request(
      api.delete(
        `employee/${encodeURIComponent(userId)}/bank/${encodeURIComponent(bankId)}`
      ),
      `Error deleting bank detail ${bankId} for ${userId}:`
    )
  }

  // GET /employee/{userId}/bank/{bankId}/reveal
  static async RevealEmployeeBankAccount(userId, bankId) {
    return EmployeeService._request(
      api.get(
        `employee/${encodeURIComponent(userId)}/bank/${encodeURIComponent(bankId)}/reveal`
      ),
      `Error revealing bank account ${bankId} for ${userId}:`
    )
  }

  // ── Salary Structures ──────────────────────────────────────────────────────

  // GET /employee/{userId}/salary
  static async GetEmployeeSalaryStructures(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/salary`),
      `Error fetching salary structures for ${userId}:`
    )
  }

  // POST /employee/{userId}/salary
  static async CreateEmployeeSalaryRevision(userId, data) {
    return EmployeeService._request(
      api.post(`employee/${encodeURIComponent(userId)}/salary`, data, {
        headers: { 'Content-Type': 'application/json' }
      }),
      `Error creating salary revision for ${userId}:`
    )
  }

  // ── Documents ──────────────────────────────────────────────────────────────

  // POST /employee/{userId}/documents
  static async UploadEmployeeDocument(userId, data) {
    let formData = data
    if (!(data instanceof FormData)) {
      formData = new FormData()
      Object.entries(data || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, value)
        }
      })
    }
    return EmployeeService._request(
      api.post(`employee/${encodeURIComponent(userId)}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      }),
      `Error uploading document for ${userId}:`
    )
  }

  // GET /employee/{userId}/documents
  static async GetEmployeeDocuments(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/documents`),
      `Error fetching documents for ${userId}:`
    )
  }

  // GET /employee/{userId}/documents/{documentId}/file
  static async StreamEmployeeDocument(userId, documentId) {
    return EmployeeService._request(
      api.get(
        `employee/${encodeURIComponent(userId)}/documents/${encodeURIComponent(documentId)}/file`,
        { responseType: 'blob' }
      ),
      `Error streaming document ${documentId} for ${userId}:`
    )
  }

  // GET /employee/{userId}/documents/{documentId}/download
  static async DownloadEmployeeDocument(userId, documentId) {
    return EmployeeService._request(
      api.get(
        `employee/${encodeURIComponent(userId)}/documents/${encodeURIComponent(documentId)}/download`,
        { responseType: 'blob' }
      ),
      `Error downloading document ${documentId} for ${userId}:`
    )
  }

  // DELETE /employee/{userId}/documents/{documentId}
  static async DeleteEmployeeDocument(userId, documentId) {
    return EmployeeService._request(
      api.delete(
        `employee/${encodeURIComponent(userId)}/documents/${encodeURIComponent(documentId)}`
      ),
      `Error deleting document ${documentId} for ${userId}:`
    )
  }

  // ── Onboarding Status ──────────────────────────────────────────────────────

  // GET /employee/{userId}/onboarding-status
  static async GetEmployeeOnboardingStatus(userId) {
    return EmployeeService._request(
      api.get(`employee/${encodeURIComponent(userId)}/onboarding-status`),
      `Error fetching onboarding status for ${userId}:`
    )
  }
}

export default EmployeeService
