// 단계 아래 가지로 그리는 줄(지금 하는 일, step, 검사 회차). mark는 회차가 끝났는지, isActive는 진행 중인 회차다.
export type Branch = { text: string; detail?: string; mark?: string; isActive?: boolean }

export type StageRow = { title: string; summary: string; isDone: boolean; branches: Branch[] }

// 진행 띠와 진행 패널이 함께 읽는 이 세션의 작업.
export type Display = {
  skill: string
  work: string
  stage: string
  order: number
  total: number
  // 띠의 — 뒤 첫 칸. 검사 단계면 회차와 그 상태("2회차 처리 중"), 아니면 기록의 note.
  note: string | null
  // 처리하지 않은 발견 수. 지금 단계가 검사 단계가 아니면 null이다.
  findings: { CRITICAL: number; HIGH: number; MEDIUM: number } | null
  step: string | null
  stages: StageRow[]
}

declare module 'claude-code' {
  interface PluginState {
    'spec-harness': {
      display: Display | null
      now: string
      skill: string
      work: string
      isPanelOpen: boolean
      didAutoOpen: boolean
    }
  }
}
