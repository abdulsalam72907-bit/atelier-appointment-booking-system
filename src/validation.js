const OPEN = "09:00";
const CLOSE = "17:00";
const SLOT_MINUTES = 30;

function localDateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isRealDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return parsed.getUTCFullYear() === y && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === d;
}

function validDate(value, now = new Date()) {
  return isRealDate(value) && value >= localDateString(now);
}

function slots() {
  const result = [];
  for (let minutes = 9 * 60; minutes + SLOT_MINUTES <= 17 * 60; minutes += SLOT_MINUTES) {
    result.push(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
  }
  return result;
}

function validateBooking(body, now = new Date()) {
  const errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, errors: { body: "A JSON request body is required." } };
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const date = typeof body.date === "string" ? body.date.trim() : "";
  const time = typeof body.time === "string" ? body.time.trim() : "";
  if (name.length < 2 || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) errors.name = "Enter a valid name (2–80 characters).";
  if (!date || !isRealDate(date)) errors.date = "Enter a real date in YYYY-MM-DD format.";
  else if (!validDate(date, now)) errors.date = "Appointments cannot be booked in the past.";
  if (!slots().includes(time)) errors.time = "Choose a 30-minute slot between 09:00 and 16:30.";
  return { valid: Object.keys(errors).length === 0, errors, value: { name, date, time } };
}

module.exports = { OPEN, CLOSE, SLOT_MINUTES, localDateString, isRealDate, validDate, slots, validateBooking };
