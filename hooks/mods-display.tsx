// 진행 띠와 진행 패널. 기록과 화면 규칙은 core/references/mods-display.md에 있다.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ToolCallInput } from 'claude-code'

import type { Branch, Display } from './mods-display-state'

const PANE = 'spec-harness-panel'

const display = atom({ plugin: 'spec-harness', key: 'display' } as const, null)
const now = atom({ plugin: 'spec-harness', key: 'now' } as const, '')
const skill = atom({ plugin: 'spec-harness', key: 'skill' } as const, '')
// 이 세션의 agent가 기록한 작업. 다른 세션이 무엇을 기록하든 이 세션은 이 작업만 보인다.
const work = atom({ plugin: 'spec-harness', key: 'work' } as const, '')
const isPanelOpen = atom({ plugin: 'spec-harness', key: 'isPanelOpen' } as const, false)
// auto에서 한 세션에 한 번만 저절로 연다. 사용자가 닫으면 다시 열지 않는다.
const didAutoOpen = atom({ plugin: 'spec-harness', key: 'didAutoOpen' } as const, false)

type Stage = { title: string; status: string }
type Work = { workflow: string; skill: string; current: string; note?: string; cwd: string; spec_dir?: string }
type StageSet = { stages: { title: string; summary?: string }[]; execution?: string; reviews?: Record<string, { file: string }> }
type Finding = { severity?: string; disposition?: unknown }

const DISPLAY_DIR = '.spec-harness/run/mods-display'

async function readJson<T>($: EngineInterface, path: string): Promise<T | null> {
  try {
    return JSON.parse(await $.fs.read(path)) as T
  } catch {
    return null
  }
}

const mainOf = new Map<string, string>()

// 기록은 메인 체크아웃에 있다. 세션이 worktree에 있어도 그곳을 읽는다.
async function mainCheckout($: EngineInterface, cwd: string): Promise<string> {
  if (!mainOf.has(cwd)) {
    const found = await $.process
      .run(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd })
      .catch(() => null)
    const dir = found?.exitCode === 0 ? found.stdout.trim() : ''
    mainOf.set(cwd, dir.endsWith('/.git') ? dir.slice(0, -'/.git'.length) : cwd)
  }
  return mainOf.get(cwd)!
}

// 단계가 끝났는지는 checklist에만 있다. 없으면(Interview) 모두 끝나지 않은 것으로 본다.
async function completedOf($: EngineInterface, w: Work): Promise<Set<string>> {
  const items = w.spec_dir
    ? (await readJson<{ items?: Stage[] }>($, `${w.spec_dir}/workflow-checklist.json`))?.items
    : null
  return new Set((items ?? []).filter(s => s.status === 'completed').map(s => s.title))
}

type Round = { round?: number; kind?: string; findings?: Finding[] }
type Review = { findings: Finding[]; previous_rounds?: Round[] }

async function reviewOf($: EngineInterface, path: string): Promise<Review | null> {
  const review = await readJson<Review>($, path)
  return Array.isArray(review?.findings) ? review : null
}

function remaining(review: Review): NonNullable<Display['findings']> {
  const open = review.findings.filter(f => !f.disposition)
  const count = (severity: string) => open.filter(f => f.severity === severity).length
  return { CRITICAL: count('CRITICAL'), HIGH: count('HIGH'), MEDIUM: count('MEDIUM') }
}

function countsOf(findings: Finding[]): string {
  const parts = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']
    .map(s => [s, findings.filter(f => f.severity === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${s} ${n}`)
  return parts.length ? parts.join(' · ') : '발견 없음'
}

// 검사 단계의 회차 번호는 결과 파일의 previous_rounds에서 센다.
function roundOf(review: Review): number {
  return (review.previous_rounds ?? []).length + 1
}

// 회차마다 그 회차에 나온 발견 수.
function roundBranches(review: Review, isNow: boolean): Branch[] {
  if (!isNow) {
    return [{ text: `${roundOf(review)}회차에서 닫음` }]
  }
  return [
    ...(review.previous_rounds ?? []).map((r, i) => ({ text: `${r.round ?? i + 1}회차`, detail: countsOf(r.findings ?? []) })),
    { text: `${roundOf(review)}회차`, detail: countsOf(review.findings), isActive: true },
  ]
}

async function stepOf($: EngineInterface, specDir: string): Promise<string | null> {
  const phases = (await readJson<{ phases?: { phase: string; status: string }[] }>($, `${specDir}/phases/index.json`))?.phases
  const phase = phases?.find(p => p.status !== 'completed')
  if (!phase) {
    return null
  }
  const steps = (await readJson<{ steps?: Stage[] }>($, `${specDir}/phases/${phase.phase}/index.json`))?.steps
  if (!steps?.length) {
    return null
  }
  const done = steps.filter(s => s.status === 'completed').length
  return `step ${Math.min(done + 1, steps.length)}/${steps.length}`
}

async function displayOf($: EngineInterface, stageSets: Record<string, StageSet>): Promise<Display | null> {
  const cwd = await $.session.cwd()
  const dir = `${await mainCheckout($, cwd)}/${DISPLAY_DIR}`
  const name = await read($, work)
  const w = name ? await readJson<Work>($, `${dir}/${name}.json`) : null
  const set = w ? stageSets[w.workflow] : undefined
  if (!w || !set) {
    return null
  }
  const completed = await completedOf($, w)
  if (set.stages.every(s => completed.has(s.title))) {
    return null
  }
  const reviews: Record<string, Review | null> = {}
  for (const [title, r] of Object.entries(set.reviews ?? {})) {
    reviews[title] = w.spec_dir ? await reviewOf($, `${w.spec_dir}/${r.file}`) : null
  }
  const step = w.spec_dir && w.current === set.execution ? await stepOf($, w.spec_dir) : null
  const current = reviews[w.current]
  return {
    skill: w.skill,
    work: name,
    stage: w.current,
    order: set.stages.findIndex(s => s.title === w.current) + 1,
    total: set.stages.length,
    note: current ? `${roundOf(current)}회차` : (w.note ?? null),
    findings: current ? remaining(current) : null,
    step,
    stages: set.stages.map(s => {
      const isNow = s.title === w.current
      const review = reviews[s.title]
      const rounds = review && (isNow || completed.has(s.title)) ? roundBranches(review, isNow) : []
      const extra = isNow && !review ? [w.note, step].filter((b): b is string => !!b).map(text => ({ text })) : []
      return { title: s.title, summary: s.summary ?? '', isDone: completed.has(s.title), branches: [...extra, ...rounds] }
    }),
  }
}

// 띠는 짧게: 남은 발견은 CRITICAL·HIGH만, 0이면 뺀다.
function bandDetail(d: Display, doing: string): string {
  const findings = d.findings
    ? (['CRITICAL', 'HIGH'] as const).filter(s => d.findings![s] > 0).map(s => `${s} ${d.findings![s]}`)
    : []
  return [d.note, ...findings, d.step, doing].filter(Boolean).join(' · ')
}

async function openPanel($: EngineInterface): Promise<string> {
  const opened = await $.ui.open({ id: PANE, title: 'spec-harness' }).catch((err: Error) => ({
    isPlaced: false as const,
    reason: err.message,
  }))
  return opened.isPlaced ? '진행 패널을 열었다.' : `진행 패널을 열지 못했다: ${opened.reason}`
}

// `execute.py mods-display`가 성공하면 출력의 work(옮겼으면 옮긴 이름)가 이 세션의 작업이다.
function recordedWork(stdout: string): string | null {
  for (const line of stdout.split('\n')) {
    try {
      const out = JSON.parse(line) as { ok?: boolean; work?: string }
      if (out.ok && out.work) {
        return out.work
      }
    } catch {
      continue
    }
  }
  return null
}

function shortPath(path: string): string {
  return path.split('/').slice(-2).join('/')
}

function nowOf(e: ToolCallInput): string | null {
  switch (e.tool) {
    case 'AskUserQuestion':
      return `질문: ${e.questions[0]?.question ?? ''}`
    case 'Write':
    case 'Edit':
      return `쓰는 중: ${shortPath(e.file_path)}`
    case 'Agent':
      return `에이전트 ${(e.subagent_type ?? '').replace(/^spec-harness:/, '')}: ${e.description}`.replace('  ', ' ')
    case 'SendMessage':
      return `${e.to}에게 보내는 중`
    case 'Bash': {
      const sub = /execute\.py"?\s+([\w-]+)/.exec(e.command)?.[1]
      return sub ? `execute.py ${sub}` : null
    }
    default:
      return null
  }
}

export const register: Register = (on, options) => {
  const hasPanel = options.panel !== 'off'
  const autoOpens = options.panel === 'auto'
  let stageSets: Record<string, StageSet> = {}
  let shown = ''

  on('session.start', async ($, e, next) => {
    stageSets = (await readJson<Record<string, StageSet>>($, `${$.plugin.root}/core/stages.json`)) ?? {}
    if (hasPanel) {
      await $.command.register({ name: PANE, description: 'spec-harness 진행 패널을 연다', immediate: true })
    }
    $.clock.every(1000, async () => {
      const fresh = await displayOf($, stageSets)
      const text = JSON.stringify(fresh)
      if (text !== shown) {
        shown = text
        await update($, display, () => fresh)
      }
      if (hasPanel) {
        // 폭이 모자라 기다리는 패널은 열린 것으로 보지 않는다. 버튼으로 바로 열 수 있어야 한다.
        const isOpen = (await $.ui.panes()).some(p => p.id === PANE && p.isPlaced)
        if (isOpen !== (await read($, isPanelOpen))) {
          await update($, isPanelOpen, () => isOpen)
        }
      }
    })
    return next(e)
  })

  on('command.run', { command: PANE }, async $ => ({ text: await openPanel($) }))

  on('prompt.submit', async ($, e, next) => {
    const named = /^\/(spec-harness:[\w-]+)/.exec(e.text)?.[1]
    if (named) {
      await update($, skill, () => named)
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId) {
      return next(e)
    }
    if (e.tool === 'Skill' && e.skill.startsWith('spec-harness:')) {
      await update($, skill, () => e.skill)
    }
    const text = nowOf(e)
    if (text) {
      await update($, now, () => text)
    }
    const result = await next(e)
    if (e.tool === 'Bash' && /execute\.py"?\s+mods-display\b/.test(e.command)) {
      const out = result.result as { stdout?: unknown } | undefined
      const name = typeof out?.stdout === 'string' ? recordedWork(out.stdout) : null
      if (name) {
        await update($, work, () => name)
        if (autoOpens && !(await read($, didAutoOpen))) {
          await update($, didAutoOpen, () => true)
          void openPanel($)
        }
      }
    }
    return result
  })

  on('turn.complete', async ($, e, next) => {
    await update($, now, () => '')
    await update($, skill, () => '')
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }
    const current = await read($, display)
    const doing = await read($, now)
    const named = await read($, skill)
    const { Box, Button, Text } = $.ui.resolve(e)

    if (current) {
      const detail = bandDetail(current, doing)
      const showButton = hasPanel && !(await read($, isPanelOpen))
      return (
        <Box>
          <Text>
            <Text bold>spec-harness:{current.skill}</Text> › {current.work} › {current.stage} ({current.order}/{current.total})
            {detail ? <Text dimColor> — {detail}</Text> : null}
          </Text>
          {showButton ? <Text> </Text> : null}
          {showButton ? <Button key="panel" label="패널 열기" onPress={() => void openPanel($)} /> : null}
        </Box>
      )
    }
    if (named && e.props.isWorking) {
      return (
        <Box>
          <Text>
            <Text bold>{named}</Text>
            {doing ? <Text dimColor> — {doing}</Text> : null}
          </Text>
        </Box>
      )
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const current = await read($, display)
    const doing = await read($, now)
    const { Box, Text } = $.ui.resolve(e)

    if (!current) {
      return (
        <Box flexDirection="column">
          <Text dimColor>이 세션이 기록한 진행 중인 작업이 없다.</Text>
        </Box>
      )
    }
    const width = Math.max(...current.stages.map(s => s.title.length)) + 2
    return (
      <Box flexDirection="column" paddingLeft={1} paddingRight={1}>
        <Text>
          <Text bold>spec-harness:{current.skill}</Text>  {current.work}
        </Text>
        {current.stages.map(s => {
          const isNow = s.title === current.stage
          const mark = s.isDone ? '✓' : isNow ? '▶' : '○'
          return (
            <Box key={s.title} flexDirection="column">
              <Box flexDirection="row">
                <Box width={2} flexShrink={0}>
                  <Text bold={isNow} dimColor={s.isDone && !isNow}>{mark}</Text>
                </Box>
                <Box width={width} flexShrink={0}>
                  <Text bold={isNow} dimColor={s.isDone && !isNow}>{s.title}</Text>
                </Box>
                <Box flexGrow={1} flexShrink={1}>
                  <Text dimColor>{s.summary}</Text>
                </Box>
              </Box>
              {s.branches.map((b, i) => (
                <Box key={`${s.title}-${i}`} flexDirection="row">
                  <Box width={4} flexShrink={0}>
                    <Text dimColor>{i === s.branches.length - 1 ? '  └' : '  ├'}</Text>
                  </Box>
                  <Box flexGrow={1} flexShrink={1}>
                    <Text dimColor={!isNow}>
                      {b.text}
                      {b.isActive ? <Text bold color="warning"> (진행 중)</Text> : null}
                      {b.detail ? ` — ${b.detail}` : null}
                    </Text>
                  </Box>
                </Box>
              ))}
            </Box>
          )
        })}
        {doing ? <Text dimColor>지금: {doing}</Text> : null}
      </Box>
    )
  })
}
