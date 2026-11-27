'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { BadgeCheck, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsDown, ChevronsLeft, ChevronsRight, CircleX, CloudDownload, Download, ExternalLink, Eye, FileSpreadsheet, Link2, Save, ScanEye, Sheet, Trash2 } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { ShareLinkModal } from './ShareLinkModal'
import { isOrderStatusOverdue, ORDER_STATUS_LABELS, ORDER_STATUS_OPTIONS, ORDER_STATUS_STYLES } from '@/lib/orderStatus'
import { ORDER_NOTE_MAX_LENGTH } from '@/lib/orderActivity'
import HScroll from '@/components/ui/HScroll'
import { describeListFilters, labListHref, LIST_FILTER_KEYS, type LabListFilters } from '@/lib/overview/links'

interface OrderRow {
  id: number
  orderNo: string
  dentist: string
  patientName: string
  status: string
  statusUpdatedAt: string
  notes: string | null
  createdAt: string
  hasUnreadMessage: boolean
}

const STATUS_FILTER_OPTIONS = [...ORDER_STATUS_OPTIONS, { value: 'overdue', label: 'Overdue' }] as const

export function SubmissionsTable({ canUpdateStatus, canEditNotes, canDelete, initialStatuses = [], initialFilters = {} }: { canUpdateStatus: boolean; canEditNotes: boolean; canDelete: boolean; initialStatuses?: string[]; initialFilters?: Omit<LabListFilters, 'status'> }) {
  // Overview links add a created-date range and doctor / sales / country filters (?createdFrom=…&salesId=…).
  const [linkFilters, setLinkFilters] = useState(initialFilters)
  const linkChips = describeListFilters(linkFilters)
  const clearLinkFilters = () => {
    const url = new URL(window.location.href)
    for (const key of LIST_FILTER_KEYS) if (key !== 'status') url.searchParams.delete(key)
    window.history.replaceState(null, '', url)
    setLinkFilters({})
    setPage(1)
  }
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [search, setSearch] = useState('')
  const [statuses, setStatuses] = useState<string[]>(initialStatuses)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState('createdAt')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [shareOrderId, setShareOrderId] = useState<number | null>(null)
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null)
  const [deletingOrderId, setDeletingOrderId] = useState<number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({})
  const [savingNoteOrderId, setSavingNoteOrderId] = useState<number | null>(null)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({
      page: String(page),
      limit: '20',
      sortBy,
      sortDir,
    })
    statuses.forEach((status) => params.append('status', status))
    if (search) params.set('search', search)
    new URLSearchParams(labListHref('', linkFilters).replace(/^\?/, '')).forEach((value, key) => params.set(key, value))

    const res = await fetch(`/api/admin/orders?${params}`)
    const data = await res.json()
    setOrders(data.orders ?? [])
    setTotalPages(data.pagination?.totalPages ?? 1)
    setLoading(false)
  }, [page, statuses, search, sortBy, sortDir, linkFilters])

  useEffect(() => {
    const t = setTimeout(fetchOrders, search ? 300 : 0)
    return () => clearTimeout(t)
  }, [fetchOrders, search])

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(col)
      setSortDir('desc')
    }
    setPage(1)
  }

  const updateOrderStatus = async (orderId: number, nextStatus: string) => {
    if (!canUpdateStatus) return
    const previousOrders = orders
    setActionError(null)
    setUpdatingOrderId(orderId)
    setOrders((current) =>
      current.map((order) =>
        order.id === orderId ? { ...order, status: nextStatus, statusUpdatedAt: new Date().toISOString() } : order,
      ),
    )

    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error ?? 'Failed to update status')
      setOrders((current) => current.map((order) => order.id === orderId
        ? { ...order, statusUpdatedAt: data.order?.statusUpdatedAt ?? order.statusUpdatedAt }
        : order))
    } catch (error) {
      setOrders(previousOrders)
      setActionError(error instanceof Error ? error.message : 'Failed to update status')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  const deleteOrder = async (order: OrderRow) => {
    if (!canDelete) return
    if (!confirm(`Delete order ${order.orderNo}? This cannot be undone.`)) return

    setActionError(null)
    setDeletingOrderId(order.id)

    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'DELETE',
      })
      const data = await res.json().catch(() => null) as { error?: string } | null
      if (!res.ok || data?.error) throw new Error(data?.error ?? 'Failed to delete order')

      setOrders((current) => current.filter((row) => row.id !== order.id))
      if (orders.length === 1 && page > 1) {
        setPage((current) => current - 1)
      } else {
        fetchOrders()
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Failed to delete order')
    } finally {
      setDeletingOrderId(null)
    }
  }

  const saveNote = async (order: OrderRow) => {
    if (!canEditNotes) return
    const notes = noteDrafts[order.id] ?? order.notes ?? ''
    setActionError(null)
    setSavingNoteOrderId(order.id)
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error ?? 'Failed to save note')
      setOrders((current) => current.map((row) => row.id === order.id ? { ...row, notes: data.order?.notes ?? null } : row))
      setNoteDrafts((current) => {
        const next = { ...current }
        delete next[order.id]
        return next
      })
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Failed to save note')
    } finally {
      setSavingNoteOrderId(null)
    }
  }

  const downloadZip = (id: number, orderNo: string) => {
    window.location.href = `/api/admin/orders/${id}/download`
  }

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-AU', { day: '2-digit', month: '2-digit', year: 'numeric' })

  const exportSubmissions = () => {
    const params = new URLSearchParams({ sortBy, sortDir })
    statuses.forEach((status) => params.append('status', status))
    if (search) params.set('search', search)
    window.location.href = `/api/admin/orders/export?${params}`
  }

  const toggleStatusFilter = (status: string) => {
    setStatuses((current) => current.includes(status)
      ? current.filter((value) => value !== status)
      : [...current, status])
    setPage(1)
  }

  const statusFilterLabel = statuses.length === 0
    ? 'All statuses'
    : statuses.length === 1
      ? STATUS_FILTER_OPTIONS.find((option) => option.value === statuses[0])?.label ?? '1 status'
      : `${statuses.length} statuses`

  const statusFilter = (
                  <details className="group relative w-full min-w-36 normal-case">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded border border-border bg-surface px-2 py-1 text-xs font-medium text-text outline-none focus:ring-2 focus:ring-text/10 [&::-webkit-details-marker]:hidden">
                      <span className="truncate">{statusFilterLabel}</span>
                      <MorphIcon icon={ChevronDown} hoverIcon={ChevronsDown} className="h-3.5 w-3.5 shrink-0" />
                    </summary>
                    <div className="absolute left-0 top-full z-30 mt-1 w-52 rounded-card border border-border bg-surface p-1.5 text-xs font-normal text-text">
                      <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 hover:bg-bg">
                        <input type="checkbox" checked={statuses.length === 0} onChange={() => { setStatuses([]); setPage(1) }} className="sr-only" />
                        <span className={`grid h-4 w-4 place-items-center rounded border ${statuses.length === 0 ? 'border-text bg-text text-white' : 'border-border'}`}>
                          {statuses.length === 0 && <MorphIcon icon={Check} className="h-3 w-3" />}
                        </span>
                        All statuses
                      </label>
                      <div className="my-1 border-t border-border" />
                      {STATUS_FILTER_OPTIONS.map((option) => {
                        const checked = statuses.includes(option.value)
                        return (
                          <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 hover:bg-bg">
                            <input type="checkbox" checked={checked} onChange={() => toggleStatusFilter(option.value)} className="sr-only" />
                            <span className={`grid h-4 w-4 place-items-center rounded border ${checked ? 'border-text bg-text text-white' : 'border-border'}`}>
                              {checked && <MorphIcon icon={Check} className="h-3 w-3" />}
                            </span>
                            {option.label}
                          </label>
                        )
                      })}
                    </div>
                  </details>
  )

  const SortHeader = ({ col, label }: { col: string; label: string }) => (
    <th
      className="cursor-pointer px-4 py-3 text-left text-xs font-semibold uppercase text-text-muted hover:text-text"
      onClick={() => toggleSort(col)}
    >
      {label} {sortBy === col ? (sortDir === 'asc' ? '↑' : '↓') : ''}
    </th>
  )

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-text">Submissions</h1>
        <div className="flex w-full flex-wrap gap-2 md:w-auto">
          <button type="button" onClick={exportSubmissions} className="inline-flex items-center gap-2 rounded-card border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-700 hover:bg-green-100">
            <MorphIcon icon={FileSpreadsheet} hoverIcon={Sheet} className="h-4 w-4" /> Export Excel
          </button>
          <input
            type="search"
            placeholder="Search order, doctor, patient…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="min-w-0 flex-1 rounded-card border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10 max-md:h-11 md:flex-none"
          />
        </div>
      </div>

      {linkChips.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5" aria-label="Filters from the overview">
          {linkChips.map((chip) => <span key={chip} className="inline-flex h-7 items-center rounded-full border border-text bg-text px-2.5 text-xs font-semibold text-white">{chip}</span>)}
          <button type="button" onClick={clearLinkFilters} className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-semibold text-text-muted hover:bg-bg hover:text-text">Clear<MorphIcon icon={CircleX} className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {actionError && (
        <div role="alert" className="mb-4 rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-bg px-4 py-2 md:hidden">
          <span className="text-xs font-semibold uppercase text-text-muted">Status</span>
          <div className="w-48 text-xs">{statusFilter}</div>
        </div>
        <ul className="divide-y divide-border md:hidden">
          {loading ? <li className="px-4 py-8 text-center text-sm text-text-muted">Loading…</li> : orders.length === 0 ? <li className="px-4 py-8 text-center text-sm text-text-muted">No submissions found</li> : orders.map((order) => (
            <li key={order.id} className={`space-y-2 px-4 py-3 ${isOrderStatusOverdue(order.status, order.statusUpdatedAt) ? 'bg-pink-100' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <Link href={`/admin/submissions/${order.id}`} className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text">{order.patientName}</p>
                  <p className="mt-0.5 inline-flex items-center gap-2 text-xs text-text-muted">{order.orderNo}{order.hasUnreadMessage && <span className="h-2.5 w-2.5 rounded-full bg-red-500" title="New message"><span className="sr-only">New message</span></span>}</p>
                </Link>
                {canUpdateStatus ? (
                  <select value={order.status} disabled={updatingOrderId === order.id} onChange={(e) => updateOrderStatus(order.id, e.target.value)} className={`h-9 max-w-[45%] shrink-0 rounded-full border px-2.5 text-xs font-medium outline-none disabled:opacity-60 ${ORDER_STATUS_STYLES[order.status] ?? 'border-gray-200 bg-gray-100 text-gray-700'}`} aria-label={`Update status for order ${order.orderNo}`}>
                    {ORDER_STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                ) : (
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${ORDER_STATUS_STYLES[order.status] ?? 'border-gray-200 bg-gray-100 text-gray-700'}`}>{ORDER_STATUS_LABELS[order.status] ?? order.status}</span>
                )}
              </div>
              <p className="text-xs text-text-muted">{order.dentist} · Submitted {formatDate(order.createdAt)} · Updated {formatDate(order.statusUpdatedAt)}</p>
              {order.notes && <p className="line-clamp-2 text-xs text-text">Note: {order.notes}</p>}
              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/submissions/${order.id}`} className="inline-flex h-11 items-center gap-1.5 rounded-card bg-text px-4 text-xs font-semibold text-white hover:bg-neutral-700"><MorphIcon icon={Eye} hoverIcon={ScanEye} className="h-3.5 w-3.5" />View</Link>
                <button type="button" onClick={() => downloadZip(order.id, order.orderNo)} className="inline-flex h-11 items-center gap-1.5 rounded-card border border-border px-3 text-xs font-medium text-text"><MorphIcon icon={Download} hoverIcon={CloudDownload} className="h-3.5 w-3.5" />ZIP</button>
                <button type="button" onClick={() => setShareOrderId(order.id)} className="inline-flex h-11 items-center gap-1.5 rounded-card border border-border px-3 text-xs font-medium text-text"><MorphIcon icon={Link2} hoverIcon={ExternalLink} className="h-3.5 w-3.5" />Link</button>
              </div>
            </li>
          ))}
        </ul>
        <HScroll className="hidden md:block">
          <table className="w-full min-w-[1160px]">
            <thead className="border-b border-border bg-bg">
              <tr>
                <SortHeader col="orderNo" label="Order ID" />
                <SortHeader col="dentist" label="Doctor Name" />
                <SortHeader col="patientName" label="Patient Name" />
                <th className="relative px-4 py-2 text-left text-xs font-semibold uppercase text-text-muted">
                  {statusFilter}
                </th>
                <SortHeader col="statusUpdatedAt" label="Update Time" />
                <SortHeader col="createdAt" label="Submitted" />
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-text-muted">Notes</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-text-muted">Download</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-text-muted">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-text-muted">
                    Loading…
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-text-muted">
                    No submissions found
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className={`border-b border-border last:border-0 ${isOrderStatusOverdue(order.status, order.statusUpdatedAt) ? 'bg-pink-100 hover:bg-pink-200/70' : 'hover:bg-bg/50'}`}>
                    <td className="px-4 py-3 text-sm font-medium text-text"><span className="inline-flex items-center gap-2">{order.orderNo}{order.hasUnreadMessage && <span className="h-2.5 w-2.5 rounded-full bg-red-500" title="New message"><span className="sr-only">New message</span></span>}</span></td>
                    <td className="px-4 py-3 text-sm text-text">{order.dentist}</td>
                    <td className="px-4 py-3 text-sm text-text">{order.patientName}</td>
                    <td className="px-4 py-3">
                      {canUpdateStatus ? (
                        <select
                          value={order.status}
                          disabled={updatingOrderId === order.id}
                          onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium outline-none transition-opacity focus:ring-2 focus:ring-text/10 disabled:cursor-wait disabled:opacity-60 ${
                            ORDER_STATUS_STYLES[order.status] ?? 'border-gray-200 bg-gray-100 text-gray-700'
                          }`}
                          aria-label={`Update status for order ${order.orderNo}`}
                          title="Click to update status"
                        >
                          {ORDER_STATUS_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${ORDER_STATUS_STYLES[order.status] ?? 'border-gray-200 bg-gray-100 text-gray-700'}`}>
                          {ORDER_STATUS_LABELS[order.status] ?? order.status}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-muted">{formatDate(order.statusUpdatedAt)}</td>
                    <td className="px-4 py-3 text-sm text-text-muted">{formatDate(order.createdAt)}</td>
                    <td className="w-52 px-4 py-3">
                      {canEditNotes ? (
                        <form onSubmit={(event) => { event.preventDefault(); saveNote(order) }} className="flex items-center gap-1">
                          <input
                            type="text"
                            value={noteDrafts[order.id] ?? order.notes ?? ''}
                            maxLength={ORDER_NOTE_MAX_LENGTH}
                            onChange={(event) => setNoteDrafts((current) => ({ ...current, [order.id]: event.target.value }))}
                            placeholder="Add note"
                            aria-label={`Notes for order ${order.orderNo}`}
                            className="min-w-0 flex-1 rounded border border-border bg-surface px-2 py-1 text-xs text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10"
                          />
                          <button
                            type="submit"
                            disabled={savingNoteOrderId === order.id || (noteDrafts[order.id] ?? order.notes ?? '').trim() === (order.notes ?? '')}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded text-text hover:bg-bg disabled:pointer-events-none disabled:opacity-20"
                            title="Save note"
                          >
                            <MorphIcon icon={Save} hoverIcon={BadgeCheck} className="h-3.5 w-3.5" />
                            <span className="sr-only">Save note for order {order.orderNo}</span>
                          </button>
                        </form>
                      ) : (
                        <p className="max-w-52 truncate text-xs text-text-muted" title={order.notes ?? undefined}>{order.notes || '—'}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => downloadZip(order.id, order.orderNo)}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:border-neutral-400 hover:text-text"
                          title="Download ZIP"
                        >
                          <MorphIcon icon={Download} hoverIcon={CloudDownload} className="h-3.5 w-3.5" />
                          ZIP
                        </button>
                        <button
                          type="button"
                          onClick={() => setShareOrderId(order.id)}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:border-accent hover:text-accent"
                          title="Share link"
                        >
                          <MorphIcon icon={Link2} hoverIcon={ExternalLink} className="h-3.5 w-3.5" />
                          Link
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <Link
                          href={`/admin/submissions/${order.id}`}
                          className="inline-flex items-center gap-1 rounded bg-neutral-100 px-2 py-1 text-xs font-medium text-text hover:bg-neutral-200"
                        >
                          <MorphIcon icon={Eye} hoverIcon={ScanEye} className="h-3.5 w-3.5" />
                          View
                        </Link>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deleteOrder(order)}
                            disabled={deletingOrderId === order.id}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                            title="Delete order"
                          >
                            <MorphIcon icon={Trash2} hoverIcon={CircleX} className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </HScroll>

        <div className="flex items-center justify-between border-t border-border px-4 py-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="inline-flex min-h-11 items-center gap-1 rounded border border-border px-3 py-1 text-xs disabled:opacity-40 md:min-h-0"
          >
            <MorphIcon icon={ChevronLeft} hoverIcon={ChevronsLeft} className="h-4 w-4" />
            Previous
          </button>
          <span className="text-xs text-text-muted">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex min-h-11 items-center gap-1 rounded border border-border px-3 py-1 text-xs disabled:opacity-40 md:min-h-0"
          >
            Next
            <MorphIcon icon={ChevronRight} hoverIcon={ChevronsRight} className="h-4 w-4" />
          </button>
        </div>
      </div>

      {shareOrderId !== null && (
        <ShareLinkModal orderId={shareOrderId} onClose={() => setShareOrderId(null)} />
      )}
    </>
  )
}
