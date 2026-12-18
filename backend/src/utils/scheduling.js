const CLEANING_BUFFER_MIN = 15;

function overlaps(aStart, aEnd, bStart, bEnd, bufferMin = CLEANING_BUFFER_MIN) {
  const buffer = bufferMin * 60 * 1000;
  return new Date(aStart) < new Date(bEnd).getTime() + buffer &&
    new Date(bStart) < new Date(aEnd).getTime() + buffer;
}

function buildSeatLayout(hall, surcharge = 0) {
  const seats = [];
  for (const tier of hall.tiers) {
    for (const row of tier.rows) {
      for (let number = 1; number <= tier.seatsPerRow; number++) {
        seats.push({ seatId: `${row}${number}`, row, number, tier: tier.name, price: tier.basePrice + surcharge });
      }
    }
  }
  return seats;
}

module.exports = { overlaps, buildSeatLayout, CLEANING_BUFFER_MIN };