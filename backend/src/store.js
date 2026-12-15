const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const users = [];
const reports = [];
const passwordResetTokens = new Map(); // tokenHash -> { userId, expiresAt, used }

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function sanitizeUser(user) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

function seedDefaultAdmin() {
  if (users.length > 0) return;
  const now = new Date().toISOString();
  users.push({
    id: crypto.randomUUID(),
    name: "Admin User",
    email: "admin@cinebook.local",
    passwordHash: bcrypt.hashSync("Admin@12345", 10),
    role: "admin",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });
}

seedDefaultAdmin();

module.exports = {
  users,
  reports,
  passwordResetTokens,
  hashToken,
  sanitizeUser,
};