import { atom, read, update } from 'claude-code'
import type { Register, Timer } from 'claude-code'

import type { Mood } from '../types'
import { CAT, PEOPLE } from './quotes'

const mood = atom({ plugin: 'kravcik-buddy-cat', key: 'mood' } as const, 'idle')
const frame = atom({ plugin: 'kravcik-buddy-cat', key: 'frame' } as const, 0)
const bubble = atom({ plugin: 'kravcik-buddy-cat', key: 'bubble' } as const, null)

// ---------- kresba ----------

const CAT_ROWS = 9
const CAT_COLS = 24
const BUBBLE_WIDTH = 26
const BUBBLE_MIN_WIDTH = 12
// kolik řádků má kočka k dobru, když stojí vedle promptu místo nad ním
const PROMPT_ROWS = 3

const FACES: Record<Mood, { eyes: string; mouth: string }> = {
  idle: { eyes: '_  _', mouth: 'x' },
  working: { eyes: 'ʌ  ʌ', mouth: 'x' },
  sleep: { eyes: '-  -', mouth: 'x' },
  context: { eyes: 'O  O', mouth: 'o' },
  conflict: { eyes: 'x  x', mouth: '^' },
  error: { eyes: '>  <', mouth: '^' },
}

// řádky 4 až 9: 0 = klidový střed, 1..8 = plynulá S-vlna od kořene ke špičce
const TAILS = [
  ['   _      ', '  | |    ', '  | |   ', '  | |  ', '  | \\__', '   \\___'],
  ['  _       ', ' \\ \\     ', '  | |   ', '  | |  ', '  | \\__', '   \\___'],
  ['   _      ', '  \\ \\    ', '   | |  ', '  / /  ', '  | \\__', '   \\___'],
  ['    _     ', '   \\ \\   ', '   / /  ', '  / /  ', '  | \\__', '   \\___'],
  ['     _    ', '    | |  ', '   / /  ', '  / /  ', '  | \\__', '   \\___'],
  ['    _     ', '   / /   ', '  | |   ', '  | |  ', '  | \\__', '   \\___'],
  ['   _      ', '  / /    ', ' | |    ', ' | |   ', '  \\ \\__', '   \\___'],
  ['  _       ', ' | |     ', ' | |    ', ' | |   ', '  \\ \\__', '   \\___'],
  ['          ', ' _       ', '\\ \\     ', ' \\ \\   ', '  \\ \\__', '   \\___'],
] as const

// práce: plná S-vlna se zpomalením v krajích; chyba/konflikt: prudké švihání; klid: občasné líné zhoupnutí špičky
const WORK_WAG = [2, 3, 4, 4, 5, 6, 7, 8, 8, 1]
const LASH_WAG = [2, 4, 5, 6, 8, 1]
const TWITCH_WAG = [...Array<number>(14).fill(0), 1, 0, 5, 0, 1, 0]
const IDLE_WAG = [...Array<number>(40).fill(0), 1, 1, 1, 0, 0, 5, 5, 5]

function tailFrame(m: Mood, tick: number): number {
  const seq =
    m === 'working' ? WORK_WAG
    : m === 'error' || m === 'conflict' ? LASH_WAG
    : m === 'context' ? TWITCH_WAG
    : m === 'idle' ? IDLE_WAG
    : null
  return seq ? (seq[tick % seq.length] ?? 0) : 0
}

function drawCat(m: Mood, f: number): string[] {
  const { eyes, mouth } = FACES[m]
  const tail = TAILS[m === 'sleep' ? 0 : f % TAILS.length] ?? TAILS[0]

  return [
    '             ______' + (m === 'sleep' ? '  z Z' : ''),
    '           />      7',
    `           |  ${eyes} |`,
    `${tail[0]}/\\_= ${mouth} =/`,
    `${tail[1]}/        |`,
    `${tail[2]}/   \\    /`,
    `${tail[3]}|    | | |`,
    `${tail[4]}|    | | |`,
    `${tail[5]}\\_____\\_)_)`,
  ]
}

// ---------- hlášky ----------

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)] as T
}

function wrap(text: string, width: number, maxLines = Infinity): string[] {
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

type Fitted = { lines: string[]; hasBorder: boolean }

// co nejužší bublina, která se vejde na výšku; když to nejde s rámečkem, tak bez něj
function fitBubble(parts: string[], maxWidth: number, maxRows: number): Fitted | null {
  if (maxWidth < BUBBLE_MIN_WIDTH || maxRows < 1) return null
  for (let width = Math.min(BUBBLE_WIDTH, maxWidth); width <= maxWidth; width++) {
    const lines = parts.flatMap(p => wrap(p, width))
    if (lines.length + 2 <= maxRows) return { lines, hasBorder: true }
  }
  const lines = wrap(parts.join(' '), maxWidth)
  return lines.length <= maxRows ? { lines, hasBorder: false } : null
}

function personQuote(): string[] {
  const name = pick(Object.keys(PEOPLE))
  return [`${name} by řekl:`, `„${pick(PEOPLE[name] ?? ['…'])}“`]
}

function catQuote(m: Mood): string[] {
  return [pick(CAT[m])]
}

// ---------- chování ----------

const TICK_MS = 160
const SAY_MS = 8_000
const SLEEP_AFTER_MS = 10 * 60_000
const CONTEXT_WARN = 80

export const register: Register = on => {
  let hideTimer: Timer | undefined
  let chatterTimer: Timer | undefined
  let lastActive = 0
  let tick = 0
  let hasConflict = false
  let wasContextFull = false
  // say() žije v session.start (potřebuje jeho $); ostatní hooky ho volají přes tohle
  let sayRef: ((lines: string[]) => Promise<void>) | undefined

  on('session.start', async ($, e, next) => {
    lastActive = await $.clock.now()
    tick = 0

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
      if (m === 'idle' && (await $.clock.now()) - lastActive > SLEEP_AFTER_MS) {
        await update($, mood, () => 'sleep')
        if ((await read($, frame)) !== 0) await update($, frame, () => 0)
        return
      }
      if (m === 'sleep') return

      const nextFrame = tailFrame(m, tick++)
      if (nextFrame !== (await read($, frame))) {
        await update($, frame, () => nextFrame)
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
      if (!hasConflict && (await read($, mood)) !== 'working') {
        tick = 0
        await update($, mood, () => 'working')
      }
      return next(e)
    }

    if (hasConflict) {
      if ((await read($, mood)) !== 'conflict') {
        tick = 0
        await update($, mood, () => 'conflict')
      }
      return next(e)
    }

    tick = 0
    const percent = (await $.session.usage()).context.percent ?? 0
    const isFull = percent >= CONTEXT_WARN
    await update($, mood, () => (isFull ? 'context' : 'idle'))
    if ((await read($, frame)) !== 0) await update($, frame, () => 0)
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
      tick = 0
      await update($, mood, () => 'conflict')
      await sayRef?.(catQuote('conflict'))
    } else if (ran.deny === undefined && ran.isError === true && !hasConflict) {
      tick = 0
      await update($, mood, () => 'error')
      $.clock.after(3_000, async () => {
        if ((await read($, mood)) === 'error') {
          tick = 0
          await update($, mood, () => 'working')
        }
      })
      if (Math.random() < 0.5) await sayRef?.(catQuote('error'))
    }
    }
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { Box, Text } = $.ui.resolve(e)
    const m = await read($, mood)
    const f = await read($, frame)
    const parts = await read($, bubble)

    // kočka sedí nad promptem; když se tam nevejde, postaví se vedle něj
    const isAbove = e.props.floatRows >= CAT_ROWS && e.props.floatColumns >= CAT_COLS
    if (!isAbove && e.props.maxColumns < CAT_COLS) return next(e)

    // když je málo i vedle promptu, ubírá se odspodu, aby byla vždy vidět hlava
    const rows = isAbove ? CAT_ROWS : Math.min(CAT_ROWS, e.props.floatRows + PROMPT_ROWS)
    const place = isAbove ? ({ anchor: 'above' } as const) : { bottom: 0 }
    // mezera u kočky + rámeček a odsazení = 5 sloupců
    const said = parts && fitBubble(parts, e.props.floatColumns - CAT_COLS - 5, e.props.floatRows)
    // když se bublina nevejde nikam, hláška na chvíli nahradí kočku
    const instead = parts && !said ? wrap(parts.join(' '), CAT_COLS, rows) : null
    const saidRows = said ? said.lines.length + (said.hasBorder ? 2 : 0) : 0

    return (
      <Box width={isAbove ? 0 : CAT_COLS} height={1}>
        {said && (
          <Box
            position="absolute"
            anchor="above"
            bottom={isAbove ? Math.max(0, CAT_ROWS - saidRows) : 0}
            right={CAT_COLS + 1}
            {...(said.hasBorder ? { borderStyle: 'round' as const } : { backgroundColor: 'userMessageBackground' as const })}
            paddingX={1}
            flexDirection="column"
          >
            {said.lines.map((l, i) => (
              <Text bold={i === 0 && said.lines.length > 1 && l.endsWith('řekl:')}>{l}</Text>
            ))}
          </Box>
        )}
        <Box position="absolute" {...place} right={0} flexDirection="column" width={CAT_COLS}>
          {(instead ?? drawCat(m, f))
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
