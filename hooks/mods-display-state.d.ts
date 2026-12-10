export type Band = {
  skill: string
  work: string
  stage: string
  order: number
  total: number
  detail: string[]
}

declare module 'claude-code' {
  interface PluginState {
    'spec-harness': { band: Band | null; now: string; skill: string; work: string }
  }
}
