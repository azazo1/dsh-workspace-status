import type { JobView } from '@deepseek-ai/dsh-api-job-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

/** 宿主的可见列表可能包含无主任务, 仅展示本会话仍活跃的任务. */
export function isLiveJob(job: JobView, sessionId: SessionId): boolean {
  return job.owner === sessionId && (job.status === 'running' || job.status === 'stopping')
}
