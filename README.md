# Claude Cockpit

**Your Claude Code flight deck.**

Claude Cockpit is a bar above your Claude Code prompt that shows live **context**, **5-hour**, and **7-day** usage as rings, tells you whether your **prompt cache** is warm, and rewrites your draft into a stronger prompt at one press — all from Claude Code's own numbers, with **no extra model calls** until you ask for one.

Works in both the terminal and the Claude Code Desktop app.

> **Unofficial.** This is a community plugin. It is not made by, affiliated with, or endorsed by Anthropic.

---

## What it does

Claude Code already tracks how full your context window is, how much of your usage limits you've spent, and whether your prompt cache is still warm — but those numbers are scattered or hidden. Claude Cockpit puts them in one glance-able bar, right where you're typing, and adds a button that turns a rough draft into a sharper prompt.

- **Three usage rings** — real donut rings in the Desktop app, compact block gauges in the terminal:
  - **Context** — how much of the current model's context window is in use.
  - **5-hour** — how much of your rolling 5-hour usage limit you've used.
  - **7-day** — how much of your rolling 7-day usage limit you've used.
  - Each ring is **green under 70%**, **amber under 90%**, **red above**. A ring reads `–` until Claude Code has a figure for it (usage windows only report after the first response, and only on plans that surface them).
- **Prompt cache** — `● cache warm 47m` with the minutes left before it lapses (the cache stays warm for up to an hour after your last request), or `○ cache cold`.
- **Master Prompt** — press the button (or hotkey `m` while the bar has focus). It reads your current draft, rewrites it into a stronger, more ambitious version using your current session model, and puts the result **back in the prompt box** so you can read and edit it before you send. It never auto-sends.

### What it looks like (terminal)

```
CTX ██████░░░░ 58%   5H ███░░░░░░░ 27%   7D █░░░░░░░░░ 9%   ● cache warm 42m        [ Master prompt ]
```

In the Desktop app the three gauges render as colored donut rings with labels beneath, and Master Prompt is a native button on the right.

## Why it exists

When a long session starts to drag, the questions are always the same: *How close am I to compacting? How much of my limit is left before I get throttled? Is my cache still warm, or am I about to pay to re-read everything?* Those answers exist inside Claude Code — Cockpit just surfaces them where you can act on them, without spending a single token to do it. The Master Prompt button is the one place it *does* call the model, and only when you press it.

## Install

At the prompt of a **terminal** Claude Code session:

```
/plugin install cockpit-for-claude-code --marketplace adada1r1r/claude-cockpit
```

You'll be asked to add the marketplace (`github:adada1r1r/claude-cockpit`) — press `y` — then pick a scope (the **user** scope, chosen with Enter, enables it in every session). The bar appears above your prompt immediately; no restart needed.

From a **shell**:

```
claude plugin install cockpit-for-claude-code --marketplace adada1r1r/claude-cockpit
```

In the **Desktop app** (where `/plugin` isn't available): click the **+** next to the prompt box → **Plugins** → **Add marketplace** with `adada1r1r/claude-cockpit` → **Add plugin**.

## Usage

Once installed there's nothing to configure — the bar is live above your prompt.

- Glance at the three rings to see context fill and how much of your 5-hour / 7-day limits you've used.
- Watch the cache readout: while it says `warm` with minutes left, re-sending keeps serving your conversation from cache; once it's `cold`, the next request re-caches.
- Type a rough draft, then click **Master prompt** (or press `m` while the bar has focus). Read the rewritten prompt it drops into the box, tweak if you like, and send when you're happy.

## How it works (and what it costs)

Cockpit is a Claude Code hooks module. It reads figures from Claude Code's own APIs:

- `$.session.usage()` — context fill, rate-limit windows, and prompt-cache state (the free, status-line read; **no model call**).
- `session.measure` events and a 30-second timer keep the bar current, including the cache countdown while you're idle.
- The **only** model call it ever makes is the Master Prompt rewrite, triggered by your press, using `$.prompt.read()` → `$.model.complete()` → `$.prompt.fill()`.

So the bar itself is free; the button costs one normal request, on your current model, when you click it.

## Development

Clone the repo and run it straight from the folder:

```
git clone https://github.com/adada1r1r/claude-cockpit
claude --plugin-dir ./claude-cockpit
```

(Or add the folder's path to the `CLAUDE_CODE_PLUGIN_DIRS` environment variable.)

Validate and test:

```
claude plugin validate ./claude-cockpit
claude plugin test ./claude-cockpit
```

Layout:

```
.claude-plugin/plugin.json       manifest (name, version, types contract)
.claude-plugin/marketplace.json  makes this repo installable with one line
hooks/hooks.json                 names the hooks module
hooks/register.tsx               the mod: usage rings, cache, Master Prompt
hooks/register.test.tsx          tests (render on every surface + the rewrite flow)
types/index.d.ts                 the $.state contract for the bar's snapshot
```

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © adada1r1r
