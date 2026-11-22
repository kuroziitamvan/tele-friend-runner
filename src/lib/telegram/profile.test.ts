import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { authorizedProfileRequest, profileDescription, updateProfile } from "./profile.server";

const now = Date.parse("2026-11-22T06:30:00Z");
const start = "2026-11-22T04:00:00Z";
function database(options: { last?: string; dnsError?: boolean; writeError?: boolean } = {}) {
  let writes = 0;
  const db = createClient("https://database.invalid", "fixture-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (_input, init) => {
        if (init?.method === "PATCH") {
          writes++;
          return Response.json(options.writeError ? { message: "write failed" } : [{ id: 1 }], {
            status: options.writeError ? 500 : 200,
          });
        }
        if (options.dnsError) return new Response("error code: 1016\n", { status: 530 });
        return Response.json({ bot_started_at: start, bot_bio_updated_at: options.last ?? null });
      },
    },
  });
  return { db, writes: () => writes };
}

test("runtime uses persisted start and floors elapsed hours", () => {
  assert.equal(profileDescription(start, now).runtimeHours, 2);
});
test("short bio includes Online and Owner @jeperiy", () => {
  assert.equal(
    profileDescription(start, now).description,
    "⚡ Online • Runtime: 2 Jam • Owner: @jeperiy",
  );
});
test("bio stays within Telegram 120 character limit", () => {
  assert.ok(Array.from(profileDescription("1970-01-01T00:00:00Z", now).description).length <= 120);
});
test("invalid persisted start cannot silently become simulated runtime", () => {
  assert.throws(() => profileDescription("invalid", now), /invalid_persisted_start/);
});
test("authentication requires matching bearer secret", () => {
  const secret = "fixture-auth";
  assert.equal(authorizedProfileRequest(new Request("https://app.invalid"), secret), false);
  assert.equal(
    authorizedProfileRequest(
      new Request("https://app.invalid", { headers: { authorization: "Bearer wrong" } }),
      secret,
    ),
    false,
  );
  assert.equal(
    authorizedProfileRequest(
      new Request("https://app.invalid", { headers: { authorization: `Bearer ${secret}` } }),
      secret,
    ),
    true,
  );
  assert.equal(authorizedProfileRequest(new Request("https://app.invalid"), undefined), false);
});
test("database DNS 1016 prevents Telegram call", async () => {
  const { db } = database({ dnsError: true });
  let calls = 0;
  await assert.rejects(
    updateProfile(
      db,
      "fixture-token",
      async () => {
        calls++;
        return Response.json({ ok: true });
      },
      now,
    ),
    /database_dns_1016/,
  );
  assert.equal(calls, 0);
});
test("only setMyShortDescription receives the bot token and bio", async () => {
  const fixture = database();
  let calls = 0;
  const result = await updateProfile(
    fixture.db,
    "fixture-token",
    async (url, init) => {
      calls++;
      assert.equal(url, "https://api.telegram.org/botfixture-token/setMyShortDescription");
      assert.equal(init?.method, "POST");
      assert.deepEqual(JSON.parse(String(init?.body)), {
        short_description: "⚡ Online • Runtime: 2 Jam • Owner: @jeperiy",
      });
      return Response.json({ ok: true, result: true });
    },
    now,
  );
  assert.equal(result.ok, true);
  assert.equal(calls, 1);
  assert.equal(fixture.writes(), 1);
});
test("55-minute persisted throttle skips recent update but allows boundary", async () => {
  let calls = 0;
  const telegram: typeof fetch = async () => {
    calls++;
    return Response.json({ ok: true });
  };
  const recent = database({ last: new Date(now - 54 * 60_000).toISOString() });
  const result = await updateProfile(recent.db, "fixture-token", telegram, now);
  assert.equal("skipped" in result, true);
  assert.equal(calls, 0);
  const eligible = database({ last: new Date(now - 55 * 60_000).toISOString() });
  await updateProfile(eligible.db, "fixture-token", telegram, now);
  assert.equal(calls, 1);
});
test("Telegram failure does not persist a successful update", async () => {
  const fixture = database();
  await assert.rejects(
    updateProfile(
      fixture.db,
      "fixture-token",
      async () => Response.json({ ok: false }, { status: 401 }),
      now,
    ),
    /telegram_rejected_http_401/,
  );
  assert.equal(fixture.writes(), 0);
});
test("database write failure is not reported as success", async () => {
  const { db } = database({ writeError: true });
  await assert.rejects(
    updateProfile(db, "fixture-token", async () => Response.json({ ok: true }), now),
    /database_timestamp_write_failed/,
  );
});
test("transport errors never expose token-bearing URLs", async () => {
  const { db } = database();
  await assert.rejects(
    updateProfile(
      db,
      "fixture-token",
      async () => {
        throw new Error("https://api.telegram.org/botfixture-token/");
      },
      now,
    ),
    { message: "telegram_transport_failed" },
  );
});
