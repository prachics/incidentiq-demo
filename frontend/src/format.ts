import type { Summary } from './types'

export const incidentTitle = (item: Summary) => ({
  'IQ-DEMO-1': 'Web frontend latency spike',
  'IQ-DEMO-2': 'Catalog search indexing lag',
  'IQ-DEMO-3': 'Nightly reporting job missed a run',
}[item.id] ?? item.user_query)

export function ago(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  return `${Math.round(s / 86400)}d ago`
}
