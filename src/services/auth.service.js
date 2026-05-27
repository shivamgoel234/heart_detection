import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../config/index.js";
import { memory, publicUser } from "./store.js";
import { sha256 } from "../utils/crypto.js";

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, config.jwt.secret, { expiresIn: config.jwt.expiry });
}

function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, type: "refresh" }, config.jwt.refreshSecret, { expiresIn: config.jwt.refreshExpiry });
}

function persistRefreshToken(userId, token, deviceInfo = {}) {
  memory.refreshTokens.push({
    id: randomUUID(),
    userId,
    tokenHash: sha256(token),
    deviceInfo,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    createdAt: Date.now(),
    revokedAt: null
  });
}

export async function register({ email, password, firstName = "Alex", lastName = "Johnson", timezone = "UTC" }, deviceInfo = {}) {
  const normalizedEmail = email.toLowerCase().trim();
  if (memory.users.some(user => user.email === normalizedEmail)) {
    const error = new Error("Email is already registered");
    error.status = 409;
    error.code = "EMAIL_EXISTS";
    throw error;
  }
  const user = {
    id: randomUUID(),
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 12),
    firstName,
    lastName,
    timezone,
    units: "metric",
    notificationPrefs: { push: true, email: false, sms: false },
    healthGoals: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  memory.users.push(user);
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  persistRefreshToken(user.id, refreshToken, deviceInfo);
  return { user: publicUser(user), accessToken, refreshToken };
}

export async function login({ email, password }, deviceInfo = {}) {
  const user = memory.users.find(row => row.email === email.toLowerCase().trim());
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    const error = new Error("Invalid email or password");
    error.status = 401;
    error.code = "INVALID_CREDENTIALS";
    throw error;
  }
  user.lastLoginAt = new Date().toISOString();
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  persistRefreshToken(user.id, refreshToken, deviceInfo);
  return { user: publicUser(user), accessToken, refreshToken };
}

export function refresh(refreshToken) {
  const payload = jwt.verify(refreshToken, config.jwt.refreshSecret);
  const record = memory.refreshTokens.find(token => token.tokenHash === sha256(refreshToken) && !token.revokedAt);
  if (!record || record.expiresAt < Date.now()) {
    const error = new Error("Refresh token is expired or revoked");
    error.status = 401;
    error.code = "INVALID_REFRESH_TOKEN";
    throw error;
  }
  const user = memory.users.find(row => row.id === payload.sub);
  if (!user) {
    const error = new Error("User not found");
    error.status = 401;
    error.code = "USER_NOT_FOUND";
    throw error;
  }
  record.revokedAt = Date.now();
  const accessToken = signAccessToken(user);
  const nextRefreshToken = signRefreshToken(user);
  persistRefreshToken(user.id, nextRefreshToken, record.deviceInfo);
  return { user: publicUser(user), accessToken, refreshToken: nextRefreshToken };
}

export function revoke(refreshToken) {
  const hash = sha256(refreshToken);
  for (const record of memory.refreshTokens) {
    if (record.tokenHash === hash) record.revokedAt = Date.now();
  }
}

export function findUserById(id) {
  return memory.users.find(user => user.id === id);
}
