import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Snapshot } from '../types'

const snapshot = atom({ plugin: 'cockpit-for-claude-code', key: 'snapshot' } as const, null as Snapshot | null)
const busy = atom({ plugin: 'cockpit-for-claude-code', key: 'busy' } as const, false)

const EMPTY: Snapshot = {
  tick: 0,
  contextPercent: null,
  fiveHour: null,
  sevenDay: null,
  cacheWarm: false,
  cacheMinutesLeft: null,
}

// The only model call this mod ever makes is the Master prompt rewrite, and it
// happens only when the person presses the button.
const MASTER_SYSTEM = `You rewrite a draft prompt into a single, stronger, more ambitious version of itself.

Rules:
- Preserve the person's intent and every concrete detail they gave (names, numbers, files, constraints). Never drop them.
- Raise the ambition: make the goal explicit, ask for the complete, production-quality result, with edge cases handled and the work verified.
- Add only structure the draft already implies (context, task, constraints, definition of done). Do not invent facts, requirements, or scope the person did not imply.
- Keep it in the first person, as if the person is speaking. Keep it tight — no padding.
- Output ONLY the rewritten prompt. No preamble, no explanation, no commentary, no code fences, no surrounding quotes.`

function pctText(v: number | null): string {
  return v == null ? '\u2013' : `${Math.round(Math.max(0, Math.min(100, v)))}%`
}

// Green under 70%, amber under 90%, red above. hex drives the SVG arc; token is
// a theme color for terminal text so it tracks the person's theme.
function level(v: number | null): { hex: string; token: string } {
  if (v == null) return { hex: '#8b949e', token: 'subtle' }
  if (v < 70) return { hex: '#3fb950', token: 'success' }
  if (v < 90) return { hex: '#d29922', token: 'warning' }
  return { hex: '#f85149', token: 'error' }
}

// A donut ring for graphical surfaces. The percentage is drawn as Text beneath
// the ring (not inside the SVG) so it reads correctly in both light and dark.
function ringSvg(v: number | null, hex: string): string {
  const p = v == null ? 0 : Math.max(0, Math.min(100, v))
  const r = 22
  const c = 2 * Math.PI * r
  const filled = (c * p) / 100
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56">` +
    `<circle cx="28" cy="28" r="${r}" fill="none" stroke="#8b949e" stroke-opacity="0.3" stroke-width="6"/>` +
    `<circle cx="28" cy="28" r="${r}" fill="none" stroke="${hex}" stroke-width="6" stroke-linecap="round" ` +
    `stroke-dasharray="${filled.toFixed(2)} ${(c - filled).toFixed(2)}" transform="rotate(-90 28 28)"/>` +
    `</svg>`
  )
}

// A ten-cell block gauge for the terminal.
function bar(v: number | null): string {
  const p = v == null ? 0 : Math.max(0, Math.min(100, v))
  const n = Math.round(p / 10)
  return '\u2588'.repeat(n) + '\u2591'.repeat(10 - n)
}

function stripFence(s: string): string {
  const t = s.trim()
  const m = /^```[^\n]*\n([\s\S]*?)\n```$/.exec(t)
  const inner = m?.[1]
  return (inner ?? t).trim()
}

// Reads Claude Code's own figures. No model call — $.session.usage() with no
// args is the free status-line read.
async function refresh($: any): Promise<void> {
  try {
    const u = await $.session.usage()
    const now = await $.clock.now()
    const rl: any[] = Array.isArray(u.rateLimits) ? u.rateLimits : []
    const find = (k: string): number | null => {
      const row = rl.find(x => x && x.kind === k)
      return row && typeof row.percentUsed === 'number' ? row.percentUsed : null
    }
    const pc = u.promptCache
    let warm = false
    let mins: number | null = null
    if (pc && pc.isWarm && typeof pc.expiresAt === 'number') {
      const left = pc.expiresAt - now
      if (left > 0) {
        warm = true
        mins = Math.max(1, Math.ceil(left / 60000))
      }
    }
    const snap: Snapshot = {
      tick: now,
      contextPercent: u.context && typeof u.context.percent === 'number' ? u.context.percent : null,
      fiveHour: find('five_hour'),
      sevenDay: find('seven_day'),
      cacheWarm: warm,
      cacheMinutesLeft: mins,
    }
    await update($, snapshot, () => snap)
  } catch {
    // No session bound yet, or the host keeps no figures. Keep the last snapshot.
  }
}

async function runMaster($: any): Promise<void> {
  if (await read($, busy)) return
  const box = await $.prompt.read()
  const draft = (box && typeof box.text === 'string' ? box.text : '').trim()
  if (!draft) {
    $.ui.toast('Type a draft in the prompt box, then press Master prompt.')
    return
  }
  await update($, busy, () => true)
  try {
    $.ui.toast('Master prompt: rewriting your draft\u2026')
    let model = ''
    try {
      model = await $.session.model()
    } catch {
      model = ''
    }
    if (!model) model = 'sonnet'
    const r = await $.model.complete({
      model,
      system: MASTER_SYSTEM,
      prompt: draft,
      maxTokens: 2048,
      timeoutMs: 90_000,
    })
    if (r.isAnswered && typeof r.text === 'string' && r.text.trim()) {
      const out = stripFence(r.text)
      const filled = await $.prompt.fill({ text: out, mode: 'replace' })
      $.ui.toast(
        filled && filled.isFilled
          ? 'Rewritten \u2014 read it in the box before you send.'
          : 'Could not write to the prompt box right now.',
      )
    } else {
      const why = r.isAnswered ? 'empty reply' : String(r.reason)
      $.ui.toast(`Master prompt could not rewrite the draft (${why}).`)
    }
  } finally {
    await update($, busy, () => false)
  }
}

export const register: Register = on => {
  let started = false

  on('session.start', async ($, e, next) => {
    await refresh($)
    if (!started) {
      started = true
      $.clock.every(30_000, () => {
        void refresh($)
      })
    }
    return next(e)
  })

  // Fires whenever the context, rate limits, cost or prompt cache move.
  on('session.measure', async ($, e, next) => {
    await refresh($)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const snap = (await read($, snapshot)) ?? EMPTY
    const isBusy = await read($, busy)
    const ui = $.ui.resolve(e)
    const { Box, Text, Button } = ui

    const button = (
      <Button
        key="master"
        variant="primary"
        hotkey="m"
        onPress={async () => {
          await runMaster($)
        }}
      >
        {isBusy ? 'Rewriting\u2026' : 'Master prompt'}
      </Button>
    )

    const cache = snap.cacheWarm ? (
      <Text color="success">
        {'\u25CF'} cache warm {snap.cacheMinutesLeft}m
      </Text>
    ) : (
      <Text dimColor>{'\u25CB'} cache cold</Text>
    )

    if (e.surface === 'terminal') {
      const gauge = (label: string, v: number | null) => (
        <Text key={label}>
          <Text dimColor>{label} </Text>
          <Text color={level(v).token}>{bar(v)}</Text>
          <Text dimColor> {pctText(v)}</Text>
        </Text>
      )
      return (
        <Box flexDirection="row" width="100%" justifyContent="space-between" alignItems="center" gap="md">
          <Box flexDirection="row" gap="md" alignItems="center">
            {gauge('CTX', snap.contextPercent)}
            {gauge('5H', snap.fiveHour)}
            {gauge('7D', snap.sevenDay)}
            {cache}
          </Box>
          {button}
        </Box>
      )
    }

    const Svg: any = (ui as any).Svg
    const ring = (label: string, v: number | null) => (
      <Box key={label} flexDirection="column" alignItems="center" gap="xs">
        <Svg source={ringSvg(v, level(v).hex)} alt={`${label} usage ${pctText(v)}`} width={52} height={52} />
        <Text size="caption" dimColor>
          {label} {pctText(v)}
        </Text>
      </Box>
    )
    return (
      <Box flexDirection="row" width="100%" justifyContent="space-between" alignItems="center" gap="md">
        <Box flexDirection="row" gap="md" alignItems="center">
          {ring('Context', snap.contextPercent)}
          {ring('5-hour', snap.fiveHour)}
          {ring('7-day', snap.sevenDay)}
          {cache}
        </Box>
        {button}
      </Box>
    )
  })
}
