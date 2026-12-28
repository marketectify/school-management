import {
  createHash,
  randomBytes,
  scrypt as derive,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { Session, User } from "./db.js";
import { AdminRole } from "./admin-models.js";
import { systemRoles } from "../administration.js";
import { noteLogin } from "./login-events.js";
import { demoOpen, demoUser } from "./demo.js";

const scrypt = promisify(derive);
// Changed by the Security Policy page; these are the defaults.
export const policy = { hours: 8, attempts: 20 };
const cookie = "school_session";
const options = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.COOKIE_SECURE === "true",
  path: "/",
};
const digest = (token) => createHash("sha256").update(token).digest("hex");
export const sessionDigest = (req) => digest(readToken(req) ?? "");
const readToken = (req) =>
  req.headers.cookie?.match(
    /(?:^|;\s*)school_session=([a-f0-9]{64})(?:;|$)/,
  )?.[1];

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await scrypt(password, salt, 64)).toString("hex");
}

export async function verifyPassword(password, hash) {
  const [salt, value] = hash.split(":");
  return timingSafeEqual(
    await scrypt(password, salt, 64),
    Buffer.from(value, "hex"),
  );
}

const fallbackHash = "0".repeat(32) + ":" + "0".repeat(128);
export const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  username: user.username,
  emailVerified: !!user.emailVerifiedAt,
  role: user.role,
  roleId: user.roleId,
  status: user.status || "Active",
  studentIds: user.studentIds,
  schoolId: user.schoolId ?? null,
  access: user.access,
  ...(user.demo ? { demo: true } : {}),
});
export async function loadAccess(user) {
  if (!user || (user.status && user.status !== "Active")) return false;
  if (!user.roleId) return true;
  const profile =
    systemRoles.find((role) => role._id === user.roleId) ||
    (/^[a-f0-9]{24}$/i.test(user.roleId)
      ? await AdminRole.findById(user.roleId)
      : null);
  if (!profile || profile.status !== "Active" || profile.baseRole !== user.role)
    return false;
  user.access = [...profile.permissions];
  return true;
}

export function createLogin({
  Users = User,
  Sessions = Session,
  session = establishSession,
} = {}) {
  return async function login(req, res) {
    const { password } = req.body ?? {};
    const identifier = req.body?.identifier ?? req.body?.email;
    if (
      typeof identifier !== "string" ||
      !identifier.trim() ||
      identifier.length > 254 ||
      typeof password !== "string" ||
      password.length > 128
    ) {
      return res
        .status(400)
        .json({ message: "Enter your email or username and password." });
    }
    const value = identifier.trim().toLowerCase();
    const user = await Users.findOne(
      value.includes("@") ? { email: value } : { username: value },
    ).select("+passwordHash +totpSecret +totpBackup +totpStep");
    const valid = await verifyPassword(
      password,
      user?.passwordHash ?? fallbackHash,
    );
    if (!user || !valid) {
      noteLogin(req, value, false, "Wrong password");
      return res
        .status(401)
        .json({ message: "Email, username or password is incorrect." });
    }
    if (!(await loadAccess(user))) {
      noteLogin(req, user.email, false, "Account not active");
      return res.status(403).json({
        message: "This account is not active. Contact your administrator.",
      });
    }
    if (user.totpOn) {
      const { acceptCode } = await import("./two-step.js");
      const code = req.body?.code;
      if (!code)
        return res
          .status(401)
          .json({ needCode: true, message: "Enter the code from your authenticator app." });
      if (!(await acceptCode(Users, user, code))) {
        noteLogin(req, user.email, false, "Wrong two step code");
        return res
          .status(401)
          .json({ needCode: true, message: "That code is not correct." });
      }
    }
    noteLogin(req, user.email, true);
    await session(req, res, user, { Users, Sessions });
    res.json(publicUser(user));
  };
}
export const login = createLogin();
export async function establishSession(
  req,
  res,
  user,
  { Users = User, Sessions = Session } = {},
) {
  const previous = readToken(req);
  if (previous) await Sessions.deleteOne({ digest: digest(previous) });
  const token = randomBytes(32).toString("hex");
  const duration = policy.hours * 60 * 60 * 1000;
  const agent = String(req.headers?.["user-agent"] ?? "").slice(0, 300);
  await Sessions.create({
    ...(agent ? { agent, ip: String(req.headers["x-forwarded-for"] ?? "").split(",").at(-1).trim().slice(0, 60) } : {}),
    digest: digest(token),
    userId: user.id || user._id,
    version: user.sessionVersion || 0,
    expiresAt: new Date(Date.now() + duration),
  });
  await Users.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } });
  res.cookie(cookie, token, { ...options, maxAge: duration });
}

export function createRequireUser({ Users = User, Sessions = Session } = {}) {
  return async function requireUser(req, res, next) {
    const token = readToken(req);
    const session =
      token &&
      (await Sessions.findOne({
        digest: digest(token),
        expiresAt: { $gt: new Date() },
      }));
    if (session?.demo && (await demoOpen())) {
      req.user = demoUser();
      return next();
    }
    req.user = session && !session.demo && (await Users.findById(session.userId));
    if (req.user && (session.version || 0) !== (req.user.sessionVersion || 0))
      req.user = null;
    if (!(await loadAccess(req.user)))
      return res
        .status(401)
        .json({ message: "Please sign in with an active account." });
    next();
  };
}
export const requireUser = createRequireUser();
export async function openDemo(req, res) {
  if (!(await demoOpen()))
    return res.status(404).json({ message: "The demo is closed at the moment." });
  const token = randomBytes(32).toString("hex"), duration = 2 * 60 * 60 * 1000, user = demoUser();
  await Session.create({ digest: digest(token), userId: user._id, demo: true, expiresAt: new Date(Date.now() + duration) });
  res.cookie(cookie, token, { ...options, maxAge: duration });
  res.json(publicUser(user));
}
export async function logout(req, res) {
  const token = readToken(req);
  if (token) await Session.deleteOne({ digest: digest(token) });
  res.clearCookie(cookie, options).sendStatus(204);
}
