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

type Stage = { title: string; status: string; inspected_at?: string }
type Work = { workflow: string; skill: string; current: string; note?: string; cwd: string; spec_dir?: string }
type StageSet = { stages: { title: string; summary?: string }[]; execution?: string; reviews?: Record<string, { file: string }> }
type Finding = { severity?: string; disposition?: { kind?: string } | null }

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
async function checklistOf($: EngineInterface, w: Work): Promise<Stage[]> {
  const items = w.spec_dir
    ? (await readJson<{ items?: Stage[] }>($, `${w.spec_dir}/workflow-checklist.json`))?.items
    : null
  return items ?? []
}

function isFinished(set: StageSet, completed: Set<string>): boolean {
  return set.stages.every(s => completed.has(s.title))
}

// 이 세션이 아직 기록하지 않았으면, 세션 폴더나 그 아래 worktree에서 기록한 진행 중인 작업이 하나뿐일 때 그것을 보인다.
export function pickWork(works: { name: string; cwd: string }[], cwd: string): string | null {
  const exact = works.filter(w => w.cwd === cwd)
  const under = works.filter(w => w.cwd.startsWith(`${cwd}/`))
  const found = exact.length ? exact : under
  return found.length === 1 ? found[0]!.name : null
}

async function unfinishedWorks($: EngineInterface, dir: string, stageSets: Record<string, StageSet>) {
  const entries = await $.fs.list(dir).catch(() => [])
  const works: { name: string; cwd: string }[] = []
  for (const entry of entries.filter(e => e.kind === 'file' && e.name.endsWith('.json'))) {
    const w = await readJson<Work>($, `${dir}/${entry.name}`)
    const set = w ? stageSets[w.workflow] : undefined
    if (w && set && !isFinished(set, completedSet(await checklistOf($, w)))) {
      works.push({ name: entry.name.slice(0, -'.json'.length), cwd: w.cwd })
    }
  }
  return works
}

function completedSet(items: Stage[]): Set<string> {
  return new Set(items.filter(s => s.status === 'completed').map(s => s.title))
}

type Round = { round?: number; kind?: string; findings?: Finding[] }
type Review = { findings: Finding[]; previous_rounds?: Round[] }

async function reviewOf($: EngineInterface, path: string): Promise<Review | null> {
  const review = await readJson<Review>($, path)
  return Array.isArray(review?.findings) ? review : null
}

// 검사관을 띄운 뒤(start-review가 inspected_at을 남긴 뒤) 결과 파일이 아직 쓰이지 않았으면 검사 중이다.
async function isInspecting($: EngineInterface, item: Stage | undefined, path: string): Promise<boolean> {
  if (!item?.inspected_at || item.status === 'completed') {
    return false
  }
  const written = await $.fs.stat(path).then(s => s.mtimeMs).catch(() => 0)
  return written < Date.parse(item.inspected_at)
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

const DISPOSITIONS: [string, string][] = [['fixed', '고침'], ['rejected', '거절'], ['deferred', '미룸']]

function decisionsOf(findings: Finding[]): string {
  const parts = DISPOSITIONS
    .map(([kind, label]) => [label, findings.filter(f => f.disposition?.kind === kind).length] as const)
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${label} ${n}`)
  return parts.length ? ` (${parts.join(' · ')})` : ''
}

export type RoundRow = { round: number; findings: Finding[]; state: 'done' | 'deciding' | 'inspecting' }

// 회차는 모든 발견의 처리 방향을 정하면 끝난다. 검사관을 다시 띄우면 다음 회차가 열린다.
export function roundsOf(review: Review | null, inspecting: boolean): RoundRow[] {
  const rows: RoundRow[] = (review?.previous_rounds ?? []).map((r, i) => ({
    round: r.round ?? i + 1,
    findings: r.findings ?? [],
    state: 'done',
  }))
  if (review && (!inspecting || review.findings.length)) {
    const isOpen = !inspecting && review.findings.some(f => !f.disposition)
    rows.push({ round: rows.length + 1, findings: review.findings, state: isOpen ? 'deciding' : 'done' })
  }
  if (inspecting) {
    rows.push({ round: rows.length + 1, findings: [], state: 'inspecting' })
  }
  return rows
}

const STATES = { inspecting: '검사 중', deciding: '처리 중', done: '처리 끝' } as const

function activeDetail(row: RoundRow): string {
  if (row.state === 'inspecting') {
    return STATES.inspecting
  }
  const open = row.findings.filter(f => !f.disposition).length
  return `${STATES.deciding} · ${row.findings.length}개 중 ${open}개 남음 — ${countsOf(row.findings)}`
}

function roundBranches(rows: RoundRow[], isNow: boolean): Branch[] {
  if (!isNow) {
    return [{ text: `${rows.length}회차에서 닫음` }]
  }
  return rows.map(r => r.state === 'done'
    ? { mark: '✅', text: `${r.round}회차`, detail: `${countsOf(r.findings)}${decisionsOf(r.findings)}` }
    : { mark: '🔄', text: `${r.round}회차`, detail: activeDetail(r), isActive: true })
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

// agent가 다음 단계의 기록을 빠뜨려도 끝난 단계를 지금 단계로 보이지 않는다.
export function stageOf(set: StageSet, completed: Set<string>, recorded: string): string {
  return completed.has(recorded) ? (set.stages.find(s => !completed.has(s.title))?.title ?? recorded) : recorded
}

async function displayOf($: EngineInterface, stageSets: Record<string, StageSet>): Promise<Display | null> {
  const cwd = await $.session.cwd()
  const dir = `${await mainCheckout($, cwd)}/${DISPLAY_DIR}`
  const name = (await read($, work)) || pickWork(await unfinishedWorks($, dir, stageSets), cwd)
  const w = name ? await readJson<Work>($, `${dir}/${name}.json`) : null
  const set = w ? stageSets[w.workflow] : undefined
  if (!name || !w || !set) {
    return null
  }
  const items = await checklistOf($, w)
  const completed = completedSet(items)
  if (isFinished(set, completed)) {
    return null
  }
  const stage = stageOf(set, completed, w.current)
  const note = stage === w.current ? (w.note ?? null) : null
  const rounds: Record<string, RoundRow[]> = {}
  let review: Review | null = null
  for (const [title, r] of Object.entries(set.reviews ?? {})) {
    const path = `${w.spec_dir}/${r.file}`
    if (w.spec_dir && (title === stage || completed.has(title))) {
      const found = await reviewOf($, path)
      const inspecting = title === stage && await isInspecting($, items.find(i => i.title === title), path)
      rounds[title] = roundsOf(found, inspecting)
      review = title === stage ? found : review
    }
  }
  const last = rounds[stage]?.at(-1)
  const step = w.spec_dir && stage === set.execution ? await stepOf($, w.spec_dir) : null
  return {
    skill: w.skill,
    work: name,
    stage,
    order: set.stages.findIndex(s => s.title === stage) + 1,
    total: set.stages.length,
    note: last ? `${last.round}회차 ${STATES[last.state]}` : stage in rounds ? null : note,
    findings: review && last?.state !== 'inspecting' ? remaining(review) : null,
    step,
    stages: set.stages.map(s => {
      const isNow = s.title === stage
      const rows = rounds[s.title] ?? []
      const roundRows = rows.length ? roundBranches(rows, isNow) : []
      const extra = isNow && !(s.title in rounds) ? [note, step].filter((b): b is string => !!b).map(text => ({ text })) : []
      return { title: s.title, summary: s.summary ?? '', isDone: completed.has(s.title), branches: [...extra, ...roundRows] }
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
          const mark = s.isDone ? '✅' : isNow ? '🔄' : '⏳'
          return (
            <Box key={s.title} flexDirection="column">
              <Box flexDirection="row">
                <Box width={3} flexShrink={0}>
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
                      {b.mark ? `${b.mark} ` : null}
                      {b.text}
                      {b.detail ? <Text bold={b.isActive}> — {b.detail}</Text> : null}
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
