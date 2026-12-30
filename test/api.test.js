const test = require("node:test");
const assert = require("node:assert/strict");
const { createDatabase } = require("../src/database");
const { createApp } = require("../src/app");

function tomorrow() {
  const d = new Date(); d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

test("API validates, prevents simultaneous duplicate bookings, and cancels", async (t) => {
  const db = await createDatabase(":memory:"), server = createApp(db).listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { await new Promise(resolve => server.close(resolve)); db.close(); });

  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });

  const date = tomorrow();
  const bad = await fetch(`${base}/api/bookings`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({name:"",date,time:"08:00"}) });
  assert.equal(bad.status, 400);

  const available = await fetch(`${base}/api/availability?date=${date}`);
  const slots = (await available.json()).slots;
  assert.equal(slots.length, 16);
  assert.equal(slots[0].time, "09:00");
  assert.equal(slots[15].time, "16:30");

  const payload = JSON.stringify({name:"Test Customer",date,time:"10:00"});
  const send = () => fetch(`${base}/api/bookings`, {method:"POST",headers:{"Content-Type":"application/json"},body:payload});
  const [a,b] = await Promise.all([send(),send()]);
  assert.deepEqual([a.status,b.status].sort(), [201,409]);
  const winner = await (a.status === 201 ? a : b).json();

  const wrong = await fetch(`${base}/api/bookings/${winner.booking.id}/cancel`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"Wrong Name"})});
  assert.equal(wrong.status,404);
  const cancelled = await fetch(`${base}/api/bookings/${winner.booking.id}/cancel`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"Test Customer"})});
  assert.equal(cancelled.status,200);

  const refreshed = await fetch(`${base}/api/availability?date=${date}`);
  assert.equal((await refreshed.json()).slots.find(x=>x.time==="10:00").available,true);
});
