# DID Identity Service — Architecture

## Purpose

DID is a standalone identity service for the ZPR/MCP ecosystem. It issues and manages Ed25519 `did:key` decentralized identifiers for two classes of principal:

- **Human operators** — lab managers, PIs, developers who interact with the system via browser
- **AI agents** — OpenClaw, Hermes, or any MCP client that connects to MCP Defender

It serves as the cryptographic identity authority that MCP Defender delegates to. MCP Defender enforces policy; DID answers "who is this, and can we trust that claim?"

---

## Position in the Ecosystem

```
┌──────────────────────────────────────────────────────────────────┐
│                        ZPR Ecosystem                            │
│                                                                  │
│  ZPR-Policy-maker-v2          DID Identity Service              │
│  (ZPL policy editor)          (this service — port 3000)        │
│  Python / FastAPI             Node.js / Next.js                 │
│         │                             │                          │
│         │ policy bundle               │ /api/nonces              │
│         │ (planned hot-reload)        │ /api/verify              │
│         ▼                             │ /api/audit               │
│  MCP Defender ◄─────────────────────-┘                          │
│  (proxy — port 8889)                                             │
│  Python / Starlette                                              │
│         │                                                        │
│         │ MCP JSON-RPC (SSE + POST)                             │
│         ▼                                                        │
│  OpenClaw Agent                                                  │
│  (AI agent on Mac Mini)                                          │
│         │                                                        │
│         │ Opentrons HTTP API                                     │
│         ▼                                                        │
│  Mock Robot / Real OT-2 (port 31950)                            │
└──────────────────────────────────────────────────────────────────┘
```

---

## Core Concepts

### did:key

A `did:key` is a self-describing decentralized identifier that encodes a public key directly in the identifier string. No registry, no blockchain, no external lookup.

```
did:key:z6MkpTHR8VNsBxRzFQE7vS8A8...
         │└─────────────────────────┘
         │  base58btc-encoded bytes
         multibase prefix 'z'

Encoded bytes = 0xed 0x01 + 32-byte Ed25519 public key
                └──────────┘
                multicodec prefix for Ed25519
```

To verify a signature made by `did:key:z6Mk...`, you decode the key from the string and call Ed25519 verify. No network call required.

### Principal types

| Type | How they get a DID | How they authenticate |
|---|---|---|
| Human operator | Browser generates key pair via Web Crypto API; public key registered via dashboard | Signs MCP initialize with private key (planned); or uses session cookie for UI |
| AI agent | Agent generates key pair on first boot, persists to disk; operator registers the DID | Signs every MCP initialize payload |

### Key lifecycle

```
Generate (browser or agent)
    ↓
Register public key with DID service → DID issued
    ↓
Use: sign requests, MCP Defender verifies via DID service
    ↓
Rotate (if key compromised): sign rotation request with old key → new DID issued
    ↓
Revoke (if identity compromised): admin marks status=revoked → all future verify calls rejected
```

---

## Communication Flows

### Phase 1 — Registration (one-time per principal)

**Human operator (email path):**
```
User browser          DID Service          Email provider
     │                     │                    │
     │  POST /api/register  │                    │
     │  { email }          │                    │
     │────────────────────►│                    │
     │                     │  send verify link  │
     │                     │───────────────────►│
     │  click link         │                    │
     │  POST /api/verify-email { token }        │
     │────────────────────►│                    │
     │  (session set)      │                    │
     │                     │                    │
     │  generate key pair  │                    │
     │  (Web Crypto API,   │                    │
     │   stays in browser) │                    │
     │  POST /api/identities/request            │
     │  { public_key }     │                    │
     │────────────────────►│                    │
     │  { did }            │                    │
     │◄────────────────────│                    │
     │  download private   │                    │
     │  key file           │                    │
```

**Human operator (Telegram path):**
```
User browser          DID Service          Telegram Bot
     │                     │                    │
     │  POST /api/verify-telegram               │
     │  { action:'send',   │                    │
     │    telegram_id }    │                    │
     │────────────────────►│                    │
     │                     │  sendMessage(code) │
     │                     │───────────────────►│
     │                     │         DM to user │
     │  POST /api/verify-telegram               │
     │  { action:'confirm',│                    │
     │    telegram_id,code}│                    │
     │────────────────────►│                    │
     │  (session set)      │                    │
     │  → keygen flow      │                    │
```

**Admin-invited user:**
```
Admin                 DID Service          Email
  │  POST /api/admin/users/invite            │
  │  { email, role }    │                    │
  │────────────────────►│                    │
  │                     │  send invite email │
  │                     │───────────────────►│
  │                     │      user clicks ──►
  │                     │  (continues as     │
  │                     │   email verify)    │
```

**AI agent:**
```
Operator              DID Service
  │  (agent logs its did:key on first boot)
  │
  │  POST /api/admin/users/invite (or /api/identities directly)
  │  { did, name:"openclaw-mini", role:"agent" }
  │────────────────────►│
  │  201 { did }        │
  │◄────────────────────│
  (agent now registered; signs its own MCP initialize going forward)
```

### Phase 2 — MCP Session Establishment (every connect)

```
OpenClaw Agent        MCP Defender          DID Service
     │                     │                    │
     │  GET /sse            │                    │
     │  Bearer: agent_token │                    │
     │────────────────────►│                    │
     │                     │  POST /api/nonces  │
     │                     │  { session_id }    │
     │                     │───────────────────►│
     │                     │  { nonce }         │
     │                     │◄───────────────────│
     │  event: endpoint    │                    │
     │  data: { nonce }    │                    │
     │◄────────────────────│                    │
     │                     │                    │
     │  tools/initialize   │                    │
     │  { did,             │                    │
     │    signature of     │                    │
     │    {nonce, did} }   │                    │
     │────────────────────►│                    │
     │                     │  POST /api/verify  │
     │                     │  { did, nonce,     │
     │                     │    signature }     │
     │                     │───────────────────►│
     │                     │  { verified:true,  │
     │                     │    identity:{role}}│
     │                     │◄───────────────────│
     │                     │  (cache identity   │
     │                     │   on session)      │
     │  initialize result  │                    │
     │◄────────────────────│                    │
```

### Phase 3 — Tool Call (per call, no DID service hop)

```
OpenClaw Agent        MCP Defender          Opentrons Robot    DID Service
     │                     │                    │                   │
     │  tools/call         │                    │                   │
     │  { name, args }     │                    │                   │
     │────────────────────►│                    │                   │
     │                     │  ZPL eval using    │                   │
     │                     │  cached identity   │                   │
     │                     │  (no network hop)  │                   │
     │                     │                    │                   │
     │                     │  POST /robot/...   │                   │
     │                     │───────────────────►│                   │
     │                     │  200 { ... }       │                   │
     │                     │◄───────────────────│                   │
     │                     │                    │                   │
     │                     │  POST /api/audit ──────────────────────►
     │                     │  (async, non-blocking)                 │
     │  tool result        │                    │                   │
     │◄────────────────────│                    │                   │
```

---

## API Surface Summary

### Public (no auth)
```
GET  /                      Landing page
GET  /setup                 Setup status check
POST /setup                 Create first admin (one-time)
POST /api/register          Self-service registration
POST /api/verify-email      Redeem email token
POST /api/verify-telegram   Send/confirm Telegram code
POST /api/auth/login        Email + password login
POST /api/auth/logout       Clear session
```

### User-authenticated (session cookie)
```
GET  /api/auth/me           Current user + identity
POST /api/identities/request  Register public key → DID
GET  /dashboard             User dashboard
```

### Admin-authenticated (session cookie + is_admin=1)
```
GET    /api/admin/users         List users
POST   /api/admin/users         Invite user
GET    /api/admin/users/{id}    User detail
PUT    /api/admin/users/{id}    Update user
DELETE /api/admin/users/{id}    Revoke user
GET    /api/audit               Query audit log
```

### Service-to-service (x-service-token header)
```
POST /api/nonces            Issue challenge nonce for MCP session
POST /api/verify            Verify DID signature → identity record
POST /api/audit             Write audit record (from MCP Defender)
```

---

## Security Properties

| Property | How it's achieved |
|---|---|
| Private key never leaves client | Browser keygen via Web Crypto API; server stores only public key |
| DID is self-verifying | Public key encoded in the DID string; no lookup needed |
| Replay protection | Nonces are single-use and expire after 30 seconds |
| Identity revocation | Admin sets `status=revoked`; verify endpoint rejects immediately |
| Service separation | MCP Defender cannot impersonate a user; DID service cannot block tool calls |
| Audit non-repudiation | Audit records reference verified DID, not just `agent_id` string |

---

## What DID Does NOT Do

- **Enforce ZPL policy** — that stays entirely in MCP Defender
- **Store private keys** — by design; not recoverable from the server
- **Issue JWTs or OAuth tokens** — uses session cookies + service tokens; no JWT infrastructure
- **Support did:web or did:ion** — Stage 1 is `did:key` only (self-contained, no registry)
- **Rate-limit tool calls** — MCP Defender owns that

---

## Stage 2 Roadmap

1. **Key rotation** — `POST /api/identities/rotate`: agent signs with old key to authorize new public key
2. **Audit stats** — `GET /api/audit/stats`: aggregate by DID/tool/classification for dashboard widgets
3. **Telegram bot `/start`** — bot responds with user's chat ID to simplify registration
4. **MCP Defender wiring** — embed nonce in SSE `endpoint` event; call `/api/verify` at initialize
5. **Admin summary dashboard** — total users, DIDs issued, recent anomalies at `/admin`
6. **`GET /api/identities/{did}`** — direct lookup for ZPL policy binding (planned MCP Defender use)
