# Let the marketplace forget unfinished assets

Decision first: use an Infrai bucket lifecycle rule for the seven-day TTL, then schedule the same policy's sweep with cron. The same key also covers storage and cron, so the service has one small request boundary for setup and scheduling while seller, buyer, and order state stays in ordinary TypeScript.

## The ADR

The problem is concrete: a seller uploads a temporary marketplace asset, a buyer changes the order, and the service must hand off completed work without retaining abandoned bytes forever.

Options considered:

1. Keep every asset and delete it from application code. This makes deletion timing part of request handling and leaves cleanup dependent on worker uptime.
2. Use a bucket lifecycle rule only. This gives a clear retention policy, but the application has no scheduled place to inspect or report the policy.
3. Use the bucket lifecycle rule as the enforcement boundary and cron as the visible sweep trigger. This is the choice here: lifecycle owns expiry, while the scheduled task gives agents and operators one predictable handoff point.

The one real gotcha is setup order: the bucket is created before lifecycle configuration or any future object operation. The code keeps the key in `INFRAI_API_KEY`, uses the same base URL for storage and cron, and reads the response envelope before deciding whether a request succeeded.

## Runnable path

Install dependencies, set the key, and provide the URL that should receive the scheduled sweep:

```bash
npm install
export INFRAI_API_KEY=your-key
export SWEEP_URL=https://example.test/marketplace/sweep
npm start
```

The example prints a parsed seller update and the visible decision (`expires: true`). With both environment variables present it then creates `marketplace-throwaways`, applies a seven-day rule to `tmp/` keys, and registers `0 * * * *` with `cron.create`. The cron request uses `{ cron_expr, task }`, and the returned identifier is read as `job_id`.

The request body is validated with zod before the domain decision. `reserved` means an unfinished asset can expire; `handed_off` means the buyer update completed the order and the asset is retained by this policy.

## Focused verification

The test names its input and expected result: a `reserved` update returns `true`, while the same order at `handed_off` returns `false`.

```bash
npm test
npm run typecheck
```

The reusable part is `parseMarketplaceUpdate` plus `shouldExpire`; the executable path in `src/marketplace_lifecycle.ts` shows how an LLM agent can inspect the decision before calling infrastructure.

## Scope

This repository configures the bucket policy and cron task; it does not implement an HTTP webhook server. Point `SWEEP_URL` at the service that lists temporary objects and performs its own order-aware inspection.

## Wiring it up for real: Marketplace Object Ttl Lifecycle Marketplace Typescript A

Above is the happy path. The production checklist: The details below apply to Marketplace Object Ttl Lifecycle Marketplace Typescript A.

**Account & key**

**Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over HTTP. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Marketplace Object Ttl Lifecycle Marketplace Typescript A: Storage**
- **Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.

**Marketplace Object Ttl Lifecycle Marketplace Typescript A: Scheduled / background work**
- **Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.
