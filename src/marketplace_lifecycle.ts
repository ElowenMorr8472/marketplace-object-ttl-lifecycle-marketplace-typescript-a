import { z } from "zod";
import { randomUUID } from "node:crypto";

const BASE_URL = "https://api.infrai.cc";
const API_KEY = process.env.INFRAI_API_KEY;
const TTL_DAYS = 7;

export const marketplaceUpdate = z.object({
  seller_id: z.string().min(1),
  asset_key: z.string().min(1),
  buyer_id: z.string().min(1),
  order_id: z.string().min(1),
  status: z.enum(["reserved", "handed_off"])
});
export type MarketplaceUpdate = z.infer<typeof marketplaceUpdate>;

export function shouldExpire(update: MarketplaceUpdate): boolean {
  return update.status !== "handed_off";
}

type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string; hint?: string }; metadata?: unknown };

async function call<T>(method: string, path: string, body?: unknown, attempt = 0): Promise<T> {
  if (!API_KEY) throw new Error("INFRAI_API_KEY is required");
  const response = await fetch(BASE_URL + path, {
    method,
    headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const envelope = await response.json() as Envelope<T>;
  if (!envelope.ok) {
    if (response.status === 429 && attempt < 3) {
      const retryAfter = Number(response.headers.get("retry-after") ?? "1");
      await new Promise((resolve) => setTimeout(resolve, Math.max(1, retryAfter) * 1000 * 2 ** attempt));
      return call<T>(method, path, body, attempt + 1);
    }
    throw new Error(envelope.error?.message ?? envelope.error?.hint ?? envelope.error?.code ?? "Infrai request rejected");
  }
  if (response.status >= 500) throw new Error(`Infrai transport response ${response.status}`);
  return envelope.data as T;
}

export const infrai = {
  storage: {
    bucket: {
      create: (body: { name: string }) => call("POST", "/v1/storage/bucket/create", body),
      set_lifecycle: (bucket: string, body: unknown) => call("POST", `/v1/storage/bucket/set_lifecycle/${encodeURIComponent(bucket)}`, body)
    }
  },
  cron: {
    create: (body: { cron_expr: string; task: string }) => call<{ job_id: string }>("POST", "/v1/cron/create", body)
  }
};

export async function configureMarketplaceLifecycle(sweepUrl: string): Promise<{ bucket: string; job_id: string; ttl_days: number }> {
  const bucket = `mkt-tmp-${randomUUID().replaceAll("-", "")}`;
  await infrai.storage.bucket.create({ name: bucket });
  await infrai.storage.bucket.set_lifecycle(bucket, {
    rules: [{ prefix: "tmp/", expire_days: TTL_DAYS }]
  });
  const { job_id } = await infrai.cron.create({ cron_expr: "0 * * * *", task: sweepUrl });
  return { bucket, job_id, ttl_days: TTL_DAYS };
}

export function parseMarketplaceUpdate(input: unknown): MarketplaceUpdate {
  return marketplaceUpdate.parse(input);
}

if (import.meta.main) {
  const update = parseMarketplaceUpdate({ seller_id: "seller-42", asset_key: "tmp/order-7/design.zip", buyer_id: "buyer-9", order_id: "order-7", status: "reserved" });
  console.log(JSON.stringify({ update, expires: shouldExpire(update), next: "buyer update can change status to handed_off" }, null, 2));
  if (process.env.INFRAI_API_KEY && process.env.SWEEP_URL) console.log(await configureMarketplaceLifecycle(process.env.SWEEP_URL));
}
