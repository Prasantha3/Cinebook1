const express = require("express");
const Notification = require("../models/Notification");
const { authenticate, authorize } = require("../middleware/auth");
const { wrap, validId } = require("../utils/http");
const { broadcast } = require("../websocket");

const router = express.Router();
router.use(authenticate);

router.get("/", wrap(async (req, res) => {
  const notifications = await Notification.find({ audience: { $in: ["all", req.user.role] } }).sort("-createdAt");
  res.json({
    notifications: notifications.map((n) => ({ ...n.toJSON(), isRead: n.readBy.includes(req.user.id) })),
  });
}));

router.post("/", authorize("admin"), wrap(async (req, res) => {
  const { title, message, type, audience } = req.body;
  if (!title || !message) return res.status(400).json({ error: "title and message are required" });
  try {
    const notification = await Notification.create({ title, message, type, audience, createdBy: req.user.id });
    broadcast("notification:new", notification);
    return res.status(201).json({ notification });
  } catch (err) {
    if (err.name === "ValidationError") return res.status(400).json({ error: err.message });
    throw err;
  }
}));

router.patch("/:id/read", validId, wrap(async (req, res) => {
  const notification = await Notification.findByIdAndUpdate(
    req.params.id, { $addToSet: { readBy: req.user.id } }, { new: true });
  if (!notification) return res.status(404).json({ error: "Notification not found" });
  return res.json({ notification });
}));

router.delete("/:id", authorize("admin"), validId, wrap(async (req, res) => {
  const notification = await Notification.findByIdAndDelete(req.params.id);
  if (!notification) return res.status(404).json({ error: "Notification not found" });
  return res.status(204).end();
}));

module.exports = router;