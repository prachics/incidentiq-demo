import { Activity, ArrowRight, BookOpen, Check, ChevronDown, CircleHelp, Clock3, Fingerprint, Layers3, ListChecks, RotateCcw, Terminal, Wrench } from 'lucide-react'
import type { DecisionBody, Detail, ToolCall } from '../types'
import ApprovalCard from './ApprovalCard'
import ClaimsCard from './ClaimsCard'
import { Card, Disclosure, Mono, StatusPill } from './ui'
import { ago, incidentTitle } from '../format'

const TOOL: Record<string, string> = {
  get_service_health: 'Check service health',
  get_dependencies: 'Trace service dependencies',
  list_deploys: 'Review recent deployments',
  get_service_logs: 'Read error logs',
  get_metrics: 'Check a metric',
  get_recent_deploys: 'Look for recent deploys',
  get_service_dependencies: 'See what it depends on',
  search_similar_incidents: 'Search past incidents',
  restart_service: 'Restart service',
  rollback_deploy: 'Roll back deploy',
  scale_service: 'Change replica count',
}

/** One plain-English line per tool result, so the raw JSON isn't the first thing a reader meets. */
function summarise(t: ToolCall): string {
  const r = t.result as Record<string, unknown> | null
  if (!r || typeof r !== 'object') return ''
  const arr = (k: string) => (Array.isArray(r[k]) ? (r[k] as unknown[]) : null)
  switch (t.tool_name) {
    case 'get_service_logs': {
      const n = Number(r.total_matching ?? 0)
      const first = (arr('sample_lines')?.[0] as { message?: string } | undefined)?.message
      return n === 0 ? 'No matching errors.' : `${n} matching errors. e.g. “${(first ?? '').slice(0, 90)}”`
    }
    case 'get_metrics': {
      const c = r.current_value, d = r.pct_change_vs_baseline
      return c != null ? `${r.metric_name}: ${Number(c).toFixed(2)}${d != null ? ` (${Number(d) >= 0 ? '+' : ''}${Number(d).toFixed(0)}% vs normal)` : ''}` : ''
    }
    case 'get_service_health': return typeof r.status === 'string' ? `Service is ${r.status}.` : ''
    case 'get_dependencies': return `Depends on: ${arr('depends_on')?.join(', ') || 'none reported'}.`
    case 'list_deploys': {
      const latest = r.latest as { version?: string; at?: string } | undefined
      return latest?.version ? `Latest deployment: ${latest.version}${latest.at ? ` at ${latest.at}` : ''}.` : ''
    }
    case 'get_recent_deploys': return (arr('deploys')?.length ?? 0) === 0 ? 'No deploys in the window.' : `${arr('deploys')!.length} recent deploys.`
    case 'get_service_dependencies': {
      const dep = arr('depends_on')?.map((x) => (x as { service: string }).service).join(', ')
      return dep ? `Depends on: ${dep}` : 'No downstream dependencies listed.'
    }
    case 'search_similar_incidents': return `${arr('results')?.length ?? 0} similar past incidents or runbooks found.`
    default: return ''
  }
}

function ToolRow({ t }: { t: ToolCall }) {
  const ok = t.status === 'success' || t.status === 'partial'
  const line = ok ? summarise(t) : t.error
  return (
    <li className="relative pl-6">
      <span className={`dot absolute left-0 top-1.5 grid size-4 place-items-center ${ok ? 'bg-ok/15 text-ok' : 'bg-bad/15 text-bad'}`}>
        {t.attempt > 1 ? <RotateCcw size={9} /> : <Wrench size={9} />}
      </span>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[13px] font-medium">{TOOL[t.tool_name] ?? t.tool_name}</span>
        <span className="font-mono text-[11px] text-faint">{Object.values(t.arguments).join(', ')}</span>
        <span className="ml-auto font-mono text-[11px] text-faint">{t.latency_ms ?? '–'} ms{t.attempt > 1 ? ` · retry ${t.attempt - 1}` : ''}</span>
      </div>
      {line && <p className={`mt-0.5 text-[13px] ${ok ? 'text-muted' : 'text-bad'}`}>{line}{t.injected_failure && ' (failure injected on purpose to test recovery)'}</p>}
      <details className="raw-details"><summary>Raw output</summary>
        <pre className="raw-output">{ok ? JSON.stringify(t.result, null, 1) : t.error}</pre></details>
    </li>
  )
}

interface Props {
  inv: Detail; demo: boolean; canDecide: boolean
  onDecide: (approvalId: string, body: DecisionBody) => Promise<void>
  onCheck?: () => Promise<void>
}

const DEMO_IMPACT: Record<string, { area: string; detail: string }> = {
  'IQ-DEMO-1': { area: 'Web frontend', detail: 'Response time rose from 180 ms to 2.4 s' },
  'IQ-DEMO-2': { area: 'Catalog search', detail: 'Search index updates fell behind' },
  'IQ-DEMO-3': { area: 'Nightly reporting', detail: 'One scheduled run was missed' },
}

export default function Investigation({ inv, demo, canDecide, onDecide, onCheck }: Props) {
  const proposal = inv.proposal
  const pending = inv.approvals.find((a) => a.decision === null)
  const finished = inv.status === 'complete'
  const started = !!proposal || !!pending || finished
  const impact = DEMO_IMPACT[inv.id]
  const supported = inv.claims?.filter((claim) => claim.verdict === 'supported').length ?? 0

  return (
    <article className="investigation">
      <header className="incident-header">
        <div className="incident-meta"><span>{inv.id}</span><span><Clock3 size={14} /> Opened {ago(inv.created_at)}</span></div>
        <h1>{incidentTitle(inv)}</h1>
        {impact && <p className="incident-description">{impact.detail}.</p>}
      </header>

      <dl className="summary-grid">
        <div className="panel summary-tile">
          <dt><Activity size={16} /> Status</dt>
          <dd><StatusPill status={inv.status} /></dd>
        </div>
        <div className="panel summary-tile">
          <dt>{impact ? <Layers3 size={16} /> : <Terminal size={16} />}{impact ? 'Affected area' : 'Diagnostic checks'}</dt>
          <dd>{impact?.area ?? inv.tool_calls.length}</dd>
        </div>
        <div className="panel summary-tile">
          <dt><Fingerprint size={16} /> Agent confidence</dt>
          <dd>{proposal?.confidence != null ? `${Math.round(proposal.confidence * 100)}%` : proposal?.abstained ? 'Insufficient evidence' : 'Pending'}</dd>
        </div>
      </dl>

      <ol className="workflow" aria-label="Investigation progress">
        <li data-state={started ? 'done' : 'current'} aria-current={!started ? 'step' : undefined}>
          <span className="step-marker">{started ? <Check size={13} /> : '1'}</span> Investigate
        </li>
        <li data-state={finished && inv.approvals.length ? 'done' : pending ? 'current' : 'next'} aria-current={pending ? 'step' : undefined}>
          <span className="step-marker">{finished && inv.approvals.length ? <Check size={13} /> : '2'}</span> {pending ? <a href={`#approval-${pending.id}`}>Review action</a> : finished && !inv.approvals.length ? 'Review skipped' : 'Review action'}
        </li>
        <li data-state={finished ? 'done' : 'next'} aria-current={finished ? 'step' : undefined}>
          <span className="step-marker">{finished ? <Check size={13} /> : '3'}</span> Complete
        </li>
      </ol>

      {inv.failure_reason && <p className="error-notice" role="alert">{inv.failure_reason}</p>}

      <div className="investigation-grid">
        <div className="investigation-column">
          <section className="panel diagnosis" aria-labelledby="diagnosis-title">
            <header className="section-heading">
              <span className="section-icon"><Activity size={19} /></span>
              <h2 id="diagnosis-title">Diagnosis</h2>
            </header>
            {proposal?.abstained ? (
              <div className="diagnosis-copy">
                <h3><CircleHelp size={17} /> Insufficient evidence</h3>
                <p>{inv.final_summary}</p>
              </div>
            ) : proposal?.root_cause ? (
              <>
                <div className="diagnosis-copy"><h3>Likely cause</h3><p>{inv.id === 'IQ-DEMO-1'
                  ? 'A checkout API release exhausted the payments database’s connection pool. Requests to the checkout API timed out, slowing down the web frontend.'
                  : proposal.root_cause}</p></div>
                {proposal.remediation && <div className="recommendation"><ArrowRight size={17} />
                  <div><h3>Recommended action</h3><p>{proposal.remediation}</p></div>
                </div>}
                {inv.final_summary && <div className="diagnosis-copy"><h3>Outcome</h3><p>{inv.final_summary}</p></div>}
              </>
            ) : <div className="diagnosis-copy"><p>{pending ? 'The agent proposed an action for review.' :
              inv.final_summary ?? (finished ? 'Investigation finished.' : 'The agent is gathering evidence.')}</p></div>}
          </section>
          {impact && <details className="original-alert"><summary>Original alert <ChevronDown size={14} /></summary><p>{inv.user_query}</p></details>}
        </div>

        {inv.approvals.length > 0 && <div className="investigation-column">
          {inv.approvals.map((approval) => (
            <ApprovalCard key={approval.id} approval={approval} demo={demo} canDecide={canDecide}
              onDecide={(body) => onDecide(approval.id, body)} />
          ))}
        </div>}
      </div>

      <div className="evidence-stack">
        {!!inv.claims?.length && <Disclosure icon={<ListChecks size={18} />} title="Evidence checks"
          note={`${supported} of ${inv.claims.length} claims supported`}>
          <ClaimsCard claims={inv.claims} meta={inv.claims_meta} />
        </Disclosure>}
        {onCheck && finished && !inv.claims?.length && <Card title="Evidence checks">
          <ClaimsCard canCheck={!!inv.final_summary} onCheck={onCheck} />
        </Card>}
        {inv.tool_calls.length > 0 && <Disclosure icon={<Terminal size={18} />} title="Diagnostic logs"
          note={`${inv.tool_calls.length} checks performed`}>
          <ol className="tools-list">{inv.tool_calls.map((t, i) => <ToolRow key={i} t={t} />)}</ol>
        </Disclosure>}
        {!!inv.retrieved_docs?.length && <Disclosure icon={<BookOpen size={18} />} title="Related incidents and runbooks"
          note={`${inv.retrieved_docs.length} sources consulted`}>
          <ul className="documents-list">
            {inv.retrieved_docs.map((d) => (
              <li key={d.parent_doc_id}>
                <details>
                  <summary><Mono>{d.parent_doc_id}</Mono><span>{d.title ?? d.doc_type}</span><ChevronDown size={15} /></summary>
                  <p className="body-copy">Retrieval score: {(d.rrf_score ?? d.score)?.toFixed(3) ?? 'Unavailable'}</p>
                  {d.excerpt && <pre className="raw-output">{d.excerpt}</pre>}
                </details>
              </li>
            ))}
          </ul>
        </Disclosure>}
      </div>
    </article>
  )
}
