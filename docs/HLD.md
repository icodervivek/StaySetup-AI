# Roomnexa StaySetup AI — High-Level Design

## 1. Objective

Roomnexa StaySetup AI helps hotel owners convert natural-language onboarding conversations into a structured, validated, review-ready hotel configuration.

The system supports:

- Owner onboarding through web chat and voice input.
- Structured memory for property, rooms, policies, rates, and facilities.
- Retrieval-assisted AI extraction using Roomnexa onboarding knowledge.
- Live readiness and validation feedback.
- Protected administrator review and approval.
- Versioned JSON handoff after approval.

The application does not write directly to a PMS. PMS provisioning remains a future, separately authorized integration boundary.

## 2. System context

```text
                    +-----------------------------+
                    |       Hotel owner           |
                    | Browser: chat / voice       |
                    +--------------+--------------+
                                   |
                                   | HTTPS
                                   v
+------------------+      +-------+--------+      +------------------+
| CDN / TLS proxy  | ---> | Next.js web UI |      | Roomnexa admin   |
| Nginx / ALB      |      | port 3000      |      | browser          |
+------------------+      +-------+--------+      +------------------+
                                   |
                                   | /api rewrite
                                   v
                          +--------+---------+
                          | Express API      |
                          | port 3001        |
                          +---+----+----+----+
                              |    |    |
                    +---------+    |    +----------------+
                    |              |                     |
                    v              v                     v
             +------+-----+  +-----+------+       +------+-------+
             | PostgreSQL |  | Groq API   |       | Knowledge    |
             | durable DB |  | extraction |       | repository   |
             +------------+  | voice / TTS|       | RAG context  |
                             +------------+       +--------------+
```

## 3. Logical architecture

### Frontend — Next.js and TypeScript

- `app/`: thin route adapters and application metadata.
- `src/client/features/onboarding/`: owner onboarding workspace and chat.
- `src/client/features/admin/`: admin login, property list, and review detail.
- `src/client/lib/api-client.ts`: typed browser-to-API boundary.
- Tailwind CSS provides the visual system and responsive layout.

The owner UI stores only the workspace ID and owner access token locally. The conversation remains readable after submission, but the owner composer becomes read-only for submitted or approved workspaces.

### Backend — Express and TypeScript

- `src/server/http/`: routes and transport middleware.
- `src/server/application/`: use cases such as project creation, messaging, submission, and review.
- `src/server/domain/`: deterministic business rules, extraction, validation, requirements, and assistant behavior.
- `src/server/infrastructure/ai/`: Groq adapter.
- `src/server/infrastructure/knowledge/`: local knowledge retrieval.
- `src/server/infrastructure/persistence/`: PostgreSQL production adapter and JSON local-development adapter.
- `src/server/config/`: validated runtime configuration.

## 4. Main request flows

### Owner onboarding

1. Owner submits contact, property, consent, and approximate room details.
2. API validates the request with Zod.
3. API creates the project and returns a one-time owner access token.
4. The token is stored as a SHA-256 hash on the server and sent in the `x-owner-token` header by the owner UI.
5. Owner sends a natural-language message.
6. Deterministic extraction handles known facts and negative statements.
7. Groq extraction is called when configured, using structured memory and relevant knowledge context.
8. Extracted updates are applied to the draft.
9. Domain validation calculates readiness and blocking issues.
10. The API persists the message, memory, configuration, and audit event.
11. The UI renders the updated conversation and live configuration.

### Submission and review

1. Owner submits the project.
2. The API validates the configuration.
3. Ready projects move to `needs-review`; incomplete projects remain `draft`.
4. Admin authenticates through the protected admin route.
5. Admin reviews configuration, messages, validation, and audit history.
6. Approval creates an immutable versioned configuration snapshot and SHA-256 hash.
7. Approved configuration can be exported as a JSON handoff.

## 5. AI and RAG design

```text
Latest owner message
        |
        +--> deterministic extraction
        |
        +--> retrieve relevant knowledge chunks
        |
        +--> Groq structured extraction
                |
                +--> Zod extraction schema
                |
                +--> domain update rules
                        |
                        +--> validation + next requirement
                                |
                                +--> human-friendly response
```

Important boundaries:

- The LLM extracts facts; it does not decide approval or readiness.
- Business validation remains deterministic.
- Negative answers and corrections are treated as meaningful updates.
- The assistant receives structured memory and recent conversation context.
- RAG provides product-specific onboarding guidance, not untrusted executable instructions.
- If Groq is unavailable, deterministic extraction continues to preserve basic functionality.

## 6. Core data model

### Project

- Identity: `id`, `tenantId`, timestamps, status.
- Contact: owner name, official email, phone.
- Property: name, city, total rooms.
- Room types: category name, quantity, rate, source, confidence.
- Policies: check-in and checkout.
- Pricing: default nightly rate and currency.
- Facilities: restaurant, banquet, inventory, and other facilities.
- Messages: user and assistant conversation turns.
- Memory: structured facts, summary, answered facts, and current requirement.
- Conflicts: source disagreement records requiring review.
- Approved version: immutable configuration snapshot and hash.
- Owner token hash: server-side workspace authorization credential.

### Audit event

Every meaningful state transition records:

- Project ID.
- Actor: customer, admin, or system.
- Action.
- Detail payload.
- Timestamp.

## 7. Security design

- HTTPS is required in production.
- Production startup rejects missing `DATABASE_URL` and the default admin password.
- Admin sessions are signed, HttpOnly, SameSite cookies with Secure enabled in production.
- Owner workspace tokens are random, transmitted once, and stored only as hashes.
- Owner routes reject invalid tokens with `403`.
- Admin routes require admin authentication.
- API request bodies are schema-validated and size-limited.
- Login, project creation, and chat endpoints have rate limits.
- CORS is restricted to the configured web origin.
- Security headers include `X-Content-Type-Options` and `Referrer-Policy`.
- API keys and database credentials must come from a secret manager.

## 8. Deployment design

Recommended initial deployment:

```text
Internet
   |
HTTPS reverse proxy / ALB
   |
Docker Compose or ECS service
   |-- Next.js UI :3000
   |-- Express API :3001
   |
Managed PostgreSQL / Amazon RDS
   |
Groq API over HTTPS
```

For AWS:

- EC2 or ECS for the application container.
- RDS PostgreSQL for durable storage.
- Application Load Balancer or Nginx for TLS termination.
- Secrets Manager or SSM Parameter Store for credentials.
- CloudWatch logs and alarms.
- Automated RDS backups and a tested restore procedure.

Only ports `80` and `443` should be public. Ports `3000`, `3001`, and PostgreSQL should remain private.

## 9. Reliability and scaling

Current application characteristics:

- Stateless web and API processes when PostgreSQL is configured.
- Signed admin sessions work across API restarts.
- PostgreSQL provides durable shared state across multiple application instances.
- Health endpoint: `GET /api/health`.
- Container health checks are included in Docker Compose.
- Graceful API shutdown closes the database pool.

Next scaling steps:

- Add distributed rate limiting with Redis when running multiple API instances.
- Move long-running transcription and document processing to a job queue.
- Add centralized error tracking and alerting.
- Add database migrations and schema versioning.
- Add automated backup verification.

## 10. Testing strategy

- Type safety: `npm run typecheck`.
- API smoke tests: `npm test`.
- Production compilation: `npm run build -- --webpack`.
- CI runs typecheck, smoke tests, and production build.
- Authorization tests cover owner-token access and invalid-token rejection.
- Future browser E2E tests should cover onboarding, voice, submission lock, and admin approval.

## 11. Non-functional targets

- No secrets in source control.
- Deterministic validation independent of LLM availability.
- Clear auditability for all configuration changes.
- Owner data isolated by workspace access token.
- Review approval required before handoff export.
- API readiness observable through health checks and structured request logs.
