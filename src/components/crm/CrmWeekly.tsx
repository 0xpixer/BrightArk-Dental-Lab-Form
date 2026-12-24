'use client'

import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Check, CheckCheck, Pencil, PencilLine, Trash2 } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { crmWeekLabel, crmWeekRange, crmWeekStart } from '@/lib/crm/weeks'
import { CrmApiBase } from './CrmCells'
import { CRM_FIELD_INPUT_CLASS, type CrmWeekly } from './crmTypes'

/** Unsaved text by record and week, so collapsing a row or changing a filter never drops what was typed. */
const unsaved = new Map<number, Record<string, string>>()

/** Weekly updates of one doctor: an editor for one week (this week by default) above the earlier weeks. */
export function CrmWeeklyUpdates({ recordId, initialWeek, onChanged }: { recordId: number; initialWeek: string; onChanged: (updates: CrmWeekly[]) => void }) {
  const apiBase = useContext(CrmApiBase)
  const [updates, setUpdates] = useState<CrmWeekly[] | null>(null)
  const [week, setWeek] = useState(initialWeek)
  const [drafts, setDrafts] = useState<Record<string, string>>(() => unsaved.get(recordId) ?? {})
  useEffect(() => { unsaved.set(recordId, drafts) }, [recordId, drafts])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const editor = useRef<HTMLTextAreaElement>(null)
  const url = `${apiBase}/${recordId}/weekly`

  const load = useCallback(async () => {
    try {
      const response = await fetch(url)
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? 'Could not load the weekly updates')
      setUpdates(payload.updates)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load the weekly updates')
    }
  }, [url])
  useEffect(() => { void load() }, [load])

  const saved = updates?.find((update) => update.weekStart === week)
  const text = drafts[week] ?? saved?.body ?? ''
  const dirty = Boolean(text.trim()) && text.trim() !== (saved?.body ?? '')

  async function send(target: string, init: RequestInit, query = '') {
    setSaving(true)
    setError('')
    try {
      const response = await fetch(`${url}${query}`, init)
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? 'Could not save the update')
      setUpdates(payload.updates)
      setDrafts(({ [target]: _saved, ...rest }) => rest)
      onChanged(payload.updates)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the update')
    } finally {
      setSaving(false)
    }
  }
  function save() {
    if (!dirty || saving) return
    void send(week, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ weekStart: week, body: text.trim() }) })
  }

  const thisWeek = crmWeekStart()
  const choices = [...new Set([thisWeek, crmWeekStart(undefined, -1), week])]
  const history = (updates ?? []).filter((update) => update.weekStart !== week)

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-text">Weekly update</h3>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Week">
          {choices.map((value) => <button key={value} type="button" onClick={() => setWeek(value)} aria-pressed={week === value} className={`h-9 rounded-card border px-3 text-xs font-medium ${week === value ? 'border-text bg-text text-white' : 'border-border bg-surface text-text-muted hover:bg-bg'}`}>{crmWeekLabel(value)}</button>)}
        </div>
      </div>
      <div className="space-y-2">
        <textarea ref={editor} rows={4} maxLength={5000} value={text} disabled={updates === null} aria-label={`Weekly update, ${crmWeekRange(week)}`}
          onChange={(event) => { const { value } = event.target; setDrafts((current) => ({ ...current, [week]: value })) }}
          onKeyDown={(event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); save() } }}
          placeholder={updates === null ? 'Loading…' : 'Progress, blockers, next step…'} className={`${CRM_FIELD_INPUT_CLASS} h-auto py-2 md:h-auto`} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-text-muted">{crmWeekRange(week)}{saved ? ` · ${saved.authorName ?? 'Unknown'}` : updates ? ' · not written yet' : ''}{dirty && <span className="font-medium text-amber-700"> · unsaved</span>}</p>
          <div className="flex gap-2">
            {saved && <button type="button" disabled={saving} onClick={() => { if (window.confirm(`Delete the update for ${crmWeekRange(week)}?`)) void send(week, { method: 'DELETE' }, `?week=${week}`) }} aria-label="Delete this weekly update" className="grid h-11 w-11 place-items-center rounded-card border border-border bg-surface text-text-muted hover:bg-bg disabled:opacity-40 md:h-9 md:w-9"><MorphIcon icon={Trash2} className="h-3.5 w-3.5" /></button>}
            <button type="button" onClick={save} disabled={!dirty || saving} className="inline-flex h-11 items-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40 md:h-9"><MorphIcon icon={Check} hoverIcon={CheckCheck} className="h-4 w-4" />{saving ? 'Saving…' : 'Save update'}</button>
          </div>
        </div>
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      </div>
      {history.length > 0 && <ol className="max-h-80 divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface">
        {history.map((update) => (
          <li key={update.weekStart} className="flex items-start gap-2 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-text-muted"><span className="font-semibold text-text">{crmWeekLabel(update.weekStart)}</span> · {update.authorName ?? 'Unknown'}</p>
              <p className="mt-0.5 whitespace-pre-line break-words text-sm text-text">{update.body}</p>
            </div>
            <button type="button" onClick={() => { setWeek(update.weekStart); editor.current?.focus() }} aria-label={`Edit the update for ${crmWeekRange(update.weekStart)}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-card text-text-muted hover:bg-bg md:h-8 md:w-8"><MorphIcon icon={Pencil} hoverIcon={PencilLine} className="h-3.5 w-3.5" /></button>
          </li>
        ))}
      </ol>}
    </section>
  )
}
