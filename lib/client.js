window.__ModuleLoader__.load({ id: "dsh-workspace-status", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
//#region rolldown:runtime
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
		key = keys[i];
		if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
			get: ((k) => from[k]).bind(null, key),
			enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
		});
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));

//#endregion
let react = require("react");
react = __toESM(react);

//#region src/client/row-identity.ts
/** 宿主的可见列表可能包含无主任务, 仅展示本会话仍活跃的任务. */
function isLiveJob(job, sessionId) {
	return job.owner === sessionId && (job.status === "running" || job.status === "stopping");
}

//#endregion
//#region src/client/model.ts
/** 会占用 workspace 行提示色的交互种类; 其余种类不在目录行上呈现. */
const PENDING_KINDS = new Set([
	"approval",
	"plan-review",
	"question"
]);
/**
* 聚合一个 workspace 的标记状态.
* @param workspace - workspace 行及其会话归属.
* @param sessions - 会话列表快照.
* @param sessionStatuses - 会话运行态与待处理交互快照.
* @param jobsBySession - 每个会话可见的后台任务.
* @param archivedSessionIds - 不属于普通目录行的归档会话.
* @returns 该 workspace 行需要呈现的事实.
*/
function workspaceStatus(workspace, sessions, sessionStatuses, jobsBySession, archivedSessionIds = []) {
	const status = {
		workspaceId: workspace.workspaceId,
		pending: false,
		active: false,
		unread: false,
		liveJobs: 0
	};
	const archived = new Set(archivedSessionIds);
	workspace.sessionIds.forEach((sessionId) => {
		const session = sessionStatuses.get(sessionId);
		if (session?.running ?? sessions[sessionId]?.running) status.active = true;
		const summary = sessions[sessionId];
		if (session?.completionUnread === true && summary !== void 0 && summary.blank !== true && summary.origin !== "subagent" && summary.origin !== "side" && !archived.has(sessionId)) status.unread = true;
		const kind = session?.pendingInteraction?.kind;
		if (kind !== void 0 && PENDING_KINDS.has(kind)) status.pending = true;
		const jobs = jobsBySession[sessionId];
		if (jobs === void 0) return;
		status.liveJobs += jobs.filter((job) => isLiveJob(job, sessionId)).length;
	});
	return status;
}

//#endregion
//#region src/client/rows.ts
const MARKER_OWNER = "dsh-workspace-status";
/** 行尾槽由宿主管理, 不会在空白会话或搜索结果中挂载. */
function JobMarker({ sessionId, useJobs }) {
	return useJobs((state) => state.rows[sessionId]?.some((job) => isLiveJob(job, sessionId))) ? (0, react.createElement)("span", {
		"data-owner": MARKER_OWNER,
		"data-session-id": sessionId,
		"aria-hidden": true
	}) : null;
}

//#endregion
//#region src/client/style.ts
/**
* workspace 分组行的选择器基元.
*
* 会话行同样是树里的 treeitem, 也挂在同一个分组 section 之下, 所以只靠
* 首个 span 里有没有 svg 是区分不开的: 会话行首个 span 的状态指示器同样是
* svg. 分组行是树里唯一带 aria-expanded 的行, 用它把会话行和平铺列表排除掉.
*/
const GROUP_ROW = "div[role=\"treeitem\"][aria-expanded]";
/** 目录状态仅由宿主快照推导, 收起和展开时应用同样的规则. */
const BASE_STYLE = `
@keyframes dsh-workspace-status-pulse {
  0%, 100% { color: var(--ds-accent, #4f9cff); filter: drop-shadow(0 0 0 transparent); transform: scale(1); }
  50% { color: color-mix(in srgb, var(--ds-accent, #4f9cff) 72%, white); filter: drop-shadow(0 0 5px currentColor); transform: scale(1.14); }
}

@keyframes dsh-workspace-status-pending {
  0%, 100% { opacity: 0.68; filter: drop-shadow(0 0 1px currentColor); transform: scale(1); }
  50% { opacity: 1; filter: drop-shadow(0 0 6px currentColor); transform: scale(1.08); }
}

/* 行尾槽与时间共用 flex 容器, 蓝点排在时间之前. */
[data-owner="${MARKER_OWNER}"] {
  order: -1;
  flex: none;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  border-radius: 50%;
  background: var(--dsw-static-deepseek-450, #4f9cff);
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  ${GROUP_ROW}[data-row-key^="workspace:"] > span:first-child {
    animation: none !important;
  }
}
`;
/**
* 后台任务角标: 目录图标右上角的小圆点, 与三种行状态并存.
* 图标槽从行内边距 8px 开始, 宽 16px; 行高 34px 中图标高 20px, 因此
* 图标右上角落在 (24px, 7px), 圆点向左上各留 1px 到 2px 压住它的边缘.
* 挂在目录行而非图标槽上, 这样悬停切换文件夹与展开箭头时角标不会消失.
*/
const JOBS_BADGE = `content:'';position:absolute;left:19px;top:5px;width:6px;height:6px;border-radius:50%;background:var(--dsw-static-deepseek-450,#4f9cff);pointer-events:none`;
/**
* 一个 workspace 分组行需要追加的规则: 行状态取 pending, active, unread 中
* 优先级最高者, 后台任务角标独立叠加.
* @param status - 该 workspace 推导出的状态.
* @returns 该分组行的 CSS 规则文本, 无状态时为空串.
*/
function workspaceRules(status) {
	const row = `${GROUP_ROW}[data-row-key="workspace:${CSS.escape(status.workspaceId)}"]`;
	const icon = `${row} > span:first-child`;
	const rules = [];
	if (status.pending) rules.push(`${icon}{color:var(--ds-warning,#d99a22);animation:dsh-workspace-status-pending 2s ease-in-out infinite;transform-origin:center}`);
	else if (status.active) rules.push(`${icon}{animation:dsh-workspace-status-pulse 1.6s ease-in-out infinite;transform-origin:center;color:var(--ds-accent,#4f9cff)}`);
	else if (status.unread) rules.push(`${icon}{color:var(--ds-success,#22a06b);filter:drop-shadow(0 0 4px color-mix(in srgb,var(--ds-success,#22a06b) 55%,transparent))}`);
	if (status.liveJobs > 0) {
		rules.push(`${row}{position:relative}`);
		rules.push(`${row}::after{${JOBS_BADGE}}`);
	}
	return rules.join("");
}
/**
* 组装完整的注入样式表.
* @param statuses - 按 workspace 列表顺序排列的状态.
*/
function styleSheet(statuses) {
	return `${BASE_STYLE}${statuses.map(workspaceRules).join("")}`;
}

//#endregion
//#region src/client/index.ts
function WorkspaceState(props) {
	const workspaces = props.useWorkspaces((state) => state.items);
	const archivedSessionIds = props.useWorkspaces((state) => state.archivedSessionIds);
	const sessionIds = props.useSessions((state) => state.ids);
	const sessions = props.useSessions((state) => state.byId);
	const sessionStatuses = props.useSessionStatus((state) => state);
	const jobsBySession = props.useJobs((state) => state.rows);
	const watchRows = props.watchRows;
	const watchedRef = (0, react.useRef)(/* @__PURE__ */ new Map());
	(0, react.useEffect)(() => {
		const watched = watchedRef.current;
		const wanted = new Set(sessionIds);
		for (const [sessionId, release] of watched) {
			if (wanted.has(sessionId)) continue;
			watched.delete(sessionId);
			release();
		}
		for (const sessionId of wanted) {
			if (watched.has(sessionId)) continue;
			watched.set(sessionId, watchRows(sessionId));
		}
	}, [sessionIds, watchRows]);
	(0, react.useEffect)(() => () => {
		const watched = watchedRef.current;
		watchedRef.current = /* @__PURE__ */ new Map();
		for (const release of watched.values()) release();
	}, []);
	const statuses = workspaces.map((workspace) => workspaceStatus(workspace, sessions, sessionStatuses, jobsBySession, archivedSessionIds));
	return (0, react.createElement)("style", { "data-dsh-workspace-status": "true" }, styleSheet(statuses));
}
const inject = [
	"slots",
	"jobs",
	"uiSession.sessionStatus"
];
function apply(ctx) {
	const jobs = ctx.jobs;
	ctx.slots.inject("sidebar.session.row.trailing", () => ctx.slots.register({
		name: "sidebar.session.row.trailing",
		id: "dsh-workspace-status",
		order: -100,
		inject: () => ({ hooks: { jobs: jobs.state } })
	}, JobMarker));
	ctx.slots.inject("sidebar.footer.action", () => ctx.slots.register({
		name: "sidebar.footer.action",
		id: "dsh-workspace-status",
		order: 1e3,
		inject: () => ({
			hooks: { jobs: jobs.state },
			watchRows: jobs.watchRows.bind(jobs)
		})
	}, WorkspaceState));
}

//#endregion
exports.apply = apply;
exports.inject = inject;
return module.exports; } });
//# sourceMappingURL=client.js.map