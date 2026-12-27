import test from "node:test";
import assert from "node:assert/strict";
import { createSessionRefresher } from "../src/lib/sessionRefresh.js";

const expiredSession = {
  access_token: "old-access",
  refresh_token: "shared-refresh",
  expires_at: 900,
  user: { id: "user-1" },
};

test("coalesces concurrent refresh requests using the same refresh token", async () => {
  let resolveRefresh;
  let calls = 0;
  const refreshSession = createSessionRefresher({
    now: () => 1_000_000,
    refreshToken: async (token) => {
      calls += 1;
      assert.equal(token, "shared-refresh");
      return new Promise((resolve) => { resolveRefresh = resolve; });
    },
  });

  const first = refreshSession(expiredSession);
  const second = refreshSession({ ...expiredSession });
  await Promise.resolve();
  assert.equal(calls, 1);

  resolveRefresh({
    access_token: "new-access",
    refresh_token: "rotated-refresh",
    expires_in: 1800,
    user: expiredSession.user,
  });

  const [firstResult, secondResult] = await Promise.all([first, second]);
  assert.deepEqual(firstResult, secondResult);
  assert.equal(firstResult.access_token, "new-access");
  assert.equal(firstResult.refresh_token, "rotated-refresh");
  assert.equal(firstResult.expires_at, 2800);
  assert.equal(calls, 1);
});

test("returns a session that is not close to expiry without refreshing", async () => {
  let calls = 0;
  const refreshSession = createSessionRefresher({
    now: () => 1_000_000,
    refreshToken: async () => { calls += 1; throw new Error("unexpected refresh"); },
  });
  const active = { ...expiredSession, expires_at: 1100 };
  assert.equal(await refreshSession(active), active);
  assert.equal(calls, 0);
});

test("allows a later retry after a refresh request fails", async () => {
  let calls = 0;
  const refreshSession = createSessionRefresher({
    now: () => 1_000_000,
    refreshToken: async () => {
      calls += 1;
      if (calls === 1) throw new Error("temporary failure");
      return {
        access_token: "recovered-access",
        refresh_token: "recovered-refresh",
        expires_in: 3600,
        user: expiredSession.user,
      };
    },
  });

  await assert.rejects(refreshSession(expiredSession), /temporary failure/);
  const recovered = await refreshSession(expiredSession);
  assert.equal(recovered.access_token, "recovered-access");
  assert.equal(calls, 2);
});
