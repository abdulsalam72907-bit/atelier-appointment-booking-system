const path = require("node:path");
const { createDatabase } = require("./database");
const { createApp } = require("./app");

const port = Number.parseInt(process.env.PORT || "3000", 10);
const databaseFile = process.env.DB_FILE ? path.resolve(process.env.DB_FILE) : path.join(__dirname, "..", "data", "bookings.sqlite");
async function main() {
  const db = await createDatabase(databaseFile);
  const server = createApp(db).listen(port, () => {
    console.log(`Appointment booking server: http://localhost:${port}`);
    console.log("Health check: GET /api/health");
    console.log(`SQLite database: ${databaseFile}`);
  });

  function shutdown() {
    server.close(() => { db.close(); process.exit(0); });
  }
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("Could not initialize SQLite database:", error);
  process.exit(1);
});
