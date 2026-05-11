# Materials Mission Control

A long-horizon, multi-agent workspace for materials engineering and battery
manufacturing teams. Engineers describe a real problem ("scrap on dry-electrode
Line 2 increased after mixer maintenance"), and Mission Control launches a
fleet of specialist agents in parallel — Root Cause, Supplier Batch, Process
Telemetry, Vision/Defect, Degradation, Next-Best-Experiment, Process Window,
Qualification, and a final Synthesizer. Each agent executes real tools over
seeded process data, produces structured artifacts (root-cause reports,
experiment plans, process windows, qualification dossiers), and streams its
progress live into the UI. Reviewers approve, reject, or request revisions on
high-risk artifacts before the mission can complete.

The product ships a deterministic, fully runnable demo via a built-in
**Local Mock Provider**, so you can experience the entire workflow without any
LLM API keys. Plug in OpenAI, Anthropic, Gemini, or a Bedrock-compatible
endpoint to swap in a real model — every other layer (tools, runtime,
artifacts, RBAC, approvals, SSE streaming) is identical.

## Quick start (Docker, recommended)

```bash
cp .env.example .env
docker compose up --build
```

Then open <http://localhost:3000>.

The app container will:

1. Run pending Prisma migrations against Postgres.
2. Seed the deterministic "Dry Electrode Scale-Up / Line 2" demo dataset.
3. Start the Next.js app on port 3000.
4. Spin up a sibling worker that consumes the BullMQ queues for agent
   orchestration.

Sign in with the demo credentials shown on the login page:

- email: `demo@materials.ai`
- password: `password123`

Click **Launch demo mission** in the sidebar (or `⌘K → Launch demo mission`)
to spin up the full 7-agent investigation against the seeded scenario. Watch
agents stream in the kanban, click into one to see its tool calls, then open
the produced artifacts to review/approve them.

## Quick start (local, no Docker)

You will need Postgres 16 and Redis 7 running locally.

```bash
pnpm install
cp .env.example .env.local
# point DATABASE_URL/REDIS_URL at your local services
pnpm prisma:generate
pnpm prisma:migrate:dev
pnpm db:seed
pnpm worker:dev      # in one terminal
pnpm dev             # in another
```

## Architecture

```mermaid
flowchart LR
  UI[Next.js 15 app] -- POST --> API[/API routes/]
  API -- jobs --> Q((BullMQ on Redis))
  Q --> WORKER[Agent worker]
  WORKER -- LLM --> MP[Model provider]
  MP -. mock .-> WORKER
  WORKER -- tools --> TR[Tool registry]
  TR --> DB[(Postgres / Prisma)]
  WORKER -- pub --> R((Redis pub/sub))
  R -- SSE --> UI
  WORKER -- writes --> DB
  API -- reads --> DB
```

- Frontend: Next.js 15 App Router, TypeScript strict, Tailwind CSS, shadcn/ui,
  Radix primitives, Lucide icons, Recharts, React Flow, TanStack Table.
- Backend: Next.js API routes + sibling Node `worker/` process. Postgres 16
  via Prisma 5. Redis 7 for BullMQ queues + SSE pub/sub. Auth.js v5 with a
  credentials provider and Argon2 hashes.
- Agent runtime: a state machine (`queued → planning → running →
  (waiting_approval ↔ running) → completed/failed/cancelled`), durable
  checkpointing into `AgentRun`/`AgentEvent`/`ToolCall`, parallel execution
  via BullMQ workers, budget + tool-call limits, and human-in-the-loop
  approvals.
- Model providers: a pluggable interface in `lib/model-providers/`. Five
  implementations ship: `LocalMockProvider` (deterministic, fully wired),
  OpenAI, Anthropic, Google Gemini, and an AWS Bedrock stub.
- Tool registry: ~30 strongly-typed tools in `lib/tools/{data,analysis,artifact,system}/`,
  each with a Zod input schema, RBAC permission, cost estimate, timeout, audit
  trail, and a real implementation over the Prisma data layer.

## The demo scenario

A seeded "Dry Electrode Scale-Up / Line 2" project with:

- 5 material batches (PTFE-204, CB-17 with shifted D90 tail, GR-882, SI-042,
  NMC-811-59).
- 12 process runs spanning a mixer maintenance event on day 7.
- 8 electrode rolls with adhesion/defect-rate shifts post-maintenance.
- 6 cell lots showing an 8 percentage-point scrap increase post-maintenance.
- 30 test results, 20 defect images, 4 field outcomes.

The seed is sized so that the agents can correctly converge on:

> reduced cumulative shear energy after mixer maintenance + CB-17 D90 tail
> shift → adhesion drop → delamination → impedance rise → 8 pp scrap increase.

## Plugging in a real model provider

Set the relevant environment variables and switch the default provider:

```bash
DEFAULT_MODEL_PROVIDER=openai
DEFAULT_MODEL_NAME=gpt-4o
OPENAI_API_KEY=sk-...
```

Per-agent overrides can be inspected and reset from the **Settings → Agent
templates** page.

## Testing

```bash
pnpm test              # vitest unit tests
pnpm test:integration  # vitest integration (requires Postgres/Redis)
pnpm test:e2e          # playwright (requires the app + worker running)
```

Unit tests cover the statistics primitives, RBAC, the LocalMockProvider, the
seed math, and the CSV parser. The Playwright spec drives the full end-to-end
demo: login → launch demo mission → wait for streaming agents → assert that
artifacts appear.

## CSV import

`/data → CSV import` accepts CSVs for material batches, process runs, cell
lots, and test results. Sample templates can be downloaded from the same page,
or via `GET /api/data/template?entity=material_batches`.

## File layout

```
app/             Next.js routes (auth, dashboard, api)
components/      UI components
lib/             Backend libraries
  agent-runtime/   runtime, orchestrator, queues, templates
  auth/            NextAuth config + helpers
  csv/             CSV parser and templates
  db/              Prisma + Redis clients
  model-providers/ ModelProvider interface + 5 implementations
  permissions/     RBAC matrix
  seed/            deterministic seed dataset
  tools/           tool registry + ~30 implementations
prisma/          Prisma schema, migrations, seed
worker/          BullMQ worker entrypoint
tests/           unit / integration / e2e
```

## Production notes

- All write APIs enforce RBAC at the route layer and again at the tool layer.
- Every tool call is persisted; high-risk tools (`create_mes_change_request`,
  `request_approval`) automatically register an `Approval` row that blocks the
  agent until a reviewer or admin decides.
- The worker is fully idempotent and can be horizontally scaled by raising
  `AGENT_RUNTIME_MAX_CONCURRENCY` and adding more containers.
- The default Postgres + Redis credentials are for local use only — set
  `AUTH_SECRET`, `DATABASE_URL`, and `REDIS_URL` to production values before
  deploying.
