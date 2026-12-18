const mongoose = require("mongoose");

const showtimeSchema = new mongoose.Schema(
  {
    movieId: { type: String, required: true }, // comes from Chaniru's movies API
    hall: { type: mongoose.Schema.Types.ObjectId, ref: "Hall", required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    surcharge: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["scheduled", "cancelled"], default: "scheduled" },
  },
  { timestamps: true }
);

showtimeSchema.index({ hall: 1, startTime: 1 });

module.exports = mongoose.model("Showtime", showtimeSchema);