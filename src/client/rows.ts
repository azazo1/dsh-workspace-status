import { createElement } from 'react'
import type { JobsSnapshot } from '@deepseek-ai/dsh-api-job-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { isLiveJob } from './row-identity.ts'

export const MARKER_OWNER = 'dsh-workspace-status'

export type UseJobs = <T>(select: (snapshot: JobsSnapshot) => T) => T

/** 行尾槽由宿主管理, 不会在空白会话或搜索结果中挂载. */
export function JobMarker({ sessionId, useJobs }: { sessionId: SessionId; useJobs: UseJobs }) {
  const live = useJobs(state => state.rows[sessionId]?.some(job => isLiveJob(job, sessionId)))
  return live ? createElement('span', {
    'data-owner': MARKER_OWNER, 'data-session-id': sessionId, 'aria-hidden': true,
  }) : null
}
