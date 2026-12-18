const express = require("express");
const Hall = require("../models/Hall");
const Showtime = require("../models/Showtime");
const { authenticate, authorize } = require("../middleware/auth");
const { wrap, validId } = require("../utils/http");
const { CLEANING_BUFFER_MIN } = require("../utils/scheduling");
const { broadcast } = require("../websocket");

const router = express.Router();

function findClash(hall, start, end, ignoreId) {
  const buffer = CLEANING_BUFFER_MIN * 60 * 1000;
  const query = {
    hall,
    status: "scheduled",
    startTime: { $lt: new Date(new Date(end).getTime() + buffer) },
    endTime: { $gt: new Date(new Date(start).getTime() - buffer) },
  };
  if (ignoreId) query._id = { $ne: ignoreId };
  return Showtime.findOne(query);
}

function checkTimes(start, end) {
  if (isNaN(new Date(start)) || isNaN(new Date(end))) return "startTime and endTime must be valid dates";
  if (new Date(end) <= new Date(start)) return "endTime must be after startTime";
  return null;
}

router.get("/", wrap(async (req, res) => {
  const filter = { status: "scheduled" };
  if (req.query.movieId) filter.movieId = req.query.movieId;
  if (req.query.hallId) filter.hall = req.query.hallId;
  if (req.query.date) {
    const day = new Date(`${req.query.date}T00:00:00.000Z`);
    filter.startTime = { $gte: day, $lt: new Date(day.getTime() + 24 * 3600 * 1000) };
  }
  res.json({ showtimes: await Showtime.find(filter).populate("hall", "name format").sort("startTime") });
}));

router.get("/:id", validId, wrap(async (req, res) => {
  const showtime = await Showtime.findById(req.params.id).populate("hall");
  if (!showtime) return res.status(404).json({ error: "Showtime not found" });
  return res.json({ showtime });
}));

router.post("/", authenticate, authorize("admin"), wrap(async (req, res) => {
  const { movieId, hall, startTime, endTime, surcharge } = req.body;
  if (!movieId || !hall) return res.status(400).json({ error: "movieId and hall are required" });
  const timeError = checkTimes(startTime, endTime);
  if (timeError) return res.status(400).json({ error: timeError });
  if (!(await Hall.exists({ _id: hall }))) return res.status(404).json({ error: "Hall not found" });
  if (await findClash(hall, startTime, endTime)) {
    return res.status(409).json({ error: "Showtime clashes with another show in this hall" });
  }
  const showtime = await Showtime.create({ movieId, hall, startTime, endTime, surcharge });
  broadcast("showtime:created", { id: showtime.id });
  return res.status(201).json({ showtime });
}));

router.patch("/:id", authenticate, authorize("admin"), validId, wrap(async (req, res) => {
  const showtime = await Showtime.findById(req.params.id);
  if (!showtime) return res.status(404).json({ error: "Showtime not found" });
  Object.assign(showtime, req.body);
  const timeError = checkTimes(showtime.startTime, showtime.endTime);
  if (timeError) return res.status(400).json({ error: timeError });
  if (showtime.status === "scheduled" && (await findClash(showtime.hall, showtime.startTime, showtime.endTime, showtime.id))) {
    return res.status(409).json({ error: "Showtime clashes with another show in this hall" });
  }
  await showtime.save();
  broadcast("showtime:updated", { id: showtime.id, status: showtime.status });
  return res.json({ showtime });
}));

router.delete("/:id", authenticate, authorize("admin"), validId, wrap(async (req, res) => {
  const showtime = await Showtime.findByIdAndDelete(req.params.id);
  if (!showtime) return res.status(404).json({ error: "Showtime not found" });
  broadcast("showtime:deleted", { id: req.params.id });
  return res.status(204).end();
}));

module.exports = router;