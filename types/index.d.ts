export type Mood = 'idle' | 'working' | 'sleep' | 'context' | 'conflict' | 'error'

declare module 'claude-code' {
  interface PluginState {
    'kravcik-buddy-cat': {
      mood: Mood
      frame: number
      bubble: string[] | null
    }
  }
}
