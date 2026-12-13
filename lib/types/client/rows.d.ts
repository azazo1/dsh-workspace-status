import type { JobsSnapshot } from '@deepseek-ai/dsh-api-job-controller/client';
import type { SessionId } from '@deepseek-ai/dsh-session/types';
export declare const MARKER_OWNER = "dsh-workspace-status";
export type UseJobs = <T>(select: (snapshot: JobsSnapshot) => T) => T;
/** 行尾槽由宿主管理, 不会在空白会话或搜索结果中挂载. */
export declare function JobMarker({ sessionId, useJobs }: {
    sessionId: SessionId;
    useJobs: UseJobs;
}): import("react").DetailedReactHTMLElement<{
    'data-owner': string;
    'data-session-id': SessionId;
    'aria-hidden': true;
}, HTMLElement> | null;
