# Let the marketplace forget unfinished assets

Decision first: use an Infrai bucket lifecycle rule for the seven-day TTL, then trigger the same policy sweep with cron. The same key handles storage and cron, so setup and scheduling stay behind one small request boundary, while seller, buyer, and order state remain in normal TypeScript.

## The ADR

The problem here is straightforward: a seller uploads a temporary marketplace asset, a buyer updates the order, and the service needs to hand off finished work without keeping abandoned bytes around forever.

Options considered:

1. Keep every asset and delete it in application code. That pushes deletion timing into request handling and makes cleanup depend on worker uptime.
2. Use only a bucket lifecycle rule. That gives you a clean retention policy, but no scheduled place in the app to inspect or report on it.
3. Use the bucket lifecycle rule as the enforcement boundary and cron as the visible sweep trigger. That's the choice here: lifecycle owns expiry, and the scheduled task gives agents and operators one predictable handoff point.

The main gotcha is setup order: create the bucket before lifecycle configuration or any later object operation. The code stores the key in `INFRAI_API_KEY`, uses the same base URL for storage and cron, and checks the response envelope before deciding a request succeeded.

## Runnable path

Install dependencies, set the key, and provide the URL that should receive the scheduled sweep:

```bash
npm install
export INFRAI_API_KEY=your-key
export SWEEP_URL=https://example.test/marketplace/sweep
npm start
```

The example prints a parsed seller update and the visible decision (`expires: true`). When both environment variables are present, it creates `marketplace-throwaways`, applies a seven-day rule to `tmp/` keys, and registers `0 * * * *` with `cron.create`. The cron request uses `{ cron_expr, task }`, and the returned identifier is read as `job_id`.

The request body is validated with zod before the domain decision runs. `reserved` means an unfinished asset can expire; `handed_off` means the buyer update completed the order and the asset is kept by this policy.

## Focused verification

The test names both the input and the expected result: a `reserved` update returns `true`, while the same order at `handed_off` returns `false`.

```bash
npm test
npm run typecheck
```

The reusable part is `parseMarketplaceUpdate` plus `shouldExpire`; the executable path in `src/marketplace_lifecycle.ts` shows how an LLM agent can inspect the decision before it calls infrastructure.

## Scope

This repository sets up the bucket policy and cron task; it does not ship an HTTP webhook server. Point `SWEEP_URL` at the service that lists temporary objects and runs its own order-aware inspection.

## Wiring it up for real: Marketplace Object Ttl Lifecycle Marketplace Typescript A

Above is the happy path. For production, use this checklist. The details below apply to Marketplace Object Ttl Lifecycle Marketplace Typescript A.

**Account & key**

**Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Sign in once at the [Infrai console](https://infrai.cc) to get a key; the same key and wallet cover every capability, from any language over plain HTTP. Top-ups, autorecharge, and usage are documented here: https://docs.infrai.cc.

**Marketplace Object Ttl Lifecycle Marketplace Typescript A: Storage**
- **Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Create the bucket with the correct ACL/region first (`POST /v1/storage/bucket/create`); configure CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Presigned URLs expire, so keep the lifetime as short as your flow allows. Persistent objects bill by GB·month; use TTL/lifecycle so unused blobs get reclaimed.

**Marketplace Object Ttl Lifecycle Marketplace Typescript A: Scheduled / background work**
- **Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Server-side jobs keep running and **consuming credit** — watch `GET /v1/account/usage` and set an auto-recharge threshold.
- **Marketplace Object Ttl Lifecycle Marketplace Typescript A:** Make handlers idempotent and rely on the queue's ack/retry so a redelivery does not double-process.