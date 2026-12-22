import { atom, read, update } from 'claude-code'
import type { Register, Timer } from 'claude-code'

import type { Mood } from '../types'
import { CAT, PEOPLE } from './quotes'

const mood = atom({ plugin: 'kravcik-buddy-cat', key: 'mood' } as const, 'idle')
const frame = atom({ plugin: 'kravcik-buddy-cat', key: 'frame' } as const, 0)
const bubble = atom({ plugin: 'kravcik-buddy-cat', key: 'bubble' } as const, null)

// ---------- kresba ----------

const CAT_ROWS = 9
const CAT_COLS = 23
const BUBBLE_WIDTH = 26
// kolik řádků má kočka k dobru, když stojí vedle promptu místo nad ním
const PROMPT_ROWS = 3

const FACES: Record<Mood, { eyes: string; mouth: string }> = {
  idle: { eyes: '_  _', mouth: 'x' },
  working: { eyes: 'o  o', mouth: 'x' },
  sleep: { eyes: '-  -', mouth: 'x' },
  context: { eyes: 'O  O', mouth: 'o' },
  conflict: { eyes: 'x  x', mouth: '^' },
  error: { eyes: '>  <', mouth: '^' },
}

// řádky 5 a 6: ocas vlevo / střed / vpravo
const TAILS = [
  [' _      /        |', '\\ \\    /   \\    /'],
  ['  _     /        |', ' | |   /   \\    /'],
  ['   _    /        |', '  / /  /   \\    /'],
]
const WAG = [1, 0, 1, 2]

function drawCat(m: Mood, f: number): string[] {
  const { eyes, mouth } = FACES[m]
  const tail = TAILS[m === 'working' ? (WAG[f % WAG.length] ?? 1) : 1] ?? TAILS[1]!

  return [
    '            ______' + (m === 'sleep' ? '  z Z' : ''),
    '          />      7',
    `          |  ${eyes} |`,
    `        /\` =__${mouth} _/`,
    tail[0]!,
    tail[1]!,
    ' | |  |    | | |',
    ' | \\__|    | | |',
    '  \\___\\_____\\_)__)',
  ]
}

// ---------- hlášky ----------

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)] as T
}

function wrap(text: string, width = BUBBLE_WIDTH, maxLines = 4): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    if (line && (line + ' ' + word).length > width) {
      lines.push(line)
      line = word
    } else {
      line = line ? line + ' ' + word : word
    }
    while (line.length > width) {
      lines.push(line.slice(0, width))
      line = line.slice(width)
    }
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = (lines[maxLines - 1] ?? '').slice(0, width - 1) + '…'
  }
  return lines
}

function personQuote(): string[] {
  const name = pick(Object.keys(PEOPLE))
  return [`${name} by řekl:`, ...wrap(`„${pick(PEOPLE[name] ?? ['…'])}“`)]
}

function catQuote(m: Mood): string[] {
  return wrap(pick(CAT[m]))
}

// ---------- chování ----------

const TICK_MS = 400
const SAY_MS = 8_000
const SLEEP_AFTER_MS = 10 * 60_000
const CONTEXT_WARN = 80

export const register: Register = on => {
  let hideTimer: Timer | undefined
  let chatterTimer: Timer | undefined
  let lastActive = 0
  let hasConflict = false
  let wasContextFull = false
  // say() žije v session.start (potřebuje jeho $); ostatní hooky ho volají přes tohle
  let sayRef: ((lines: string[]) => Promise<void>) | undefined

  on('session.start', async ($, e, next) => {
    lastActive = await $.clock.now()

    const say = async (lines: string[]) => {
      hideTimer?.cancel()
      await update($, bubble, () => lines)
      hideTimer = $.clock.after(SAY_MS, () => void update($, bubble, () => null))
    }

    const chatter = () => {
      const wait = (3 + Math.random() * 5) * 60_000
      chatterTimer = $.clock.after(wait, async () => {
        const m = await read($, mood)
        if (m !== 'sleep') await say(Math.random() < 0.5 ? personQuote() : catQuote(m))
        chatter()
      })
    }
    chatterTimer?.cancel()
    chatter()

    $.clock.every(TICK_MS, async () => {
      const m = await read($, mood)
      if (m === 'working') {
        await update($, frame, f => (f + 1) % 1000)
      } else if (m === 'idle' && (await $.clock.now()) - lastActive > SLEEP_AFTER_MS) {
        await update($, mood, () => 'sleep')
      }
    })

    sayRef = say

    await $.command.register({
      name: 'kocka',
      description: 'Ať kočka něco řekne',
    })

    return next(e)
  })

  on('command.run', { command: 'kocka' }, async $ => {
    const m = await read($, mood)
    await sayRef?.(Math.random() < 0.5 ? personQuote() : catQuote(m === 'sleep' ? 'idle' : m))
    return { text: 'Mňau.' }
  })

  on('prompt.submit', ($, e, next) => {
    hasConflict = false
    return next(e)
  }).catch(($, e, next) => (next.called ? undefined : next(e)))

  on('session.state', async ($, e, next) => {
    lastActive = await $.clock.now()

    if (e.status === 'busy') {
      if (!hasConflict) await update($, mood, () => 'working')
      return next(e)
    }

    if (hasConflict) {
      await update($, mood, () => 'conflict')
      return next(e)
    }

    const percent = (await $.session.usage()).context.percent ?? 0
    const isFull = percent >= CONTEXT_WARN
    await update($, mood, () => (isFull ? 'context' : 'idle'))
    if (isFull && !wasContextFull) await sayRef?.(catQuote('context'))
    wasContextFull = isFull

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    // kočka nesmí nikdy pokazit výsledek nástroje
    try {
      await react(ran)
    } catch {}
    return ran

    async function react(ran: Awaited<ReturnType<typeof next>>) {
    if (e.tool === 'Bash' && ran.deny === undefined && JSON.stringify(ran.result ?? '').includes('CONFLICT')) {
      hasConflict = true
      await update($, mood, () => 'conflict')
      await sayRef?.(catQuote('conflict'))
    } else if (ran.deny === undefined && ran.isError === true && !hasConflict) {
      await update($, mood, () => 'error')
      $.clock.after(3_000, async () => {
        if ((await read($, mood)) === 'error') await update($, mood, () => 'working')
      })
      if (Math.random() < 0.5) await sayRef?.(catQuote('error'))
    }
    }
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { Box, Text } = $.ui.resolve(e)
    const m = await read($, mood)
    const f = await read($, frame)
    const lines = await read($, bubble)

    // kočka sedí nad promptem; když se tam nevejde, postaví se vedle něj
    const isAbove = e.props.floatRows >= CAT_ROWS && e.props.floatColumns >= CAT_COLS
    if (!isAbove && e.props.maxColumns < CAT_COLS) return next(e)

    // když je málo i vedle promptu, ubírá se odspodu, aby byla vždy vidět hlava
    const rows = isAbove ? CAT_ROWS : Math.min(CAT_ROWS, e.props.floatRows + PROMPT_ROWS)
    const place = isAbove ? ({ anchor: 'above' } as const) : { bottom: 0 }
    const showBubble =
      lines !== null &&
      e.props.floatColumns >= CAT_COLS + BUBBLE_WIDTH + 5 &&
      e.props.floatRows >= lines.length + 2

    return (
      <Box width={isAbove ? 0 : CAT_COLS} height={1}>
        {showBubble && (
          <Box
            position="absolute"
            anchor="above"
            bottom={isAbove ? Math.max(0, CAT_ROWS - lines.length - 2) : 0}
            right={CAT_COLS + 1}
            borderStyle="round"
            paddingX={1}
            flexDirection="column"
          >
            {lines.map((l, i) => (
              <Text bold={i === 0 && lines.length > 1 && l.endsWith('řekl:')}>{l}</Text>
            ))}
          </Box>
        )}
        <Box position="absolute" {...place} right={0} flexDirection="column" width={CAT_COLS}>
          {drawCat(m, f)
            .slice(0, rows)
            .map(l => (
              <Text color={m === 'conflict' || m === 'error' ? 'error' : undefined} dimColor={m === 'sleep'}>
                {l}
              </Text>
            ))}
        </Box>
      </Box>
    )
  })
}
