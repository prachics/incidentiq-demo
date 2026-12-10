import { Check, ChevronDown, LockKeyhole, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import type { Approval, DecisionBody } from '../types'
import { Mono } from './ui'

interface Props {
  approval: Approval; canDecide: boolean; demo?: boolean
  onDecide: (body: DecisionBody) => void | Promise<void>
}

const ACTIONS: Record<string, string> = {
  restart_service: 'Restart service',
  rollback_deploy: 'Roll back deployment',
  scale_service: 'Change replica count',
}
const FIELD: Record<string, string> = {
  service: 'Service', version: 'Target version', replicas: 'Replicas', target_replicas: 'Replicas',
}
const humanKey = (key: string) => FIELD[key] ?? key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

type Args = Record<string, unknown>
const isScalar = (value: unknown) => ['string', 'number', 'boolean'].includes(typeof value)

function parseArgs(json: string): Args | null {
  try {
    const value: unknown = JSON.parse(json)
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Args : null
  } catch { return null }
}

export default function ApprovalCard({ approval, canDecide, demo, onDecide }: Props) {
  const original = approval.proposed_arguments
  const [args, setArgs] = useState<Args>(original)
  const [json, setJson] = useState(JSON.stringify(original, null, 2))
  const [advanced, setAdvanced] = useState(false)
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [busy, setBusy] = useState(false)
  const simple = Object.values(original).every(isScalar)
  const showJson = advanced || !simple
  const parsed = showJson ? parseArgs(json) : args
  const canSubmit = parsed !== null && Object.keys(original).every((key) => {
    const value = parsed[key]
    return typeof original[key] === 'string' ? typeof value === 'string' && value.trim() !== '' :
      !isScalar(original[key]) || typeof value === typeof original[key]
  })
  const edited = parsed !== null && JSON.stringify(parsed) !== JSON.stringify(original)
  const canEdit = canDecide && !busy
  const decided = approval.decision !== null
  const approved = approval.decision === 'approve'
  const submitted = approval.modified_arguments ?? original

  const setField = (key: string, value: unknown) => setArgs((current) => ({ ...current, [key]: value }))

  const submit = async (body: DecisionBody) => {
    if (!canEdit || decided) return
    setBusy(true)
    try { await onDecide(body) } finally { setBusy(false) }
  }

  const toggleAdvanced = () => {
    if (advanced && parsed) setArgs(parsed)
    if (!advanced) setJson(JSON.stringify(args, null, 2))
    setAdvanced(!advanced)
  }

  return (
    <section className={`panel approval ${decided ? '' : 'approval-pending'}`} aria-labelledby={`approval-${approval.id}`}>
      <header className="approval-heading">
        <span className={`section-icon ${decided ? 'decision-icon' : 'warning-icon'}`}><ShieldCheck size={19} /></span>
        <div>
          <h2 id={`approval-${approval.id}`} tabIndex={-1}>{decided ? 'Decision recorded' : 'Review recommended action'}</h2>
          <p>{decided ? ACTIONS[approval.proposed_tool] ?? humanKey(approval.proposed_tool) : 'Human approval required'}</p>
        </div>
      </header>
      {decided ? (
        <div className="approval-body">
          <div role="status" className={`decision-receipt ${approved ? 'success' : 'danger'}`}>
            {approved ? <Check size={18} /> : <X size={18} />}
            <div><strong>{approved ? 'Approved' : 'Rejected'} by {approval.decided_by}</strong>
              {demo && <p>{approved ? 'Approval recorded for this simulation.' : 'The simulated action was declined.'}</p>}
              {approval.rejection_reason && <p>{approval.rejection_reason}</p>}
            </div>
          </div>
          {approved && Object.keys(submitted).length > 0 && <dl className="receipt-fields">
            {Object.entries(submitted).map(([key, value]) => (
              <div key={key}><dt>{humanKey(key)}</dt><dd>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</dd></div>
            ))}
          </dl>}
        </div>
      ) : (
        <div className="approval-body">
          <p className="action-title">{ACTIONS[approval.proposed_tool] ?? humanKey(approval.proposed_tool)}</p>
          <p className="body-copy">Review the settings below. IncidentIQ waits for your decision before proceeding.</p>
          <div className="action-settings">
            <div className="settings-heading">
              <h3>Action settings</h3>
              {simple && <button type="button" className="text-button" disabled={!canEdit}
                aria-expanded={advanced} onClick={toggleAdvanced}>{advanced ? 'Use form' : 'Edit as JSON'}</button>}
            </div>
            {showJson ? (
              <div>
                <label className="field" htmlFor={`json-${approval.id}`}>Arguments as JSON</label>
                <textarea id={`json-${approval.id}`} className="json-field" rows={5} value={json} spellCheck={false}
                  disabled={!canEdit} aria-invalid={parsed === null} onChange={(e) => setJson(e.target.value)} />
                {parsed === null && <p role="alert" className="field-error">Enter a valid JSON object to approve. Switching to the form discards invalid JSON.</p>}
              </div>
            ) : (
              <div className="argument-fields">
                {Object.entries(args).map(([key, value]) => (
                  <label className="field" key={key}>{humanKey(key)}
                    {typeof value === 'boolean'
                      ? <select disabled={!canEdit} value={String(value)} onChange={(e) => setField(key, e.target.value === 'true')}>
                          <option value="true">True</option><option value="false">False</option>
                        </select>
                      : <input disabled={!canEdit} value={typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')}
                          onChange={(e) => {
                            const raw = e.target.value
                            setField(key, typeof original[key] === 'number' && raw.trim() && Number.isFinite(Number(raw)) ? Number(raw) : raw)
                          }} />}
                  </label>
                ))}
              </div>
            )}
            {canEdit && parsed !== null && !canSubmit && <p role="alert" className="field-error">Fill in each action setting with the expected type before approving.</p>}
          </div>
          {rejecting && canDecide ? (
            <form className="rejection" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) void submit({ decision: 'reject', reason: reason.trim() }) }}>
              <label className="field">Reason for rejection <span>(required)</span>
                <textarea autoFocus required disabled={!canEdit} rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this action should be declined" />
              </label>
              <div className="button-row">
                <button disabled={!canEdit || !reason.trim()} className="button danger-button">Confirm rejection</button>
                <button type="button" className="button secondary-button" disabled={busy} onClick={() => setRejecting(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <div className="button-row">
              <button className="button primary-button" disabled={!canEdit || !canSubmit}
                onClick={() => { if (parsed) void submit({ decision: 'approve', ...(edited ? { arguments: parsed } : {}) }) }}>
                <Check size={17} />{edited ? 'Approve with changes' : 'Approve action'}
              </button>
              <button className="button secondary-button" disabled={!canEdit} onClick={() => setRejecting(true)}>Reject</button>
            </div>
          )}
          {!canDecide && <p className="viewer-note"><LockKeyhole size={14} /> Viewer access is read-only. Switch to Approver to make a decision.</p>}
        </div>
      )}
      {(approval.reasoning || !!approval.evidence?.length) && <details className="approval-rationale">
        <summary>Why this action? <ChevronDown size={15} /></summary>
        <div>
          {approval.reasoning && <p className="body-copy">{approval.reasoning}</p>}
          <p className="body-copy">Action <Mono>{approval.proposed_tool}</Mono></p>
          {!!approval.evidence?.length && <ul>{approval.evidence.map((e, index) => (
            <li key={`${e.ref}-${index}`}><Mono>{e.ref}</Mono> <span>{e.text}</span></li>
          ))}</ul>}
        </div>
      </details>}
    </section>
  )
}
