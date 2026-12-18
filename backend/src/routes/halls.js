const express = require("express");
const Hall = require("../models/Hall");
const Showtime = require("../models/Showtime");
const { authenticate, authorize } = require("../middleware/auth");
const { wrap, validId } = require("../utils/http");
const { buildSeatLayout } = require("../utils/scheduling");

const router = express.Router();

router.get("/", wrap(async (_req, res) => {
  res.json({ halls: await Hall.find({ isActive: true }).sort("name") });
}));

router.get("/:id", validId, wrap(async (req, res) => {
  const hall = await Hall.findById(req.params.id);
  if (!hall) return res.status(404).json({ error: "Hall not found" });
  return res.json({ hall });
}));

router.get("/:id/seats", validId, wrap(async (req, res) => {
  const hall = await Hall.findById(req.params.id);
  if (!hall) return res.status(404).json({ error: "Hall not found" });
  return res.json({ hallId: hall.id, seats: buildSeatLayout(hall) });
}));

router.post("/", authenticate, authorize("admin"), wrap(async (req, res) => {
  try {
    const hall = await Hall.create(req.body);
    return res.status(201).json({ hall });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "Hall name already exists" });
    if (err.name === "ValidationError") return res.status(400).json({ error: err.message });
    throw err;
  }
}));

router.patch("/:id", authenticate, authorize("admin"), validId, wrap(async (req, res) => {
  try {
    const hall = await Hall.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!hall) return res.status(404).json({ error: "Hall not found" });
    return res.json({ hall });
  } catch (err) {
    if (err.name === "ValidationError") return res.status(400).json({ error: err.message });
    throw err;
  }
}));

router.delete("/:id", authenticate, authorize("admin"), validId, wrap(async (req, res) => {
  const upcoming = await Showtime.countDocuments({ hall: req.params.id, startTime: { $gt: new Date() } });
  if (upcoming > 0) return res.status(409).json({ error: "Hall has upcoming showtimes" });
  const hall = await Hall.findByIdAndDelete(req.params.id);
  if (!hall) return res.status(404).json({ error: "Hall not found" });
  return res.status(204).end();
}));

module.exports = router;