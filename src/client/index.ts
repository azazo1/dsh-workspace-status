import { createElement, useEffect, useRef } from 'react'
import type { IJobs } from '@deepseek-ai/dsh-api-job-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { SessionStatusSnapshot, UseSessionStatus } from '@deepseek-ai/dsh-client-ui-session-status/client'
import {
  workspaceStatus,
  type SessionSummary,
  type WorkspaceView,
} from './model.ts'
import { JobMarker, type UseJobs } from './rows.ts'
import { styleSheet } from './style.ts'

/** 会话列表快照中本插件读取的行摘要与后台任务镜像. */
interface SessionListState {
  byId: Readonly<Record<string, SessionSummary | undefined>>
  ids: readonly SessionId[]
}

interface WorkspaceListState {
  items: readonly WorkspaceView[]
  archivedSessionIds: readonly SessionId[]
}

interface SlotProps {
  useSessions: <Selected>(selector: (state: SessionListState) => Selected) => Selected
  useSessionStatus: UseSessionStatus
  useWorkspaces: <Selected>(selector: (state: WorkspaceListState) => Selected) => Selected
  useJobs: UseJobs
  watchRows: IJobs['watchRows']
}

function WorkspaceState(props: SlotProps) {
  const workspaces = props.useWorkspaces(state => state.items)
  const archivedSessionIds = props.useWorkspaces(state => state.archivedSessionIds)
  const sessionIds = props.useSessions(state => state.ids)
  const sessions = props.useSessions(state => state.byId)
  const sessionStatuses = props.useSessionStatus((state: SessionStatusSnapshot) => state)
  const jobsBySession = props.useJobs(state => state.rows)
  const watchRows = props.watchRows

  // 任务镜像只为已订阅的会话保留行, 所以订阅要按会话增量对齐. 会话列表每次投影
  // 都会给出新的 ids 数组, 若把订阅挂在 ids 依赖上整体重建, 宿主会在每次列表
  // 变化时关掉再重开全部会话的任务流.
  const watchedRef = useRef(new Map<SessionId, () => void>())
  useEffect(() => {
    const watched = watchedRef.current
    const wanted = new Set(sessionIds)
    for (const [sessionId, release] of watched) {
      if (wanted.has(sessionId)) continue
      watched.delete(sessionId)
      release()
    }
    for (const sessionId of wanted) {
      if (watched.has(sessionId)) continue
      watched.set(sessionId, watchRows(sessionId))
    }
  }, [sessionIds, watchRows])
  useEffect(() => () => {
    const watched = watchedRef.current
    watchedRef.current = new Map()
    for (const release of watched.values()) release()
  }, [])

  const statuses = workspaces.map(workspace => workspaceStatus(
    workspace,
    sessions,
    sessionStatuses,
    jobsBySession,
    archivedSessionIds,
  ))

  return createElement('style', { 'data-dsh-workspace-status': 'true' }, styleSheet(statuses))
}

export const inject = ['slots', 'jobs', 'uiSession.sessionStatus']

export function apply(ctx: {
  slots: {
    inject: (name: string, callback: () => unknown) => unknown
    register: <Props>(options: {
      name: string
      id: string
      order: number
      inject: () => { hooks: { jobs: IJobs['state'] }; watchRows?: IJobs['watchRows'] }
    }, component: (props: Props) => unknown) => unknown
  }
  jobs: IJobs
}): void {
  const jobs = ctx.jobs
  ctx.slots.inject('sidebar.session.row.trailing', () => ctx.slots.register({
    name: 'sidebar.session.row.trailing', id: 'dsh-workspace-status', order: -100,
    inject: () => ({ hooks: { jobs: jobs.state } }),
  }, JobMarker))
  ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register(
    {
      name: 'sidebar.footer.action',
      id: 'dsh-workspace-status',
      order: 1000,
      inject: () => ({
        hooks: { jobs: jobs.state },
        watchRows: jobs.watchRows.bind(jobs),
      }),
    },
    WorkspaceState,
  ))
}
