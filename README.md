# PulseDeck

**Local-first system telemetry, point-in-time snapshot diffs, and threshold rule checks — backed by SQLite, Fastify, and React.**

PulseDeck gives developers, sysadmins, and lab/edge operators a fast, zero-cloud way to capture host state (`CPU`, `memory`, `disk`, top processes), compare pre/post-change snapshots, and evaluate threshold rules from either the CLI or a local web dashboard.

## Why PulseDeck?

- **Zero-Cloud & Offline-First:** Runs locally on a single SQLite database (`~/.pulsedeck/pulsedeck.db`) with no external agents, SaaS accounts, or network dependencies.
- **Actionable Snapshot Diffs:** Capture named baselines (`pulsedeck snapshot create pre-deploy`) and export concrete deltas (`text`, `json`, or `markdown`) after workload or configuration changes.
- **Declarative Threshold Rules:** Evaluates `cpu.usagePercent`, `memory.usedPercent`, and `disk.usedPercent` against configurable `warn` and `critical` limits.
- **CLI + Local Web UI:** Scriptable JSON/Markdown CLI outputs paired with a Fastify API and React dashboard (`pulsedeck serve`).

## Quick Start

### 1. Install & Build

```bash
npm install
npm run build
npm run build:web
npm link
# Initialize local config and default rules (CPU, Memory, Disk)
pulsedeck init

# Capture a baseline snapshot before a change
pulsedeck snapshot create baseline --notes "before workload test"

# Inspect full snapshot telemetry
pulsedeck snapshot show baseline

# Run threshold checks
pulsedeck rules check

# Capture a second snapshot and generate a Markdown diff
pulsedeck snapshot create after-load
pulsedeck snapshot diff baseline after-load --format markdown

# Start the local web dashboard (http://127.0.0.1:4310)
pulsedeck serve
```
