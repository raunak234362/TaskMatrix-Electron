import { useCallback, useEffect, useState } from 'react'
import { Check, RefreshCw, Search, X } from 'lucide-react'
import { toast } from 'react-toastify'
import Service from '../../api/Service'

const getTicketPayload = (response) => response?.data || response

const getTicketList = (response) => {
  const payload = getTicketPayload(response)
  if (Array.isArray(payload)) return payload
  const tickets = payload?.tickets || payload?.items || payload?.results || payload?.data || []
  return Array.isArray(tickets) ? tickets : []
}

const getTicketId = (ticket) => ticket.ticketId || ticket.id || ticket._id

const getRequesterName = (ticket) =>
  [ticket.firstName, ticket.middleName, ticket.lastName].filter(Boolean).join(' ') ||
  ticket.requesterName ||
  ticket.name ||
  '—'

const ProposalPermissionTickets = () => {
  const [tickets, setTickets] = useState([])
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [status, setStatus] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [rfqIdInput, setRfqIdInput] = useState('')
  const [rfqId, setRfqId] = useState('')
  const [loading, setLoading] = useState(true)
  const [review, setReview] = useState(null)
  const [reviewNotes, setReviewNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [totalPages, setTotalPages] = useState(1)

  const fetchTickets = useCallback(async () => {
    setLoading(true)
    try {
      const response = await Service.getProposalPermissionTickets({
        page,
        limit,
        status: status || undefined,
        rfqId: rfqId || undefined,
        search: search || undefined
      })
      setTickets(getTicketList(response))
      const payload = getTicketPayload(response)
      const pagination = payload?.pagination || response?.pagination || {}
      setTotalPages(Math.max(1, Number(pagination.totalPages || pagination.pages || 1)))
    } catch (error) {
      console.error('Could not fetch proposal permission tickets:', error)
      toast.error(error?.response?.data?.message || 'Could not load permission tickets.')
      setTickets([])
    } finally {
      setLoading(false)
    }
  }, [limit, page, rfqId, search, status])

  useEffect(() => {
    fetchTickets()
  }, [fetchTickets])

  const submitReview = async (event) => {
    event.preventDefault()
    if (!review || !reviewNotes.trim()) return
    setSubmitting(true)
    try {
      await Service.reviewProposalPermissionTicket(getTicketId(review.ticket), {
        status: review.status,
        reviewNotes: reviewNotes.trim()
      })
      toast.success(`Permission ticket ${review.status.toLowerCase()}.`)
      setReview(null)
      setReviewNotes('')
      await fetchTickets()
    } catch (error) {
      console.error('Could not review proposal permission ticket:', error)
      toast.error(error?.response?.data?.message || 'Could not update the permission ticket.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSearch = (event) => {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
    setRfqId(rfqIdInput.trim())
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-green-700">
            RFQ approvals
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Proposal permission tickets</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review requests from recipients who need approval to sign a proposal.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchTickets}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </header>

      <form
        onSubmit={handleSearch}
        className="flex flex-wrap gap-3 rounded-xl bg-white p-4 shadow-sm"
      >
        <label className="min-w-[170px] flex-1 text-xs font-semibold uppercase text-slate-600">
          Search
          <div className="mt-1 flex">
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Name, email, company, or RFQ"
              className="min-w-0 flex-1 rounded-l-md border border-slate-300 px-3 py-2 text-sm font-normal normal-case outline-none focus:border-green-600"
            />
            <button
              type="submit"
              className="rounded-r-md bg-slate-900 px-3 text-white"
              aria-label="Search tickets"
            >
              <Search size={16} />
            </button>
          </div>
        </label>
        <label className="w-full text-xs font-semibold uppercase text-slate-600 sm:w-44">
          Status
          <select
            value={status}
            onChange={(event) => {
              setPage(1)
              setStatus(event.target.value)
            }}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case"
          >
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
        <label className="w-full text-xs font-semibold uppercase text-slate-600 sm:w-48">
          RFQ ID
          <input
            value={rfqIdInput}
            onChange={(event) => setRfqIdInput(event.target.value)}
            placeholder="Optional RFQ ID"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal normal-case outline-none focus:border-green-600"
          />
        </label>
        <label className="w-full text-xs font-semibold uppercase text-slate-600 sm:w-32">
          Per page
          <select
            value={limit}
            onChange={(event) => {
              setPage(1)
              setLimit(Number(event.target.value))
            }}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case"
          >
            {[10, 25, 50].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </form>

      <div className="overflow-hidden rounded-xl bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Requester</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">RFQ / Proposal</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-4 py-12 text-center text-slate-500">
                    Loading permission tickets…
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-4 py-12 text-center text-slate-500">
                    No permission tickets found.
                  </td>
                </tr>
              ) : (
                tickets.map((ticket) => {
                  const ticketStatus = String(ticket.status || 'OPEN').toUpperCase()
                  return (
                    <tr key={getTicketId(ticket)} className="align-top hover:bg-slate-50">
                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-900">{getRequesterName(ticket)}</p>
                        <p className="mt-1 text-xs text-slate-500">{ticket.designation || '—'}</p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium">{ticket.company || ticket.fabName || '—'}</p>
                        {ticket.fabName && ticket.company && (
                          <p className="mt-1 text-xs text-slate-500">{ticket.fabName}</p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <p>{ticket.email || '—'}</p>
                        <p className="mt-1 text-xs text-slate-500">{ticket.phone || '—'}</p>
                      </td>
                      <td className="px-4 py-4">
                        <p>
                          {ticket.rfq?.projectName || ticket.projectName || ticket.rfqId || '—'}
                        </p>
                        <p className="mt-1 max-w-xs truncate text-xs text-slate-500">
                          {ticket.remarks || ticket.reason || ''}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {ticket.createdAt || ticket.created_at
                          ? new Date(ticket.createdAt || ticket.created_at).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })
                          : '—'}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${ticketStatus === 'OPEN' ? 'bg-amber-100 text-amber-800' : ticketStatus === 'APPROVED' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}
                        >
                          {ticketStatus}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {ticketStatus === 'OPEN' ? (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setReview({ ticket, status: 'APPROVED' })
                                setReviewNotes('')
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-green-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-800"
                            >
                              <Check size={14} /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReview({ ticket, status: 'REJECTED' })
                                setReviewNotes('')
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-red-300 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                            >
                              <X size={14} /> Reject
                            </button>
                          </div>
                        ) : (
                          <p className="text-right text-xs text-slate-500">
                            {ticket.reviewNotes || 'Reviewed'}
                          </p>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
          <span className="text-slate-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-md border border-slate-300 px-3 py-1.5 font-medium disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-md border border-slate-300 px-3 py-1.5 font-medium disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {review && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={submitReview}
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold">
              {review.status === 'APPROVED'
                ? 'Approve permission request'
                : 'Reject permission request'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {getRequesterName(review.ticket)} · {review.ticket.email || 'No email'}
            </p>
            <label className="mt-4 block text-sm font-semibold">
              Review notes
              <textarea
                required
                rows={4}
                value={reviewNotes}
                onChange={(event) => setReviewNotes(event.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 p-3 text-sm outline-none focus:border-green-600"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReview(null)}
                disabled={submitting}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`rounded-md px-4 py-2 text-sm font-bold text-white disabled:opacity-60 ${review.status === 'APPROVED' ? 'bg-green-700' : 'bg-red-700'}`}
              >
                {submitting ? 'Saving…' : `Confirm ${review.status.toLowerCase()}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default ProposalPermissionTickets
