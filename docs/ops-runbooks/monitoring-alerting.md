# Monitoring and alerting

## Signals

- `GET /v1/health` — liveness/readiness of the API, database and Redis.
- `GET /v1/metrics` — Prometheus text, `Authorization: Bearer $METRICS_TOKEN` (disabled when
  unset). Scrape each API instance every 30–60 s.
- Admin → Kontrolna tabla → "Treba reagovati" (alert center) for people.

## Alerts (suggested thresholds)

| Alert                   | Expression                                                          | Severity              |
| ----------------------- | ------------------------------------------------------------------- | --------------------- |
| API down                | health ≠ 200 for 2 min                                              | page                  |
| Error rate              | `rate(fitpack_http_requests_total{status="5xx"}[5m]) > 0.5`         | page                  |
| Latency                 | `fitpack_http_request_duration_ms_sum / _count` > 500 ms for 10 min | ticket                |
| Fiscal receipts failing | `fitpack_fiscal_documents{status="FAILED"} > 0` for 15 min          | page (legal deadline) |
| E-mail failing          | `increase(fitpack_email_outbox{status="FAILED"}[1h]) > 5`           | ticket                |
| Meals in safety review  | `fitpack_safety_reviews_open > 0` before the production lock        | page kitchen manager  |
| Failed deliveries open  | `fitpack_delivery_exceptions_open > 0` for 30 min                   | dispatcher            |
| Cash not reconciled     | `fitpack_cash_shifts_unreconciled > 0` next morning                 | finance               |
| Refund failed           | `fitpack_refunds_failed > 0`                                        | finance               |

Jobs (cutoff locks, order expiry, fiscal issuing, reminders) run in-process every 1–5 minutes;
a stuck job shows up as growing fiscal PENDING, unlocked days past cutoff, or reminders not sent.
