import { AlertTriangle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DEMO_CAL, DEMO_RUN, DEMO_RUNS } from '../demo'
import { live, type Role } from '../api'
import type { Calibration, EvalRun, EvalRunRow } from '../types'
import { Card, Mono } from './ui'

const pct = (x?: number) => (x == null ? '–' : `${Math.round(x * 100)}%`)
const KIND: Record<string, string> = {
  single_service: 'Single service', cascading: 'Cascading', no_retrieval: 'No evidence (abstain)',
  approval_required: 'Approval-gated', tool_failure: 'Injected tool failure',
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="panel eval-tile">
      <p>{label}</p>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  )
}

export default function EvalDashboard({ role, demo }: { role: Role; demo: boolean }) {
  const [runs, setRuns] = useState<EvalRunRow[]>([])
  const [id, setId] = useState<string | null>(null)
  const [liveRun, setRun] = useState<EvalRun | null>(null)
  const [liveCal, setCal] = useState<Calibration | null>(null)

  useEffect(() => {
    if (demo) return
    live.evalRuns(role).then((r) => {
      setRuns(r)
      // Prefer the most recent full-suite run; otherwise the most recent valid one.
      setId((r.find((x) => x.valid && x.n >= 100) ?? r.find((x) => x.valid) ?? r[0])?.id ?? null)
    }).catch(() => setRuns([]))
    live.calibration(role).then(setCal).catch(() => setCal({ present: false }))
  }, [demo, role])

  useEffect(() => { if (!demo && id) live.evalRun(id, role).then(setRun).catch(() => setRun(null)) }, [id, demo, role])

  const run = demo ? DEMO_RUN : liveRun
  const cal = demo ? DEMO_CAL : liveCal
  if (!run) return <p className="p-10 text-sm text-faint">No evaluation runs found. Run <Mono>python -m evals.run</Mono>.</p>
  const s = run.summary
  const k = cal?.data as {
    kappa?: number; raw_agreement?: number; labeller?: string; n_labelled?: number; n_rated?: number
    n_non_claims?: number; non_claim_rate?: number; judge_verdicts_on_non_claims?: Record<string, number>
  } | undefined

  return (
    <div className="eval-page">
      <div className="eval-heading">
        <div>
          <h1>Quality checks</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">Evaluation scenarios check whether the agent finds the cause, supports it with evidence, and asks for approval before acting.</p>
        </div>
        <select value={demo ? 'SAMPLE' : id ?? ''} onChange={(e) => setId(e.target.value)}
          className="eval-select" aria-label="Evaluation run">
          {(demo ? DEMO_RUNS : runs).map((r) => <option key={r.id} value={r.id}>{r.id} · {r.n} scenarios{r.valid ? '' : ' · invalid'}</option>)}
        </select>
      </div>

      {!run.valid && (
        <div className="flex gap-2.5 rounded-sm border border-bad/30 bg-bad/[0.05] p-4 text-sm text-bad">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <p><b>This run is invalid.</b> {run.harness_errors} of {run.n} scenarios died with a harness error (for example the database was down), so these numbers measure the infrastructure, not the agent.</p>
        </div>
      )}
      {run.valid && run.n < 100 && (
        <div className="rounded-sm border border-warn/30 bg-warn/[0.05] p-4 text-sm text-warn">
          Sample of {run.n} scenarios out of 100. Too small to draw conclusions from; treat these as a smoke test.
        </div>
      )}
      {s.iteration_cap_override && (
        <p className="text-xs text-faint">Iteration budget capped at {s.iteration_cap_override} per scenario, so task completion is a lower bound.</p>
      )}
      {demo && <div className="intro"><p><strong>Illustrative results.</strong> These figures are placeholders. The live dashboard uses results from the evaluation harness.</p></div>}

      <div className="eval-metrics">
        <Tile label="Task completion" value={pct(s.task_completion)} sub={`${run.n} scenarios`} />
        <Tile label="Fully grounded" value={pct(s.grounded_response_rate)} sub={cal?.present ? 'judge calibrated' : 'uncalibrated judge'} />
        <Tile label="Tool success" value={pct(s.tool_success_rate)} sub={`${s.tool_attempts ?? '–'} attempts`} />
        <Tile label="p95 latency" value={s.p95_latency_s != null ? `${Math.round(s.p95_latency_s)}s` : '–'} sub={s.model} />
      </div>

      <Card title="Task completion by scenario kind">
        <ul className="space-y-3">
          {run.by_kind.map((b) => (
            <li key={b.kind} className="bar-row">
              <span className="text-muted">{KIND[b.kind] ?? b.kind} <span className="text-faint">· {b.n}</span></span>
              <div className="bar-track">
                <div  style={{ width: `${Math.round(b.task_success * 100)}%` }} />
              </div>
              <span className="text-right tabular-nums">{pct(b.task_success)}</span>
            </li>
          ))}
        </ul>
      </Card>

      {Object.keys(run.failure_analysis).length > 0 && (
        <Card title="What the failures have in common">
          <ul className="divide-y divide-line">
            {Object.entries(run.failure_analysis).map(([why, n]) => (
              <li key={why} className="flex items-start justify-between gap-4 py-2 text-sm">
                <span className="line-clamp-2 break-words text-muted">{why}</span><span className="tabular-nums text-fg">{n}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Judge calibration">
        {cal?.present && k?.kappa != null ? (
          <div className="space-y-2 text-sm text-muted">
            <p>Cohen’s κ <b className="text-fg">{k.kappa.toFixed(2)}</b>
              {k.raw_agreement != null && <> · raw agreement {pct(k.raw_agreement)}</>}
              {k.n_labelled != null && <> · n = {k.n_labelled} factual claims</>}</p>
            <p>Labelled by: <span className="text-fg">{k.labeller ?? 'human'}</span>
              {k.labeller && !k.labeller.startsWith('human') && ' — a second model, not a person, so read this as cross-model agreement.'}</p>
            {k.n_non_claims != null && k.n_rated != null && k.n_non_claims > 0 && (
              <p>
                <b className="text-fg">{k.n_non_claims} of {k.n_rated}</b> items the judge graded were not factual claims
                (hedges, advice); it marked {k.judge_verdicts_on_non_claims?.supported ?? 0} of them “supported”, which inflates the groundedness score.
              </p>
            )}
            <p className="text-xs">Small sample: treat as a smoke test until a person labels the sheet.</p>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-muted">
            Not calibrated yet. The groundedness figure is one model’s opinion of another’s output; until it is compared with human labels
            (<Mono>python -m evals.calibration</Mono>), don’t treat it as a headline metric.
          </p>
        )}
      </Card>
    </div>
  )
}
