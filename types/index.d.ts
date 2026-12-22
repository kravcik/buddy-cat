export type Mood = 'idle' | 'working' | 'sleep' | 'context' | 'conflict' | 'error'

declare module 'claude-code' {
  interface PluginState {
    kocka: {
      mood: Mood
      frame: number
      bubble: string[] | null
    }
  }
}
