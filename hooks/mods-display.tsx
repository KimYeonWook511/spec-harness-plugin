// 진행 띠. 기록과 화면 규칙은 core/references/mods-display.md에 있다.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ToolCallInput } from 'claude-code'

import type { Band } from './mods-display-state'

const band = atom({ plugin: 'spec-harness', key: 'band' } as const, null)
const now = atom({ plugin: 'spec-harness', key: 'now' } as const, '')
const skill = atom({ plugin: 'spec-harness', key: 'skill' } as const, '')
// 이 세션의 agent가 기록한 작업. 다른 세션이 무엇을 기록하든 이 세션은 이 작업만 보인다.
const work = atom({ plugin: 'spec-harness', key: 'work' } as const, '')

type Stage = { title: string; status: string }
type Work = { workflow: string; skill: string; current: string; note?: string; cwd: string; spec_dir?: string }
type StageSet = { stages: { title: string }[]; execution?: string; reviews?: Record<string, { file: string }> }
type Finding = { severity?: string; disposition?: unknown }

const SHOWN_SEVERITIES = ['CRITICAL', 'HIGH']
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

// 단계가 끝났는지는 checklist에만 있다. 모두 끝났으면 보이지 않는다.
async function isFinished($: EngineInterface, w: Work): Promise<boolean> {
  if (!w.spec_dir) {
    return false
  }
  const items = (await readJson<{ items?: Stage[] }>($, `${w.spec_dir}/workflow-checklist.json`))?.items
  return !!items?.length && items.every(s => s.status === 'completed')
}

async function remaining($: EngineInterface, path: string): Promise<string | null> {
  const findings = (await readJson<{ findings?: Finding[] }>($, path))?.findings
  if (!Array.isArray(findings)) {
    return null
  }
  const open = findings.filter(f => !f.disposition)
  const parts = SHOWN_SEVERITIES.map(s => [s, open.filter(f => f.severity === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${s} ${n}`)
  return parts.length ? parts.join(' · ') : null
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

async function bandOf($: EngineInterface, stageSets: Record<string, StageSet>): Promise<Band | null> {
  const cwd = await $.session.cwd()
  const dir = `${await mainCheckout($, cwd)}/${DISPLAY_DIR}`
  const name = await read($, work)
  const w = name ? await readJson<Work>($, `${dir}/${name}.json`) : null
  if (!w || (await isFinished($, w))) {
    return null
  }
  const set = stageSets[w.workflow]
  const titles = set?.stages.map(s => s.title) ?? []
  const detail = [w.note ?? null]
  const review = set?.reviews?.[w.current]
  if (w.spec_dir && review) {
    detail.push(await remaining($, `${w.spec_dir}/${review.file}`))
  }
  if (w.spec_dir && w.current === set?.execution) {
    detail.push(await stepOf($, w.spec_dir))
  }
  return {
    skill: w.skill,
    work: name,
    stage: w.current,
    order: titles.indexOf(w.current) + 1,
    total: titles.length,
    detail: detail.filter((d): d is string => !!d),
  }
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

export const register: Register = on => {
  let stageSets: Record<string, StageSet> = {}
  let shown = ''

  on('session.start', async ($, e, next) => {
    stageSets = (await readJson<Record<string, StageSet>>($, `${$.plugin.root}/core/stages.json`)) ?? {}
    $.clock.every(1000, async () => {
      const fresh = await bandOf($, stageSets)
      const text = JSON.stringify(fresh)
      if (text !== shown) {
        shown = text
        await update($, band, () => fresh)
      }
    })
    return next(e)
  })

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
    const current = await read($, band)
    const doing = await read($, now)
    const named = await read($, skill)
    const { Box, Text } = $.ui.resolve(e)

    if (current) {
      const detail = [...current.detail, doing].filter(Boolean).join(' · ')
      return (
        <Box>
          <Text>
            <Text bold>spec-harness:{current.skill}</Text> › {current.work} › {current.stage} ({current.order}/{current.total})
            {detail ? <Text dimColor> — {detail}</Text> : null}
          </Text>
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
}
