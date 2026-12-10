import { Activity, ArrowUpRight, FlaskConical, Layers3, Plus, X } from 'lucide-react'
import { useState } from 'react'
import type { Summary } from '../types'
import { ago, incidentTitle } from '../format'
import { StatusPill } from './ui'

interface Props {
  items: Summary[]; selected: string | null; onSelect: (id: string) => void
  onStart: (q: string) => void; demo: boolean
  view: 'incidents' | 'evals'; onView: (v: 'incidents' | 'evals') => void
  open: boolean; onClose: () => void
}

export default function Sidebar({ items, selected, onSelect, onStart, demo, view, onView, open, onClose }: Props) {
  const [q, setQ] = useState('')
  const [showEval, setShowEval] = useState(false)
  const evalCount = items.filter((i) => i.id.startsWith('EVAL-')).length
  const shown = showEval ? items : items.filter((i) => !i.id.startsWith('EVAL-'))
  const pending = shown.filter((i) => i.status === 'awaiting_approval').length

  return (
    <aside id="workspace-menu" className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="brand">
        <span className="brand-mark"><Activity size={20} /></span>
        <span><strong>IncidentIQ</strong><small>Incident response</small></span>
        <button className="icon-button mobile-close" onClick={onClose} aria-label="Close menu"><X size={18} /></button>
      </div>

      <nav className="sidebar-nav" aria-label="Workspace">
        <p className="rail-label">Workspace</p>
        <button type="button" aria-current={view === 'incidents' ? 'page' : undefined} onClick={() => onView('incidents')}>
          <Layers3 size={17} /> Incidents
        </button>
        <button type="button" aria-current={view === 'evals' ? 'page' : undefined} onClick={() => onView('evals')}>
          <FlaskConical size={17} /> Quality checks
        </button>
      </nav>

      <div className="incident-queue">
        <div className="queue-heading"><p className="rail-label">Investigations</p><span>{shown.length}</span></div>
        {pending > 0 && <p className="queue-pending">{pending} awaiting a decision</p>}
        <ul>
          {shown.length === 0 && <li className="queue-pending">No investigations yet.</li>}
          {shown.map((i) => (
            <li key={i.id}>
              <button type="button" aria-current={view === 'incidents' && selected === i.id ? 'true' : undefined} onClick={() => onSelect(i.id)}>
                <strong>{incidentTitle(i)}</strong>
                <span className="queue-meta"><StatusPill status={i.status} /><span>{ago(i.created_at)}</span></span>
              </button>
            </li>
          ))}
        </ul>
        {evalCount > 0 && <button className="text-button" onClick={() => setShowEval(!showEval)}>{showEval ? 'Hide' : 'Show'} {evalCount} automated test runs</button>}
      </div>

      <div className="sidebar-footer">
        <form onSubmit={(e) => { e.preventDefault(); if (!demo && q.trim()) { onStart(q.trim()); setQ('') } }}>
          <label htmlFor="new-incident" className="rail-label">New investigation</label>
          <div className="new-investigation">
            <Plus size={16} aria-hidden="true" />
            <input id="new-incident" value={q} onChange={(e) => setQ(e.target.value)} disabled={demo}
              placeholder={demo ? 'Unavailable in demo mode' : 'Describe an incident…'} />
          </div>
        </form>
        <a href="https://github.com/prachics/incidentiq" target="_blank" rel="noreferrer">View project on GitHub <ArrowUpRight size={14} /></a>
      </div>
    </aside>
  )
}
