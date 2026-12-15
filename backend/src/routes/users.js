const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const { users, sanitizeUser } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();
const VALID_ROLES = new Set(["customer", "moderator", "admin"]);

router.use(authenticate);

// GET /api/users/me
router.get("/me", (req, res) => {
  return res.json({ user: req.user });
});

// PATCH /api/users/me
router.patch("/me", async (req, res) => {
  const user = users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) {
      return res.status(400).json({ error: "Name cannot be empty" });
    }
    user.name = name;
  }

  if (req.body.email !== undefined) {
    const email = String(req.body.email).trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: "Email cannot be empty" });
    }
    const duplicate = users.find((u) => u.email === email && u.id !== user.id);
    if (duplicate) {
      return res.status(409).json({ error: "Email is already in use" });
    }
    user.email = email;
  }

  if (req.body.password !== undefined) {
    const password = String(req.body.password);
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    user.passwordHash = await bcrypt.hash(password, 10);
  }

  user.updatedAt = new Date().toISOString();
  return res.json({ user: sanitizeUser(user) });
});

// GET /api/users (Admin only)
router.get("/", authorize("admin"), (req, res) => {
  return res.json({ users: users.map(sanitizeUser) });
});

// GET /api/users/:id (Admin only)
router.get("/:id", authorize("admin"), (req, res) => {
  const user = users.find((u) => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  return res.json({ user: sanitizeUser(user) });
});

// POST /api/users (Admin create user)
router.post("/", authorize("admin"), async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const role = VALID_ROLES.has(req.body.role) ? req.body.role : "customer";

  if (!name || !email || password.length < 8) {
    return res.status(400).json({
      error: "Name, email, and password (min 8 chars) are required",
    });
  }

  if (users.some((u) => u.email === email)) {
    return res.status(409).json({ error: "Email is already registered" });
  }

  const now = new Date().toISOString();
  const user = {
    id: crypto.randomUUID(),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role,
    isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
    createdAt: now,
    updatedAt: now,
  };

  users.push(user);
  return res.status(201).json({ user: sanitizeUser(user) });
});

// PATCH /api/users/:id (Admin update user / role / status)
router.patch("/:id", authorize("admin"), async (req, res) => {
  const user = users.find((u) => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) return res.status(400).json({ error: "Name cannot be empty" });
    user.name = name;
  }

  if (req.body.email !== undefined) {
    const email = String(req.body.email).trim().toLowerCase();
    const duplicate = users.find((u) => u.email === email && u.id !== user.id);
    if (duplicate) return res.status(409).json({ error: "Email already in use" });
    user.email = email;
  }

  if (req.body.role !== undefined) {
    if (!VALID_ROLES.has(req.body.role)) {
      return res.status(400).json({ error: "Invalid role" });
    }
    user.role = req.body.role;
  }

  if (req.body.isActive !== undefined) {
    user.isActive = Boolean(req.body.isActive);
  }

  if (req.body.password !== undefined) {
    const password = String(req.body.password);
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    user.passwordHash = await bcrypt.hash(password, 10);
  }

  user.updatedAt = new Date().toISOString();
  return res.json({ user: sanitizeUser(user) });
});

// DELETE /api/users/:id (Admin delete user)
router.delete("/:id", authorize("admin"), (req, res) => {
  const index = users.findIndex((u) => u.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: "User not found" });
  }
  if (users[index].id === req.user.id) {
    return res.status(400).json({ error: "Admins cannot delete their own active account" });
  }

  users.splice(index, 1);
  return res.status(204).send();
});

module.exports = router;