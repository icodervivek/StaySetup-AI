# Roomnexa StaySetup AI

Modern hotel onboarding workspace built with Next.js, TypeScript, Tailwind CSS, and an Express API.

## Run locally

Requirements: Node.js 20+.

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the owner workspace. The Next.js UI runs on port 3000 and the typed Express API runs on port 3001 behind the `/api` rewrite.

For a production-style local run:

```powershell
npm run build
npm start
```

The API exposes `GET /api/health` for readiness checks. Set `WEB_ORIGIN` for the Express CORS allow-list and `API_ORIGIN` when the Next.js server must proxy to a non-local API host. Never commit `.env`; use a secret manager in deployed environments.

The protected administrator workspace is available at [http://localhost:3000/admin](http://localhost:3000/admin). Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before sharing the app.

## AI, memory, RAG, and voice

Set `GROQ_API_KEY` in `.env` to enable Groq extraction, voice transcription, and spoken responses. The API uses structured JSON extraction with a deterministic semantic parser as a safety net. If Groq is unavailable, the same message still updates the draft locally.

The assistant persists every conversation turn and a structured memory snapshot in `data/db.json`. Before each Groq request it retrieves relevant onboarding guidance from `data/knowledge.json`, then combines that context with the current draft and recent conversation. This gives the assistant durable project memory and retrieval context without allowing the LLM to decide readiness or overwrite business rules.

## Codebase architecture

The application is organized by responsibility rather than by page-sized files:

```text
app/                         Next.js route adapters only
src/client/                  UI features, reusable components, and API client
  features/onboarding/       Owner workspace and chat
  features/admin/            Admin authentication, dashboard, and review detail
src/server/                  Express application layers
  config/                    Environment and path configuration
  domain/                    Pure onboarding, extraction, validation, and project rules
  application/               Use-case services and authorization-facing workflows
  infrastructure/            JSON persistence, Groq, and knowledge retrieval adapters
  http/                      Express routers and middleware
  worker/                    Background-job boundary for extraction and delivery
src/shared/domain/           Cross-runtime types and contracts
server/index.ts              Thin API process bootstrap
```

Keep business rules in `src/server/domain`, orchestration in `src/server/application`, and transport concerns in `src/server/http`. Next route files should remain thin and delegate to client feature modules.

### System architecture

```mermaid
flowchart TB
    OWNER[Hotel Owner<br/>Chat / Voice Input]
    ADMIN[Roomnexa Admin<br/>Review / Approval]

    FRONTEND[Next.js Frontend<br/>Owner + Admin UI<br/>Port 3000]
    API[Express API<br/>Authentication · Validation · Audit<br/>Port 3001]

    DB[(PostgreSQL<br/>Durable Project State)]
    GROQ[Groq API<br/>LLM Extraction · Voice · TTS]
    RAG[(Knowledge Base<br/>RAG Context)]

    HANDOFF[Approved JSON Handoff<br/>Human-reviewed setup]

    OWNER -->|HTTPS| FRONTEND
    ADMIN -->|HTTPS| FRONTEND
    FRONTEND -->|/api requests| API
    API -->|Persist projects,<br/>messages, memory, audit events| DB
    API -->|Structured extraction<br/>and voice services| GROQ
    API -->|Retrieve onboarding<br/>guidance| RAG
    DB -->|Approved configuration| HANDOFF
    API -->|Validate and approve| HANDOFF

    classDef user fill:#e8fffb,stroke:#13bfa8,color:#073b3a;
    classDef app fill:#e9f4ff,stroke:#4299e1,color:#12304a;
    classDef data fill:#fff7df,stroke:#d69e2e,color:#604214;
    classDef output fill:#e9fff0,stroke:#38a169,color:#174b2b;

    class OWNER,ADMIN user;
    class FRONTEND,API,GROQ app;
    class DB,RAG data;
    class HANDOFF output;
```

The JSON database is intentionally a local development adapter. In production, set `DATABASE_URL` to use the PostgreSQL adapter. The API creates its small state table automatically on startup; use managed PostgreSQL, backups, TLS, and a restricted database user in deployment.

Production checklist:

- Set `NODE_ENV=production`, a non-default `ADMIN_PASSWORD`, `ADMIN_EMAIL`, `WEB_ORIGIN`, `API_ORIGIN`, and `DATABASE_URL`.
- Put the app behind HTTPS and a reverse proxy. Admin cookies are marked `Secure` automatically in production.
- Store `GROQ_API_KEY` and database credentials in the deployment secret manager, never in source control.
- Configure database backups and monitor `GET /api/health`.
- Run `npm run verify` during CI before deployment.

Container deployment:

```powershell
Copy-Item .env.example .env.production
# Set ADMIN_EMAIL, ADMIN_PASSWORD, POSTGRES_PASSWORD, and GROQ_API_KEY in .env.production
docker compose --env-file .env.production up --build -d
```

The compose stack runs Next.js, the Express API, and PostgreSQL with health checks and restart policies. Put a TLS reverse proxy in front of port 3000 for public traffic.

## Product boundary

The application does not write to Roomnexa PMS data, scrape authenticated screens, or reuse Roomnexa credentials. It produces a validated, reviewable configuration and an approved JSON handoff boundary for a future authorized integration.

## Verification

```powershell
npm run check
npm test
npm run build
```

`npm run verify` runs type checking, smoke tests, and the production build in one command.

The test suite uses an isolated temporary database and validates natural-language extraction, memory, validation, admin authentication, and property detail access without modifying the local workspace database.
