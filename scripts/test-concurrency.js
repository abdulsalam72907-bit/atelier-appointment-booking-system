const { createDatabase } = require("../src/database");
const { createApp } = require("../src/app");
async function main() {
  const db = await createDatabase(":memory:"), server = createApp(db).listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  try {
    const d = new Date(); d.setDate(d.getDate()+1);
    const date = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    const body = JSON.stringify({name:"Concurrency Test",date,time:"11:00"});
    const request = () => fetch(`http://127.0.0.1:${server.address().port}/api/bookings`, {method:"POST",headers:{"Content-Type":"application/json"},body});
    const responses = await Promise.all([request(),request()]);
    const statuses = responses.map(r=>r.status).sort();
    console.log("Concurrent response codes:", statuses.join(", "));
    if (statuses[0] !== 201 || statuses[1] !== 409) throw new Error("Expected one successful booking and one conflict.");
    console.log("PASS: the SQLite UNIQUE(date, time) rule prevented a double booking.");
  } finally {
    await new Promise(resolve=>server.close(resolve)); db.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
