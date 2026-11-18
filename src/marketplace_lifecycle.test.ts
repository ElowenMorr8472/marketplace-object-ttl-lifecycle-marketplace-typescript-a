import test from "node:test";
import assert from "node:assert/strict";
import { parseMarketplaceUpdate, shouldExpire } from "./marketplace_lifecycle.ts";

test("a reserved seller asset expires, while a handed-off order is retained", () => {
  const reserved = parseMarketplaceUpdate({ seller_id: "s1", asset_key: "tmp/o1/a.zip", buyer_id: "b1", order_id: "o1", status: "reserved" });
  const handedOff = parseMarketplaceUpdate({ seller_id: "s1", asset_key: "tmp/o1/a.zip", buyer_id: "b1", order_id: "o1", status: "handed_off" });
  assert.equal(shouldExpire(reserved), true);
  assert.equal(shouldExpire(handedOff), false);
});
