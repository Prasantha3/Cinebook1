const crypto = require("crypto");
const express = require("express");
const { users, reports } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();
const VALID_STATUSES = new Set(["open", "in_review", "resolved", "dismissed"]);

router.use(authenticate);

// POST /api/reports
router.post("/", (req, res) => {
  const reportedUserId = String(req.body.reportedUserId || "").trim();
  const reason = String(req.body.reason || "").trim();
  const details = String(req.body.details || "").trim();

  if (!reportedUserId || !reason) {
    return res.status(400).json({ error: "reportedUserId and reason are required" });
  }

  if (reportedUserId === req.user.id) {
    return res.status(400).json({ error: "You cannot report your own account" });
  }

  const targetUser = users.find((u) => u.id === reportedUserId);
  if (!targetUser) {
    return res.status(404).json({ error: "Reported user not found" });
  }

  const now = new Date().toISOString();
  const report = {
    id: crypto.randomUUID(),
    reporterId: req.user.id,
    reportedUserId,
    reason,
    details,
    status: "open",
    moderatorNote: "",
    createdAt: now,
    updatedAt: now,
  };

  reports.push(report);
  return res.status(201).json({ report });
});

// GET /api/reports/mine
router.get("/mine", (req, res) => {
  const mine = reports.filter((r) => r.reporterId === req.user.id);
  return res.json({ reports: mine });
});

// GET /api/reports (Admin / Moderator)
router.get("/", authorize("admin", "moderator"), (req, res) => {
  const { status } = req.query;
  const filtered = status ? reports.filter((r) => r.status === status) : reports;
  return res.json({ reports: filtered });
});

// PATCH /api/reports/:id (Admin / Moderator)
router.patch("/:id", authorize("admin", "moderator"), (req, res) => {
  const report = reports.find((r) => r.id === req.params.id);
  if (!report) {
    return res.status(404).json({ error: "Report not found" });
  }

  if (req.body.status !== undefined) {
    if (!VALID_STATUSES.has(req.body.status)) {
      return res.status(400).json({ error: "Invalid report status" });
    }
    report.status = req.body.status;
  }

  if (req.body.moderatorNote !== undefined) {
    report.moderatorNote = String(req.body.moderatorNote).trim();
  }

  report.reviewedBy = req.user.id;
  report.updatedAt = new Date().toISOString();
  return res.json({ report });
});

module.exports = router;