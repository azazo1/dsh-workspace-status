import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import React, { act } from 'react'
import { JSDOM } from 'jsdom'

const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const owner = '[data-owner="dsh-workspace-status"]'

// 独立加载发布 bundle, 仅由宿主提供 React, 不加载其他插件.
test('同名会话的任务蓝点按 ID 更新, 重排和改名不串行, 卸载清理', async t => {
  const dom = new JSDOM('<!doctype html><div id="root"></div>')
  const { window } = dom
  const { document } = window
  const globals = {
    window, document, CSS: { escape: id => id },
    IS_REACT_ACT_ENVIRONMENT: true,
  }
  const old = new Map()
  for (const [key, value] of Object.entries(globals)) {
    old.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  }
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(document.getElementById('root'))
  t.after(async () => {
    await act(async () => root.unmount())
    window.close()
    for (const [key, descriptor] of old) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  })
  let plugin
  window.__ModuleLoader__ = { load({ factory }) { plugin = factory(name => {
    assert.equal(name, 'react')
    return React
  }) } }
  vm.runInNewContext(code, { ...globals, console })
  assert.ok(plugin.inject.includes('uiSession.sessionStatus'))
  const slots = new Map()
  plugin.apply({ slots: {
    inject(name, callback) { callback() },
    register(options, component) { slots.set(options.name, component) },
  } })
  const MarkerComponent = slots.get('sidebar.footer.action')
  const JobMarker = slots.get('sidebar.session.row.trailing')
  let watchCalls = 0
  let releaseCalls = 0
  const sessions = [
    { id: 's1', displayTitle: '相同标题 (1)', blank: false },
    { id: 's2', displayTitle: '相同标题 (1)', blank: false },
  ]
  function SessionNodeItem({ session, useJobs }) {
    return React.createElement('span', null,
      React.createElement('div', { role: 'treeitem', 'aria-selected': false, 'data-row-key': `session:${session.id}` },
        React.createElement('span', { className: 'slot' }),
        React.createElement('span', null, React.createElement('span', null, session.displayTitle)),
        React.createElement('span', null, React.createElement('span', null, '7d'),
          useJobs && React.createElement(JobMarker, { sessionId: session.id, useJobs })) ))
  }
  const marker = id => document.querySelector(`${owner}[data-session-id="${id}"]`)
  async function render(nodes, jobsBySession, { mounted = true, known = nodes, statuses = new Map() } = {}) {
    const state = {
      ids: known.map(node => node.id),
      byId: Object.fromEntries(known.map(node => [node.id, node])),
    }
    const props = {
      useSessions: selector => selector(state),
      useSessionStatus: selector => selector(statuses),
      useWorkspaces: selector => selector({ items: [{ workspaceId: 'w1', sessionIds: ['s1'] }] }),
      useJobs: selector => selector({ rows: Object.fromEntries(Object.entries(jobsBySession)
        .map(([id, jobs]) => [id, jobs.map(job => ({ owner: id, ...job }))])) }),
      watchRows: sessionId => {
        watchCalls += 1
        return () => { releaseCalls += 1 }
      },
    }
    await act(async () => root.render(React.createElement(React.Fragment, null,
      nodes.map(node => React.createElement(SessionNodeItem, {
        key: node.id, session: node, useJobs: mounted && state.byId[node.id]?.blank === false && props.useJobs,
      })),
      mounted && React.createElement(MarkerComponent, { key: 'plugin', ...props }),
    )))
  }

  await render(sessions, { s1: [{ status: 'running', owner: undefined }] }, {
    statuses: new Map([['s1', { running: false, completionUnread: true, completionFailed: true, pendingInteraction: undefined }]]),
  })
  assert.equal(marker('s1'), null)
  const style = document.querySelector('style[data-dsh-workspace-status]')
  const workspaceRules = () => [...style.sheet.cssRules].filter(rule => rule.selectorText?.includes('workspace:w1'))
  assert.equal(workspaceRules().length, 1)
  assert.ok(workspaceRules()[0].style.filter)
  await render([], {}, { known: sessions, statuses: new Map([['s1', {
    running: true, completionUnread: true, pendingInteraction: { kind: 'approval' },
  }]]) })
  assert.match(workspaceRules()[0].style.animation, /pending/)
  await render([], {}, { known: [{ ...sessions[0], running: true }, sessions[1]] })
  assert.match(workspaceRules()[0].style.animation, /pulse/)
  await render(sessions, { s1: [{ status: 'running' }], s2: [{ status: 'completed' }] })
  assert.ok(workspaceRules().some(rule => rule.selectorText.endsWith('::after')))
  assert.equal(marker('s1').closest('[data-row-key]').getAttribute('data-row-key'), 'session:s1')
  assert.equal(marker('s2'), null)
  const first = marker('s1')
  await render([sessions[1], { ...sessions[0], displayTitle: '改名' }], {
    s1: [{ status: 'running' }], s2: [{ status: 'stopping' }],
  })
  assert.equal(marker('s1'), first)
  assert.equal(marker('s2').closest('[data-row-key]').getAttribute('data-row-key'), 'session:s2')
  // 重排和改名只换掉 ids 数组身份, 不该重开任务流.
  assert.equal(watchCalls, 2)
  assert.equal(releaseCalls, 0)
  await render(sessions, { s1: [{ status: 'failed' }], s2: [{ status: 'running' }] })
  assert.equal(marker('s1'), null)
  assert.notEqual(marker('s2'), null)
  // 搜索结果行 (无行键) 与 workspace 分组行 (非 session 行键) 都不标记,
  // 即使标题和正在跑任务的会话行完全一样.
  const foreign = document.createElement('div')
  foreign.setAttribute('role', 'treeitem')
  foreign.setAttribute('aria-selected', 'false')
  foreign.innerHTML = '<span>相同标题 (1)</span>'
  const grouped = document.createElement('div')
  grouped.setAttribute('role', 'treeitem')
  grouped.setAttribute('aria-selected', 'false')
  grouped.setAttribute('data-row-key', 'workspace:w1')
  grouped.innerHTML = '<span>相同标题 (1)</span>'
  document.body.append(foreign, grouped)
  assert.equal(foreign.querySelector(owner), null)
  assert.equal(grouped.querySelector(owner), null)
  await render(sessions, { s1: [{ status: 'running' }], s2: [{ status: 'running' }] }, {
    known: [{ ...sessions[0], blank: true }],
  })
  assert.equal(document.querySelectorAll(owner).length, 0)
  await render(sessions, { s1: [{ status: 'running' }], s2: [{ status: 'running' }] })
  assert.equal(document.querySelectorAll(owner).length, 2)
  await render([sessions[0]], {})
  assert.equal(document.querySelectorAll(owner).length, 0)
  await render(sessions, { s1: [{ status: 'running' }] })
  await render(sessions, {}, { mounted: false })
  assert.equal(document.querySelectorAll(owner).length, 0)
  // 卸载只释放仍在持有的订阅.
  assert.equal(watchCalls, 4)
  assert.equal(releaseCalls, 4)
})
