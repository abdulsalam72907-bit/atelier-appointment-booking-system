const express = require("express");
const crypto = require("node:crypto");
const path = require("node:path");
const { slots, validDate, validateBooking, OPEN, CLOSE, SLOT_MINUTES } = require("./validation");

function createApp(db) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "10kb" }));
  app.use(express.static(path.join(__dirname, "..", "public")));

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  app.get("/api/availability", (req, res) => {
    const date = typeof req.query.date === "string" ? req.query.date : "";
    if (!validDate(date)) return res.status(400).json({ error: "A valid current or future date is required." });
    const booked = new Set(db.prepare("SELECT booking_time FROM bookings WHERE booking_date = ?").all(date).map(x => x.booking_time));
    res.json({
      date,
      openingHours: { opens: OPEN, closes: CLOSE, slotMinutes: SLOT_MINUTES },
      slots: slots().map(time => ({ time, available: !booked.has(time) }))
    });
  });

  app.post("/api/bookings", (req, res) => {
    const checked = validateBooking(req.body);
    if (!checked.valid) return res.status(400).json({ error: "Please correct the booking details.", details: checked.errors });
    const { name, date, time } = checked.value;
    const id = crypto.randomUUID();
    try {
      // The UNIQUE constraint is the race-condition-safe final check.
      db.prepare("INSERT INTO bookings (id, customer_name, booking_date, booking_time) VALUES (?, ?, ?, ?)")
        .run(id, name, date, time);
      return res.status(201).json({ message: "Appointment booked successfully.", booking: { id, name, date, time } });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(409).json({ error: "That time has just been booked. Please choose another slot." });
      }
      console.error(error);
      return res.status(500).json({ error: "Unable to create the booking right now." });
    }
  });

  app.post("/api/bookings/:id/cancel", (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name || name.length > 80) return res.status(400).json({ error: "Enter the name used for the booking." });
    const result = db.prepare("DELETE FROM bookings WHERE id = ? AND customer_name = ? COLLATE NOCASE")
      .run(req.params.id, name);
    if (!result.changes) return res.status(404).json({ error: "Booking not found. Check the reference and name." });
    return res.json({ message: "Appointment cancelled successfully." });
  });

  app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found." }));
  app.use((error, _req, res, _next) => {
    if (error instanceof SyntaxError && "body" in error) return res.status(400).json({ error: "Request body must be valid JSON." });
    console.error(error);
    return res.status(500).json({ error: "Unexpected server error." });
  });
  return app;
}
module.exports = { createApp };
