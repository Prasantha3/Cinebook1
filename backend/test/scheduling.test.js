const test = require("node:test");
const assert = require("node:assert");
const { overlaps, buildSeatLayout } = require("../src/utils/scheduling");

test("overlapping shows clash", () => {
  assert.ok(overlaps("2026-12-20T18:00Z", "2026-12-20T20:00Z", "2026-12-20T19:00Z", "2026-12-20T21:00Z"));
});

test("a show inside the 15 minute cleaning buffer clashes", () => {
  assert.ok(overlaps("2026-12-20T18:00Z", "2026-12-20T20:00Z", "2026-12-20T20:10Z", "2026-12-20T22:00Z"));
});

test("a show after the buffer does not clash", () => {
  assert.ok(!overlaps("2026-12-20T18:00Z", "2026-12-20T20:00Z", "2026-12-20T20:30Z", "2026-12-20T22:00Z"));
});

test("seat layout counts seats and applies prices", () => {
  const hall = { tiers: [
    { name: "Standard", rows: ["A", "B"], seatsPerRow: 10, basePrice: 14.5 },
    { name: "VIP Recliner", rows: ["C"], seatsPerRow: 4, basePrice: 17.5 },
  ] };
  const seats = buildSeatLayout(hall, 2);
  assert.strictEqual(seats.length, 24);
  assert.strictEqual(seats[0].price, 16.5);
});