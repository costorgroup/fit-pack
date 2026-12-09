# ADR 004 — Transactional email outbox

- Status: Accepted (Phase 1)
- Date: 2026-11-25

## Context

Verification and password-reset emails must never be lost and must never be sent for a user row
that was rolled back. The spec lists BullMQ/Redis for email sending.

## Decision

Emails are written to an `EmailOutbox` table **in the same database transaction** as the change
that triggers them. An in-process dispatcher claims due rows with
`FOR UPDATE SKIP LOCKED` (safe with several API instances), renders nothing at send time (the
message is rendered when enqueued), sends through the configured `EmailSender`, and retries with
exponential backoff (max 8 attempts, then `FAILED` for operations to investigate). After a
successful send through a real provider, the body is cleared because links contain secrets.

The `development` sender does not deliver mail. It marks messages sent, writes them to
`DEV_MAILBOX_DIR` as HTML, logs the link, and keeps the body so the admin "Razvojno sanduče"
page (enabled only outside production with the development provider) can show them.

BullMQ remains the tool for scheduled and fan-out jobs (cutoffs, consumption-day generation)
from Phase 4. Using the database for email keeps delivery working when Redis is down, which the
health endpoint already reports as `degraded`, not `down`.

## Consequences

- No dual-write problem between the database and a queue.
- Polling adds a small constant load (one indexed query every 2 s); revisit at scale.
