# CLAUDE.md — DID Identity Service

> **Never commit secrets.** All sensitive values (tokens, passwords, API keys) belong in `.env.local` (gitignored). See `.env.example` for required variables.

## Project Status: Stage 1 — Active Development

Standalone identity service for the ZPR/MCP ecosystem. Issues and manages Ed25519 `did:key` decentralized identifiers for human operators and AI agents. Integrates with MCP Defender as a cryptographic identity verifier.

---

## Running Locally

```bash
# First time
cp .env.example .env.local
# Edit .env.local — set SERVICE_TOKEN at minimum

npm install
npm run dev        # http://localhost:3000

# First-run setup: visit /setup to create the first admin account
```

### Smoke test via curl

```bash
# Check setup status
curl http://localhost:3000/api/setup

# Create first admin (only works once)
curl -X POST http://localhost:3000/api/setup \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"yourpassword","display_name":"Admin"}'
```

---

## Tech Stack

| Layer       | Choice                            |
|-------------|-----------------------------------|
| Framework   | Next.js 16 (App Router)           |
| Language    | TypeScript (target ES2020)        |
| Database    | SQLite via `better-sqlite3`       |
| Crypto      | `@noble/ed25519` (Ed25519 keygen + verify) |
| Email       | Resend (falls back to console log in dev) |
| Telegram    | Bot API via direct fetch          |
| Styling     | Tailwind CSS                      |
| Port        | 3000 (dev), configurable          |

---

## File Structure

```
app/
  page.tsx                   Landing page (Request a DID / Sign In)
  setup/page.tsx             First-run admin setup
  login/page.tsx             Email + password login
  register/page.tsx          Self-service registration (email or Telegram)
  verify-email/page.tsx      Email token redemption
  dashboard/page.tsx         User dashboard + browser-side DID keygen
  admin/
    layout.tsx               Admin nav bar (Users | Audit Log)
    page.tsx                 Redirects to /admin/users
    users/
      page.tsx               User table with invite form
      [id]/page.tsx          User detail + edit + revoke
    audit/page.tsx           Audit log table with filters + detail drawer

  api/
    setup/route.ts           POST (create first admin), GET (setup status)
    auth/
      login/route.ts         POST — email + password → session cookie
      logout/route.ts        POST — clear session cookie
      me/route.ts            GET — current user + identity
    register/route.ts        POST — self-service registration (sends email)
    verify-email/route.ts    POST — redeem email verification token
    verify-telegram/route.ts POST — send code (action:send) or confirm (action:confirm)
    identities/
      request/route.ts       POST — register public key → DID (user-authed)
    admin/
      users/route.ts         GET list, POST invite (admin-authed)
      users/[id]/route.ts    GET, PUT, DELETE (admin-authed)
    nonces/route.ts          POST — issue challenge nonce (service-token)
    verify/route.ts          POST — verify DID signature (service-token)
    audit/route.ts           POST write (service-token), GET read (admin-authed)

lib/
  db.ts          SQLite connection + schema migrations (runs on first import)
  auth.ts        Session management, password hashing, token generation
  crypto.ts      did:key encoding/decoding, Ed25519 verify
  email.ts       Resend integration with dev console fallback
  telegram.ts    Telegram Bot API message sender

docs/
  architecture.md   Full system design, flows, integration points

data/
  did.db         SQLite database (gitignored)
```

---

## Database Schema

```
users
  id, email, telegram_id, display_name, role, status,
  password_hash, is_admin, email_verified_at, telegram_verified_at,
  created_at, created_by, metadata

identities              -- one per user, created after verification
  did (PK), user_id → users.id, public_key, issued_at, rotated_from, metadata

verification_tokens
  token (PK), user_id, channel (email|telegram), purpose, expires_at, used_at

nonces                  -- issued by this service, consumed by verify endpoint
  nonce (PK), session_id, issued_at, expires_at, used

audit_records           -- written async by MCP Defender after each tool call
  id, ts, did, session_id, tool_name, tool_args, classification,
  anomaly_reason, result_status, latency_ms

admin_sessions
  token (PK), user_id, created_at, expires_at
```

---

## Auth Model

Two separate auth layers:

**Admin/user sessions** (`did_session` cookie)
- Set at login or after email/Telegram verification
- Guards all `/admin/*` API routes and user-facing endpoints
- 24-hour TTL

**Service-to-service** (`x-service-token` header)
- Static shared secret in `.env.local` as `SERVICE_TOKEN`
- MCP Defender uses this token to call `/api/nonces`, `/api/verify`, `POST /api/audit`
- Same token must be set in MCP Defender config as `identity_service.service_token`

---

## Key Design Decisions

**Client-side key generation** — Private keys are generated in the browser using `crypto.subtle` and never sent to the server. The server receives only the public key. If the user loses their private key file, they must rotate.

**did:key format** — The public key is encoded directly in the DID string (multibase base58btc + multicodec Ed25519 prefix `0xed 0x01`). No registry or external lookup required.

**Nonce-based verification** — MCP Defender calls `POST /api/nonces` when an SSE session opens, embeds the nonce in the challenge event, the agent signs `{nonce, did}`, then MCP Defender calls `POST /api/verify`. Nonces are single-use and expire after 30 seconds.

**Audit is async fire-and-forget** — MCP Defender POSTs to `/api/audit` after each tool call. Non-blocking; adds zero latency to robot operations.

---

## Environment Variables

```
NEXT_PUBLIC_BASE_URL      Base URL for email links (default: http://localhost:3000)
SERVICE_TOKEN             Shared secret for MCP Defender service-to-service calls
RESEND_API_KEY            Resend email API key (omit to log emails to console)
EMAIL_FROM                Sender address for outbound email
TELEGRAM_BOT_TOKEN        Telegram bot token for sending verification codes
```

---

## Integration with MCP Defender

MCP Defender config (`mcp-defender.yaml`) needs:

```yaml
identity_service:
  url: http://localhost:3000
  service_token: <same value as SERVICE_TOKEN in .env.local>
```

MCP Defender calls this service:
1. `POST /api/nonces` — at SSE session open, to get a challenge nonce
2. `POST /api/verify` — at `initialize`, to verify agent DID + signature
3. `POST /api/audit` — after each `tools/call`, to write audit record

---

## Stage 2 Roadmap

- Key rotation (`POST /api/identities/rotate`)
- Stats endpoint (`GET /api/audit/stats`) for dashboard widgets
- Telegram bot `/start` command to echo user's chat ID
- Admin dashboard home with summary cards
- MCP Defender wiring (nonce in SSE event, verify at initialize)
