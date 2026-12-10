import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Status } from '../types'

const STATUS: Record<Status, { label: string; tone: string }> = {
  queued: { label: 'Queued', tone: 'neutral' },
  running: { label: 'Investigating', tone: 'accent' },
  awaiting_approval: { label: 'Needs approval', tone: 'warning' },
  complete: { label: 'Complete', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
}

export function StatusPill({ status }: { status: Status }) {
  const { tone, label } = STATUS[status]
  return <span className={`pill ${tone}`}><span className="status-dot" />{label}</span>
}

export function Card({ title, right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      {title && <header className="panel-header"><h2>{title}</h2>{right}</header>}
      <div className="panel-body">{children}</div>
    </section>
  )
}

export function Disclosure({ icon, title, note, children }: {
  icon: ReactNode; title: string; note: string; children: ReactNode
}) {
  return (
    <details className="panel disclosure">
      <summary>
        <span className="section-icon">{icon}</span>
        <span><strong>{title}</strong><small>{note}</small></span>
        <ChevronDown className="disclosure-chevron" size={16} />
      </summary>
      <div className="panel-body">{children}</div>
    </details>
  )
}

export const Mono = ({ children }: { children: ReactNode }) => <code className="mono">{children}</code>
