# PulseDeck

Local-first system and service telemetry inspector built with TypeScript, Node.js, SQLite, Fastify, React, and Vite.

## Quick Start

### 1. Install & Build

```bash
npm install
npm run build
npm run build:web
npm link
pulsedeck init
pulsedeck status
pulsedeck rules check
pulsedeck snapshot create baseline
pulsedeck snapshot create after-load
pulsedeck snapshot diff baseline after-load
pulsedeck serve