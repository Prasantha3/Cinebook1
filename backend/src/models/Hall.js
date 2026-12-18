const mongoose = require("mongoose");

const tierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    rows: { type: [String], required: true, validate: (v) => v.length > 0 },
    seatsPerRow: { type: Number, required: true, min: 1, max: 40 },
    basePrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const hallSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    format: { type: String, enum: ["2D", "3D", "IMAX"], default: "2D" },
    tiers: { type: [tierSchema], required: true, validate: (v) => v.length > 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Hall", hallSchema);