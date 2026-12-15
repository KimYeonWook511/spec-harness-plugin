import { expect, test } from 'claude-code/testing'

import type { On } from 'claude-code'

import { pickWork, roundsOf, stageOf } from '../hooks/mods-display'
import type { Display } from '../hooks/mods-display-state'

const BAND = {
  plugin: 'spec-harness',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 10,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const PANEL = {
  plugin: 'spec-harness',
  component: 'Pane',
  requestId: 'spec-harness-panel',
  props: {
    title: 'spec-harness',
    isFocused: false,
    bodyColumns: 80,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

const STAGES: [string, string][] = [
  ['Interview', '원하는 결과를 묻는다'],
  ['Specify', 'spec.md를 쓴다'],
  ['Review', '검사관 넷이 검사한다'],
  ['Freeze', '버전 태그를 만든다'],
]

const REVIEW: Display = {
  skill: 'feature',
  work: 'F09-coupon',
  stage: 'Review',
  order: 6,
  total: 7,
  note: '2회차 처리 중',
  findings: { CRITICAL: 0, HIGH: 1, MEDIUM: 2 },
  step: null,
  stages: STAGES.map(([title, summary], i) => ({
    title,
    summary,
    isDone: i < 2,
    branches: title === 'Review'
      ? [
          { mark: '✅', text: '1회차', detail: 'HIGH 3 · MEDIUM 2 (고침 4 · 거절 1)' },
          { mark: '🔄', text: '2회차', detail: '처리 중 · 3개 중 1개 남음 — HIGH 1 · MEDIUM 2', isActive: true },
        ]
      : [],
  })),
}

// 2.1.341 타입에서 $.tool.call의 결과 타입을 풀다 TS2589가 난다. 결과는 쓰지 않으므로 입력만 맞춘다.
function callTool($: { tool: { call: unknown } }, input: { tool: string; [key: string]: unknown }): Promise<unknown> {
  return ($.tool.call as (input: unknown) => Promise<unknown>)(input)
}

function seed(on: On, values: Record<string, unknown>) {
  on('state.get', (_, e) => ({ value: { value: values[e.key], version: values[e.key] === undefined ? 0 : 1 } }))
}

test('진행 중인 작업이 있으면 단계와 지금 하는 일을 한 줄로 보인다', async ($, on) => {
  seed(on, { display: REVIEW, now: '질문: 어느 쪽으로 고칠까요?' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    const row = await ui.find({ type: 'Text', text: /F09-coupon/ })
    expect(row?.text).toBe(
      'spec-harness:feature › F09-coupon › Review (6/7) — 2회차 처리 중 · HIGH 1 · 질문: 어느 쪽으로 고칠까요?',
    )
    await ui.unmount()
  }
})

test('단계가 없는 skill은 turn이 도는 동안 이름과 지금 하는 일만 보인다', async ($, on) => {
  seed(on, { display: null, now: 'execute.py plugin-version', skill: 'spec-harness:update' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /update/ }))?.text).toBe(
    'spec-harness:update — execute.py plugin-version',
  )
  await ui.unmount()

  const idle = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, isWorking: false } })
  expect(await idle.find({ type: 'Text', text: /spec-harness/ })).toBeUndefined()
  await idle.unmount()
})

test('진행 중인 작업도 skill도 없으면 띠를 그리지 않는다', async ($, on) => {
  seed(on, { display: null, now: '', skill: '' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /spec-harness/ })).toBeUndefined()
  await ui.unmount()
})

test('메인 agent의 도구 호출이 지금 하는 일을 채우고, subagent의 것은 넣지 않는다', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  seed(on, { display: REVIEW })
  const writes: unknown[] = []
  on('state.set', (_, e) => {
    if (e.key === 'now') writes.push(e.value)
    return { value: { isSet: true, version: writes.length } }
  })

  const command: string = 'python3 "/x/core/scripts/execute.py" start-review features/F09 --stage Review'
  await callTool($, { tool: 'Bash', command })
  await callTool($, { tool: 'Write', file_path: '/repo/features/F09-coupon/review.json', content: '{}', agentId: 'a1' })
  await callTool($, { tool: 'Agent', description: '약속 검사', prompt: '...', subagent_type: 'spec-harness:feature-analyzer-promise' })

  expect(writes).toEqual(['execute.py start-review', '에이전트 feature-analyzer-promise: 약속 검사'])
})

test('이 세션의 agent가 mods-display에 성공하면 그 작업을 이 세션의 작업으로 기억한다', async ($, on) => {
  const out: Record<string, string> = {
    'F01-login': '{"ok": true, "work": "F01-login", "stage": "Review", "path": "/r/x.json"}',
    'interview-1400': '{"ok": true, "work": "login-retry", "stage": "Specify", "path": "/r/y.json"}',
    'F02-coupon': '{"ok": false, "error": "없는 단계"}',
  }
  on('tool.call', (_, e) => {
    const name = /mods-display\s+(\S+)/.exec(String((e as { command?: string }).command))?.[1] ?? ''
    return { result: { stdout: out[name] ?? '', stderr: '', interrupted: false } }
  })
  seed(on, {})
  const works: unknown[] = []
  on('state.set', (_, e) => {
    if (e.key === 'work') works.push(e.value)
    return { value: { isSet: true, version: works.length } }
  })

  const calls = [
    'python3 "/x/core/scripts/execute.py" mods-display F01-login Review --workflow feature',
    'python3 "/x/core/scripts/execute.py" mods-display interview-1400 Specify --rename login-retry',
    'python3 "/x/core/scripts/execute.py" mods-display F02-coupon Reviw',
  ]
  for (const command of calls) {
    await callTool($, { tool: 'Bash', command })
  }
  await callTool($, { tool: 'Bash', command: calls[0]!, agentId: 'a1' })

  expect(works).toEqual(['F01-login', 'login-retry'])
})

test('진행 패널은 단계마다 끝났는지와 하는 일을, 지금 단계 아래에 가지로 회차를 보인다', async ($, on) => {
  seed(on, { display: REVIEW, now: '에이전트 feature-analyzer-promise: 약속 검사' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANEL, surface })
    const texts = async (pattern: RegExp) => (await ui.findAll({ type: 'Text', text: pattern })).map(t => t.text)
    expect(await texts(/^(✅|🔄|⬜)$/u)).toEqual(['✅', '✅', '🔄', '⬜'])
    expect(await texts(/^(Review|검사관 넷이 검사한다)$/)).toEqual(['Review', '검사관 넷이 검사한다'])
    expect(await texts(/^ +[├└]$/)).toEqual(['  ├', '  └'])
    expect(await texts(/^(✅|🔄) \d회차/u)).toEqual([
      '✅ 1회차 — HIGH 3 · MEDIUM 2 (고침 4 · 거절 1)',
      '🔄 2회차 — 처리 중 · 3개 중 1개 남음 — HIGH 1 · MEDIUM 2',
    ])
    expect(await texts(/지금:/)).toEqual(['지금: 에이전트 feature-analyzer-promise: 약속 검사'])
    await ui.unmount()
  }
})

test('기록된 단계가 이미 끝났으면 아직 끝나지 않은 첫 단계를 지금 단계로 본다', () => {
  const set = { stages: STAGES.map(([title]) => ({ title })) }
  expect(stageOf(set, new Set(['Interview', 'Specify']), 'Review')).toBe('Review')
  expect(stageOf(set, new Set(['Interview', 'Specify', 'Review']), 'Review')).toBe('Freeze')
  expect(stageOf(set, new Set(), 'Interview')).toBe('Interview')
})

test('회차는 처리 방향을 모두 정하면 끝나고, 검사관을 다시 띄우면 다음 회차가 열린다', () => {
  const fixed = { kind: 'fixed' }
  const first = { round: 1, findings: [{ severity: 'HIGH', disposition: fixed }] }
  const states = (review: Parameters<typeof roundsOf>[0], inspecting: boolean) =>
    roundsOf(review, inspecting).map(r => `${r.round}:${r.state}`)

  expect(states(null, true)).toEqual(['1:inspecting'])
  expect(states({ findings: [{ severity: 'HIGH' }, { severity: 'MEDIUM', disposition: fixed }] }, false)).toEqual(['1:deciding'])
  expect(states({ findings: first.findings }, false)).toEqual(['1:done'])
  expect(states({ findings: first.findings }, true)).toEqual(['1:done', '2:inspecting'])
  expect(states({ findings: [], previous_rounds: [first] }, true)).toEqual(['1:done', '2:inspecting'])
  expect(states({ findings: [{ severity: 'MEDIUM' }], previous_rounds: [first] }, false)).toEqual(['1:done', '2:deciding'])
})

test('이 세션이 기록하지 않았으면 세션 폴더나 그 아래에서 기록한 작업이 하나뿐일 때 그것을 고른다', () => {
  const works = [
    { name: 'F01-login', cwd: '/repo/worktrees/F01' },
    { name: 'F02-coupon', cwd: '/repo/worktrees/F02' },
  ]
  expect(pickWork(works, '/repo/worktrees/F02')).toBe('F02-coupon')
  expect(pickWork(works.slice(0, 1), '/repo')).toBe('F01-login')
  expect(pickWork(works, '/repo')).toBeNull()
  expect(pickWork(works, '/other')).toBeNull()
})

test('진행 패널은 이 세션이 기록한 작업이 없으면 그렇다고 보인다', async ($, on) => {
  seed(on, { display: null })

  const ui = await $.ui.mount({ ...PANEL, surface: 'terminal' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('이 세션이 기록한 진행 중인 작업이 없다.')
  await ui.unmount()
})

test('패널 버튼은 패널이 닫혀 있을 때만 띠에 있고, 누르면 패널을 연다', async ($, on) => {
  const opened: unknown[] = []
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  seed(on, { display: REVIEW, isPanelOpen: false })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'panel' })
  expect(opened).toEqual(['spec-harness-panel'])
  await ui.unmount()
})

test('패널을 끄면 띠에 버튼이 없다', { options: { panel: 'off' } }, async ($, on) => {
  seed(on, { display: REVIEW, isPanelOpen: false })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})

test('auto면 이 세션이 처음 기록할 때 한 번만 패널을 연다', { options: { panel: 'auto' } }, async ($, on) => {
  const out = '{"ok": true, "work": "F01-login", "stage": "Review", "path": "/r/x.json"}'
  on('tool.call', () => ({ result: { stdout: out, stderr: '', interrupted: false } }))
  const values: Record<string, unknown> = {}
  on('state.get', (_, e) => ({ value: { value: values[e.key], version: values[e.key] === undefined ? 0 : 1 } }))
  on('state.set', (_, e) => {
    values[e.key] = e.value
    return { value: { isSet: true, version: 1 } }
  })
  const opened: unknown[] = []
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })

  const command = 'python3 "/x/core/scripts/execute.py" mods-display F01-login Review --workflow feature'
  await callTool($, { tool: 'Bash', command })
  await callTool($, { tool: 'Bash', command })

  expect(opened).toEqual(['spec-harness-panel'])
})

test('button이면 기록해도 패널을 저절로 열지 않는다', async ($, on) => {
  const out = '{"ok": true, "work": "F01-login", "stage": "Review", "path": "/r/x.json"}'
  on('tool.call', () => ({ result: { stdout: out, stderr: '', interrupted: false } }))
  const opened: unknown[] = []
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })

  await callTool($, { tool: 'Bash', command: 'python3 "/x/core/scripts/execute.py" mods-display F01-login Review --workflow feature' })

  expect(opened).toEqual([])
})
