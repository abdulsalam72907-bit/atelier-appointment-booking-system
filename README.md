# Atelier — Appointment Booking System

A working appointment booking website using Node.js, Express, SQLite (via sql.js/WebAssembly), HTML, CSS and JavaScript.

## Run

Requirements: Node.js 20.9+ and npm.

```bash
npm install
npm start
```

Open http://localhost:3000. The SQLite database file is created automatically at `data/bookings.sqlite`. SQLite runs through WebAssembly (`sql.js`), so Windows does not need Visual Studio C++ Build Tools or native `node-gyp` compilation. No Supabase credentials are needed.

Use `npm run dev` for Node's watch mode.

## Booking rules

- Opening hours: 09:00–17:00 daily.
- Appointment slots: 30 minutes; last start time is 16:30.
- Server validates the name, actual date, past dates, and allowed time slots.
- SQLite enforces `UNIQUE(booking_date, booking_time)`, which is the final protection against concurrent double bookings.
- Cancellation requires both the UUID booking reference and the name used for the booking. Cancelling deletes the row and releases the slot.

## API

All endpoints return JSON.

### Health

`GET /api/health` → `200 { "status": "ok" }`

### Availability

`GET /api/availability?date=YYYY-MM-DD`

Returns opening hours and each slot's `available` boolean. Invalid or past dates return `400`.

### Create booking

`POST /api/bookings`

```json
{ "name": "Alex Morgan", "date": "2027-01-05", "time": "10:30" }
```

- `201`: booked; response contains UUID reference, name, date and time.
- `400`: invalid input.
- `409`: slot already taken, including simultaneous competing requests.

### Cancel booking

`POST /api/bookings/:id/cancel`

```json
{ "name": "Alex Morgan" }
```

- `200`: cancelled.
- `400`: missing/invalid name.
- `404`: reference/name combination not found.

## Demonstrate double-booking protection

```bash
npm run test:concurrency
npm test
```

The concurrency test sends two POST requests at the same time for the same slot. Expected results are one `201 Created` and one `409 Conflict`. The automated test also checks health, validation, availability, cancellation, and that a cancelled slot becomes free again.

## Database

`src/database.js` initializes SQLite through WebAssembly and creates the table with:

```sql
CONSTRAINT unique_appointment_slot UNIQUE (booking_date, booking_time)
```

The app does not rely solely on a prior availability lookup; the database itself rejects a duplicate slot.

## Configuration

Optional environment variables: `PORT` (default 3000) and `DB_FILE` (default `./data/bookings.sqlite`). `.env.example` documents them. Node does not load `.env` files automatically; export variables in the shell or add a dotenv package if desired.

## Scope and production notes

This is a functional educational/demo project. It does not implement user accounts, email/SMS notifications, payments, or strong identity verification. UUID plus matching name is used for cancellation. A real deployment should add authentication or stronger verification, rate limiting, HTTPS, backups, and monitoring.
