const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const {
  users,
  passwordResetTokens,
  hashToken,
  sanitizeUser,
} = require("../store");

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

// POST /api/auth/register
router.post("/register", authLimiter, async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!name || !email || password.length < 8) {
    return res.status(400).json({
      error: "Name, valid email, and a password of at least 8 characters are required",
    });
  }

  if (users.some((u) => u.email === email)) {
    return res.status(409).json({ error: "Email is already registered" });
  }

  const now = new Date().toISOString();
  const newUser = {
    id: crypto.randomUUID(),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: "customer", // Always default new signups to customer
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  users.push(newUser);
  const token = signToken(newUser);

  return res.status(201).json({
    token,
    user: sanitizeUser(newUser),
  });
});

// POST /api/auth/login
router.post("/login", authLimiter, async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  const user = users.find((u) => u.email === email);
  if (!user) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  if (!user.isActive) {
    return res.status(403).json({ error: "Account is suspended" });
  }

  const token = signToken(user);
  return res.json({
    token,
    user: sanitizeUser(user),
  });
});

// POST /api/auth/forgot-password
router.post("/forgot-password", authLimiter, (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const user = users.find((u) => u.email === email);

  // Generic response avoids leaking whether an email exists
  const genericResponse = {
    message: "If an account exists for that email, a reset token has been generated.",
  };

  if (!user) {
    return res.json(genericResponse);
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);

  passwordResetTokens.set(tokenHash, {
    userId: user.id,
    expiresAt: Date.now() + 15 * 60 * 1000, // 15 minutes
    used: false,
  });

  // In production, send this token in an email link rather than returning it in JSON
  return res.json({
    ...genericResponse,
    resetToken: rawToken,
    resetUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/reset-password?token=${rawToken}`,
  });
});

// POST /api/auth/reset-password
router.post("/reset-password", authLimiter, async (req, res) => {
  const token = String(req.body.token || "");
  const newPassword = String(req.body.newPassword || "");

  if (!token || newPassword.length < 8) {
    return res.status(400).json({
      error: "Valid reset token and a new password of at least 8 characters are required",
    });
  }

  const tokenHash = hashToken(token);
  const record = passwordResetTokens.get(tokenHash);

  if (!record || record.used || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: "Reset token is invalid or expired" });
  }

  const user = users.find((u) => u.id === record.userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.updatedAt = new Date().toISOString();
  record.used = true;

  return res.json({ message: "Password has been reset successfully" });
});

module.exports = router;