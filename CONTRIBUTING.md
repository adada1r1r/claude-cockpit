# Contributing to Claude Cockpit

Thanks for your interest! This is a small, single-purpose Claude Code mod, so contributions are easy to review when they stay focused.

## Getting set up

1. Fork and clone the repo.
2. Run it straight from the folder in a terminal Claude Code session:
   ```
   claude --plugin-dir ./claude-cockpit
   ```
   The folder hot-reloads: edit a file, and the mod reloads when the current turn ends.
3. Before opening a PR, make sure it validates, type-checks, and passes tests:
   ```
   claude plugin validate ./claude-cockpit
   claude plugin test ./claude-cockpit
   ```
   `validate` type-checks the module against the generated API types; keep it warning-clean apart from the catalog notes (icon/author).

## Project layout

| Path | What it is |
|---|---|
| `.claude-plugin/plugin.json` | Manifest: name, version, `types` contract. |
| `.claude-plugin/marketplace.json` | Makes the repo installable with one line. |
| `hooks/hooks.json` | Points to the hooks module. |
| `hooks/register.tsx` | The whole mod: the `AbovePrompt` bar, the usage/cache refresh, and the Master Prompt handler. |
| `hooks/register.test.tsx` | Tests: the bar renders on every surface, yields to a survey, and the rewrite round-trips. |
| `types/index.d.ts` | The `$.state` contract (`PluginState['claude-cockpit']`). |

## Conventions

- **Keep the bar free.** The only model call in the whole mod is the Master Prompt rewrite, and it must stay gated behind an explicit button press. Anything that reads usage/cache must use the free `$.session.usage()` read — never a model call on a timer or on render.
- **Both surfaces.** The bar must render in the terminal (no SVG — block gauges) and in graphical surfaces (SVG donut rings). If you touch rendering, branch on `e.surface` and keep both paths working, and update the test that mounts on all four surfaces.
- **Fail soft.** Reads are wrapped so a missing session or missing figures leave the last snapshot in place rather than throwing. Keep new reads defensive.
- **State goes through the contract.** Any new `$.state` key must be declared in `types/index.d.ts` under `claude-cockpit`, or validation will reject it.

## Pull requests

- One focused change per PR, with a clear title and description of the behavior change.
- Include or update a test for anything that changes rendering or the Master Prompt flow.
- Note in the PR if you changed what shows on either surface, ideally with a before/after snippet.

## Reporting issues

Open an issue with your OS, whether you're in the terminal or Desktop app, your Claude Code version (`claude --version`), and what you saw versus expected. For rendering bugs, a copy of the bar's line (terminal) or a screenshot (Desktop) helps a lot.
