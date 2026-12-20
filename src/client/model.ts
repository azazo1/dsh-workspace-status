/**
 * workspace 状态推导: 把会话列表, 待处理交互与后台任务三类事实聚合成每个
 * workspace 目录行需要呈现的标记.
 */
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { SessionId, SessionOrigin } from '@deepseek-ai/dsh-session/types'
import type { JobsSnapshot } from '@deepseek-ai/dsh-api-job-controller/client'
import { isLiveJob } from './row-identity.ts'

/** 会话列表行中本插件用到的字段子集. */
export interface SessionSummary {
  /** 尚未产生内容的占位会话不标记. */
  readonly blank?: boolean
  readonly running?: boolean
  /** 侧对话和子代理不显示为目录树中的会话行. */
  readonly origin?: SessionOrigin
}

/** 一个 workspace 及其归属的会话 id. */
export interface WorkspaceView {
  readonly workspaceId: string
  readonly sessionIds: readonly SessionId[]
}

/** 会占用 workspace 行提示色的交互种类; 其余种类不在目录行上呈现. */
const PENDING_KINDS: ReadonlySet<string> = new Set(['approval', 'plan-review', 'question'])

/** 一个 workspace 目录行需要呈现的全部事实. */
export interface WorkspaceStatus {
  workspaceId: string
  /** 有会话在等待用户处理: 审核, 提权确认或回答. */
  pending: boolean
  /** 有会话正在运行. */
  active: boolean
  /** 有已结束但未读的会话. */
  unread: boolean
  /** 仍在运行或正在停止的后台任务数量. */
  liveJobs: number
}

/**
 * 聚合一个 workspace 的标记状态.
 * @param workspace - workspace 行及其会话归属.
 * @param sessions - 会话列表快照.
 * @param sessionStatuses - 会话运行态与待处理交互快照.
 * @param jobsBySession - 每个会话可见的后台任务.
 * @param archivedSessionIds - 不属于普通目录行的归档会话.
 * @returns 该 workspace 行需要呈现的事实.
 */
export function workspaceStatus(
  workspace: WorkspaceView,
  sessions: Readonly<Record<string, SessionSummary | undefined>>,
  sessionStatuses: SessionStatusSnapshot,
  jobsBySession: JobsSnapshot['rows'],
  archivedSessionIds: readonly SessionId[] = [],
): WorkspaceStatus {
  const status: WorkspaceStatus = { workspaceId: workspace.workspaceId, pending: false, active: false, unread: false, liveJobs: 0 }
  const archived = new Set(archivedSessionIds)
  workspace.sessionIds.forEach(sessionId => {
    const session = sessionStatuses.get(sessionId)
    if (session?.running ?? sessions[sessionId]?.running) status.active = true
    const summary = sessions[sessionId]
    // 宿主会抑制归档行的未读提示, 侧对话和子代理也不出现在目录树中.
    // 这些会话的 completionUnread 可能是留给其他界面的提醒, 不能染绿目录图标.
    if (session?.completionUnread === true
      && summary !== undefined
      && summary.blank !== true
      && summary.origin !== 'subagent'
      && summary.origin !== 'side'
      && !archived.has(sessionId)) status.unread = true
    const kind = session?.pendingInteraction?.kind
    if (kind !== undefined && PENDING_KINDS.has(kind)) status.pending = true
    const jobs = jobsBySession[sessionId]
    if (jobs === undefined) return
    status.liveJobs += jobs.filter(job => isLiveJob(job, sessionId)).length
  })
  return status
}
