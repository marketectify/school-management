import assert from "node:assert/strict";
import { test } from "node:test";
import { recoverAdministrator } from "../server/admin-recovery.js";

const env = {
  SEED_ADMIN_EMAIL: " OWNER@example.com ",
  SEED_ADMIN_PASSWORD: "New-unique-password-123",
  ADMIN_PASSWORD_RESET_ONCE: "b13dafcdf10e418e9d2ecf7513b9ac27",
};
function fixture() {
  const state = {
    users: [
      {
        _id: "admin",
        email: "owner@example.com",
        role: "admin",
        status: "Active",
        passwordHash: "old-hash",
        sessionVersion: 2,
      },
      {
        _id: "teacher",
        email: "teacher@example.com",
        role: "teacher",
        passwordHash: "teacher-hash",
      },
    ],
    sessions: [{ userId: "admin" }, { userId: "teacher" }],
    operations: [],
  };
  let hashes = 0,
    failDeletion = false;
  const Recovery = {
    init: async () => {},
    exists: async (q) =>
      state.operations.some((r) => r.operationDigest === q.operationDigest),
    findOne: (q) => ({
      session: async () =>
        state.operations.find((r) => r.operationDigest === q.operationDigest),
    }),
    create: async (rows) => state.operations.push(...rows),
  };
  const User = {
    db: {
      transaction: async (callback) => {
        const previous = structuredClone(state);
        try {
          return await callback({});
        } catch (e) {
          Object.assign(state, previous);
          throw e;
        }
      },
    },
    findOne: (q) => ({
      session: async () =>
        state.users.find((r) => r.email === q.email && r.role === q.role),
    }),
    updateOne: async (q, update) => {
      const row = state.users.find((r) => r._id === q._id && r.role === q.role);
      if (!row) return { matchedCount: 0 };
      Object.assign(row, update.$set);
      row.sessionVersion =
        (row.sessionVersion || 0) + update.$inc.sessionVersion;
      return { matchedCount: 1 };
    },
  };
  const Session = {
    deleteMany: async (q) => {
      if (failDeletion) throw Error("Simulated transaction failure");
      state.sessions = state.sessions.filter((s) => s.userId !== q.userId);
    },
  };
  return {
    state,
    run: (overrides) =>
      recoverAdministrator({
        User,
        Session,
        Recovery,
        env,
        hash: async () => {
          hashes++;
          return "new-hash";
        },
        ...overrides,
      }),
    hashes: () => hashes,
    fail: () => {
      failDeletion = true;
    },
  };
}
test("normal startup does not enable account recovery", async () => {
  const f = fixture();
  assert.deepEqual(await f.run({ env: {} }), { status: "disabled" });
  assert.equal(f.hashes(), 0);
  assert.equal(f.state.operations.length, 0);
});
test("owner recovery changes only the chosen administrator and revokes its sessions", async () => {
  const f = fixture();
  assert.deepEqual(await f.run(), { status: "reset" });
  assert.equal(f.state.users[0].passwordHash, "new-hash");
  assert.equal(f.state.users[0].sessionVersion, 3);
  assert.equal(f.state.users[0].status, "Active");
  assert.equal(f.state.users[0].role, "admin");
  assert.equal(f.state.users[0].email, "owner@example.com");
  assert.equal(f.state.users[1].passwordHash, "teacher-hash");
  assert.deepEqual(f.state.sessions, [{ userId: "teacher" }]);
  assert.equal(f.state.operations.length, 1);
  assert.equal(f.state.operations[0].operationDigest.length, 64);
  assert.equal(
    JSON.stringify(f.state.operations).includes(env.ADMIN_PASSWORD_RESET_ONCE),
    false,
  );
  assert.equal(
    JSON.stringify(f.state.operations).includes(env.SEED_ADMIN_PASSWORD),
    false,
  );
});
test("the same operation cannot reset a later password after a restart", async () => {
  const f = fixture();
  await f.run();
  f.state.users[0].passwordHash = "changed-later";
  const result = await f.run({
    env: { ...env, SEED_ADMIN_PASSWORD: "Another-long-password" },
  });
  assert.equal(result.status, "already-applied");
  assert.equal(f.state.users[0].passwordHash, "changed-later");
  assert.equal(f.hashes(), 1);
  assert.equal(f.state.operations.length, 1);
});
test("new recovery operations require a fresh identifier", async () => {
  const f = fixture();
  await f.run();
  assert.equal(
    (
      await f.run({
        env: {
          ...env,
          ADMIN_PASSWORD_RESET_ONCE: "d49a1995158340b4a7ac4d697f954db4",
        },
      })
    ).status,
    "reset",
  );
  assert.equal(f.state.operations.length, 2);
});
test("unknown emails and non-administrators are never created or promoted", async () => {
  for (const email of ["missing@example.com", "teacher@example.com"]) {
    const f = fixture();
    await assert.rejects(f.run({ env: { ...env, SEED_ADMIN_EMAIL: email } }), {
      code: "ADMIN_ACCOUNT_NOT_FOUND",
    });
    assert.equal(f.state.operations.length, 0);
    assert.equal(f.state.users.length, 2);
    assert.equal(f.state.users[1].role, "teacher");
  }
});
test("invalid configuration cannot change a password", async () => {
  for (const changes of [
    { ADMIN_PASSWORD_RESET_ONCE: "true" },
    { SEED_ADMIN_PASSWORD: "short" },
    { SEED_ADMIN_PASSWORD: " Wrapped-password-123 " },
    { SEED_ADMIN_EMAIL: "invalid" },
  ]) {
    const f = fixture();
    await assert.rejects(f.run({ env: { ...env, ...changes } }), {
      code: "ADMIN_RECOVERY_CONFIGURATION",
    });
    assert.equal(f.hashes(), 0);
    assert.equal(f.state.users[0].passwordHash, "old-hash");
  }
});
test("transaction failure rolls back the password, sessions and operation marker", async () => {
  const f = fixture();
  f.fail();
  await assert.rejects(f.run(), /Simulated transaction failure/);
  assert.equal(f.state.users[0].passwordHash, "old-hash");
  assert.equal(f.state.users[0].sessionVersion, 2);
  assert.equal(f.state.sessions.length, 2);
  assert.equal(f.state.operations.length, 0);
});
test("password recovery does not re-enable a blocked administrator", async () => {
  const f = fixture();
  f.state.users[0].status = "Blocked";
  await f.run();
  assert.equal(f.state.users[0].status, "Blocked");
});
