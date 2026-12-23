import type { DefineComponent } from 'vue'

export interface FlowNode {
  code: string
  descr: string
  sort: number
}

export interface FlowBranch extends FlowNode {
  from: string
  to: string
  repeat: boolean
  nodes: readonly FlowNode[]
  enterText?: string
  returnText?: string
  emptyText?: string
  runningText?: string
  returnedText?: string
  policyText?: string
}

export interface FlowTemplate {
  code: string
  descr: string
  version: number
  nodes: readonly FlowNode[]
  branches: readonly FlowBranch[]
}

export type StatusCode = number | string
export type DisplayRole = 'pending' | 'running' | 'completed'
export type FlowStatus = {
  code: StatusCode
  descr: string
  default?: boolean
} & (
  | { type: DisplayRole; displayAs?: never }
  | { type: 'paused' | 'exception' | 'skipped' | 'cancelled' | 'custom'; displayAs: DisplayRole }
)

export interface FlowRecord {
  code: string
  status: StatusCode
  round?: number
  time?: string | null
  returnTime?: string | null
}

export interface FlowData {
  planNo: string
  planName: string
  planKey?: string
  flowCode: string
  version: number
  status: StatusCode
  current: string | null
  next: string | null
  currentRound?: number
  currentTime?: string | null
  records: readonly FlowRecord[]
}

export type FlowLayout = 'scroll' | 'snake' | 'wrap' | 'vertical' | 'auto'

export interface FlowProgressProps {
  layout?: FlowLayout
  template: FlowTemplate
  status: readonly FlowStatus[]
  data: FlowData
  onRetry?: () => void
}

export const FlowProgress: DefineComponent<FlowProgressProps>
export default FlowProgress
