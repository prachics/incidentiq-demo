import { ChevronRight, Info, Menu, RotateCcw, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { backendUp, live, type Role } from './api'
import { DEMO } from './demo'
import Investigation from './components/Investigation'
import ErrorBoundary from './components/ErrorBoundary'
import Sidebar from './components/Sidebar'
import type { DecisionBody, Detail, Summary } from './types'

const EvalDashboard = lazy(() => import('./components/EvalDashboard'))

export default function App() {
  const [mode, setMode] = useState<'demo' | 'live' | null>(null)
  const [role, setRole] = useState<Role>('approver')
  const [samples, setSamples] = useState(DEMO)
  const [items, setItems] = useState<Summary[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [liveDetail, setLiveDetail] = useState<Detail | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [view, setView] = useState<'incidents' | 'evals'>('incidents')
  const [nav, setNav] = useState(false)
  const [run, setRun] = useState(0)
  const menuButton = useRef<HTMLButtonElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const [seenIntro, setSeenIntro] = useState(() => {
    try { return localStorage.getItem('iq-intro') === '1' } catch { return false }
  })
  const demo = mode === 'demo'
  const selected = sel ?? (demo ? samples[0].id : null)
  const inv = demo ? samples.find((item) => item.id === selected) : liveDetail?.id === selected ? liveDetail : null

  useEffect(() => {
    let active = true
    backendUp().then((up) => { if (active) setMode(up ? 'live' : 'demo') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (mode !== 'live') return
    let active = true
    const refresh = async () => {
      try {
        const list = await live.list(role)
        if (!active) return
        setItems(list)
        setSel((current) => current ?? list.find((i) => i.status === 'awaiting_approval')?.id ?? list[0]?.id ?? null)
        if (selected) {
          const detail = await live.detail(selected, role)
          if (active) setLiveDetail(detail)
        }
      } catch (error) { if (active) setErr(String(error)) }
    }
    void refresh()
    const timer = setInterval(refresh, 3000)
    return () => { active = false; clearInterval(timer) }
  }, [mode, role, selected])

  useEffect(() => {
    if (!nav) return
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setNav(false); requestAnimationFrame(() => menuButton.current?.focus()) }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [nav])

  const go = (next: typeof view, id?: string) => {
    if (id) setSel(id)
    setView(next)
    setErr(null)
    setNav(false)
    workspace.current?.scrollTo({ top: 0 })
    if (nav) requestAnimationFrame(() => menuButton.current?.focus())
  }

  const dismissIntro = () => {
    setSeenIntro(true)
    try { localStorage.setItem('iq-intro', '1') } catch { /* private browsing */ }
  }

  const reset = () => {
    setSamples(DEMO)
    setRole('approver')
    setRun((current) => current + 1)
    go('incidents', DEMO[0].id)
  }

  const decide = async (id: string, body: DecisionBody) => {
    if (role !== 'approver' || inv?.id !== selected) return
    if (demo) {
      setSamples((current) => current.map((item) => item.id !== selected ? item : {
        ...item,
        status: 'complete',
        approvals: item.approvals.map((a) => a.id !== id || a.decision ? a : {
          ...a, decision: body.decision, decided_by: role,
          modified_arguments: body.decision === 'approve' ? body.arguments ?? null : null,
          rejection_reason: body.decision === 'reject' ? body.reason : null,
        }),
      }))
      return
    }
    try {
      await live.decide(id, body, role)
      setLiveDetail(await live.detail(selected, role))
    } catch (error) { setErr(String(error)) }
  }

  const check = async () => {
    if (!selected) return
    try { await live.checkClaims(selected, role); setLiveDetail(await live.detail(selected, role)) }
    catch (error) { setErr(String(error)) }
  }

  const start = async (query: string) => {
    if (mode !== 'live') return
    try { const result = await live.start(query, role); go('incidents', result.id) }
    catch (error) { setErr(String(error)) }
  }

  return (
    <div className="app-shell">
      <Sidebar items={demo ? samples : items} selected={selected} onSelect={(id) => go('incidents', id)}
        onStart={start} demo={mode !== 'live'} view={view} onView={go} open={nav}
        onClose={() => { setNav(false); requestAnimationFrame(() => menuButton.current?.focus()) }} />
      <div className={`workspace ${nav ? 'workspace-hidden' : ''}`} ref={workspace}>
        <header className="topbar">
          <div className="breadcrumb">
            <button ref={menuButton} className="icon-button menu-button" aria-label="Open menu" aria-controls="workspace-menu"
              aria-expanded={nav} onClick={() => { setNav(true); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.mobile-close')?.focus()) }}><Menu size={20} /></button>
            <span className="breadcrumb-root">Workspace</span><ChevronRight className="breadcrumb-root" size={14} />
            <strong>{view === 'incidents' ? 'Incidents' : 'Quality checks'}</strong>
          </div>
          <div className="topbar-controls">
            <span className="role-label">Acting as</span>
            <div className="segmented" role="group" aria-label="Acting as">
              {(['viewer', 'approver'] as const).map((r) => (
                <button key={r} aria-pressed={role === r} onClick={() => setRole(r)}>{r === 'viewer' ? 'Viewer' : 'Approver'}</button>
              ))}
            </div>
          </div>
        </header>
        <main className="content">
          {demo && <div className="demo-banner">
            <span className="pill accent"><span className="status-dot" />Sample data</span>
            <p>Simulated incidents and actions. No live systems are connected.</p>
            <button className="text-button reset-button" onClick={reset}><RotateCcw size={15} /> Reset demo</button>
          </div>}
          {!seenIntro && view === 'incidents' && <div className="intro">
            <Info size={17} aria-hidden="true" />
            <p>IncidentIQ investigates alerts, checks evidence, and asks for human approval before taking action.</p>
            <button className="icon-button" onClick={dismissIntro} aria-label="Dismiss introduction"><X size={16} /></button>
          </div>}
          {err && <div className="error-notice" role="alert">{err}</div>}
          <ErrorBoundary>
            {mode === null ? <p className="empty-state" role="status">Loading workspace…</p>
              : view === 'evals' ? <Suspense fallback={<p className="empty-state" role="status">Loading quality checks…</p>}><EvalDashboard role={role} demo={demo} /></Suspense>
              : inv ? <Investigation key={`${inv.id}-${run}`} inv={inv} demo={demo} canDecide={role === 'approver'} onDecide={decide} onCheck={demo ? undefined : check} />
              : <p className="empty-state">{selected ? 'Loading investigation…' : 'Select an investigation or describe an incident to start one.'}</p>}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}
