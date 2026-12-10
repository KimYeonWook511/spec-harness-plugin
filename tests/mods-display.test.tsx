import { expect, test } from 'claude-code/testing'

import type { On } from 'claude-code'

import type { Band } from '../hooks/mods-display-state'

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

const REVIEW: Band = {
  skill: 'feature',
  work: 'F09-coupon',
  stage: 'Review',
  order: 6,
  total: 7,
  detail: ['2회차 · 이어 보기', 'HIGH 1'],
}

// 2.1.341 타입에서 $.tool.call의 결과 타입을 풀다 TS2589가 난다. 결과는 쓰지 않으므로 입력만 맞춘다.
function callTool($: { tool: { call: unknown } }, input: { tool: string; [key: string]: unknown }): Promise<unknown> {
  return ($.tool.call as (input: unknown) => Promise<unknown>)(input)
}

function seed(on: On, values: Record<string, unknown>) {
  on('state.get', (_, e) => ({ value: { value: values[e.key], version: values[e.key] === undefined ? 0 : 1 } }))
}

test('진행 중인 작업이 있으면 단계와 지금 하는 일을 한 줄로 보인다', async ($, on) => {
  seed(on, { band: REVIEW, now: '질문: 어느 쪽으로 고칠까요?' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    const row = await ui.find({ type: 'Text', text: /F09-coupon/ })
    expect(row?.text).toBe(
      'spec-harness:feature › F09-coupon › Review (6/7) — 2회차 · 이어 보기 · HIGH 1 · 질문: 어느 쪽으로 고칠까요?',
    )
    await ui.unmount()
  }
})

test('단계가 없는 skill은 turn이 도는 동안 이름과 지금 하는 일만 보인다', async ($, on) => {
  seed(on, { band: null, now: 'execute.py plugin-version', skill: 'spec-harness:update' })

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
  seed(on, { band: null, now: '', skill: '' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /spec-harness/ })).toBeUndefined()
  await ui.unmount()
})

test('메인 agent의 도구 호출이 지금 하는 일을 채우고, subagent의 것은 넣지 않는다', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  seed(on, { band: REVIEW })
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
