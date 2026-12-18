const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: { type: String, enum: ["announcement", "booking", "release", "promo"], default: "announcement" },
    audience: { type: String, enum: ["all", "customer", "moderator", "admin"], default: "all" },
    createdBy: { type: String },
    readBy: { type: [String], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Notification", notificationSchema);