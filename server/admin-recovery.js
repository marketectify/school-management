import mongoose from "mongoose";
import { createHash } from "node:crypto";
import { hashPassword } from "./auth.js";

export const AdminPasswordRecovery = mongoose.model(
  "AdminPasswordRecovery",
  new mongoose.Schema({
    operationDigest: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, required: true },
    email: { type: String, required: true },
    completedAt: { type: Date, default: Date.now },
  }),
);

const configurationError = (message) =>
  Object.assign(new Error(message), { code: "ADMIN_RECOVERY_CONFIGURATION" });

// This operation is available only to the owner controlling the server's environment.
// A permanent operation marker makes a stale flag harmless on subsequent restarts.
export async function recoverAdministrator({
  User,
  Session,
  Recovery = AdminPasswordRecovery,
  env = process.env,
  hash = hashPassword,
}) {
  const operation = env.ADMIN_PASSWORD_RESET_ONCE;
  if (!operation) return { status: "disabled" };
  if (
    typeof operation !== "string" ||
    !/^[A-Za-z0-9_-]{32,128}$/.test(operation)
  ) {
    throw configurationError(
      "ADMIN_PASSWORD_RESET_ONCE must be a new random identifier of 32–128 characters.",
    );
  }
  const email = env.SEED_ADMIN_EMAIL?.trim().toLowerCase(),
    password = env.SEED_ADMIN_PASSWORD;
  if (
    !email ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128 ||
    password.trim() !== password ||
    /[\r\n]/.test(password)
  ) {
    throw configurationError(
      "Set SEED_ADMIN_EMAIL and a new SEED_ADMIN_PASSWORD of 12–128 characters without surrounding whitespace.",
    );
  }
  const operationDigest = createHash("sha256").update(operation).digest("hex");
  await Recovery.init();
  if (await Recovery.exists({ operationDigest }))
    return { status: "already-applied" };
  const passwordHash = await hash(password);
  try {
    return await User.db.transaction(async (session) => {
      if (await Recovery.findOne({ operationDigest }).session(session))
        return { status: "already-applied" };
      const account = await User.findOne({ email, role: "admin" }).session(
        session,
      );
      if (!account)
        throw Object.assign(
          new Error(
            "SEED_ADMIN_EMAIL does not match an existing administrator.",
          ),
          { code: "ADMIN_ACCOUNT_NOT_FOUND" },
        );
      await Recovery.create([{ operationDigest, userId: account._id, email }], {
        session,
      });
      const result = await User.updateOne(
        { _id: account._id, role: "admin" },
        { $set: { passwordHash }, $inc: { sessionVersion: 1 } },
        { session, runValidators: true },
      );
      if (result.matchedCount !== 1)
        throw Object.assign(
          new Error("The administrator account changed during recovery."),
          { code: "ADMIN_ACCOUNT_CHANGED" },
        );
      await Session.deleteMany({ userId: account._id }, { session });
      return { status: "reset" };
    });
  } catch (error) {
    if (error.code === 11000 && (await Recovery.exists({ operationDigest })))
      return { status: "already-applied" };
    throw error;
  }
}
