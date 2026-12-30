"use strict";
const $ = (id) => document.getElementById(id);
const form = $("booking-form"), nameInput = $("customer-name"), dateInput = $("booking-date");
const slotsBox = $("time-slots"), selectedInput = $("selected-time"), message = $("booking-message");
let selectedTime = "", requestNumber = 0, toastTimer;

function dateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
dateInput.min = dateString();
dateInput.value = dateString();
$("year").textContent = new Date().getFullYear();

function setMessage(element, text, kind = "") {
  element.textContent = text;
  element.className = `message ${kind}`.trim();
}
function toast(text) {
  const el = $("toast"); el.textContent = text; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}
function timeLabel(time) {
  const [h,m] = time.split(":").map(Number), d = new Date();
  d.setHours(h,m,0,0);
  return new Intl.DateTimeFormat(undefined,{hour:"numeric",minute:"2-digit"}).format(d);
}
function dateLabel(value) {
  return new Intl.DateTimeFormat(undefined,{weekday:"long",month:"long",day:"numeric"}).format(new Date(`${value}T12:00:00`));
}
function renderSlots(slots) {
  slotsBox.replaceChildren(); selectedTime = ""; selectedInput.value = "";
  if (!slots.length) {
    const empty = document.createElement("div"); empty.className = "placeholder";
    empty.textContent = "No appointment times are available for this date."; slotsBox.append(empty); return;
  }
  slots.forEach(slot => {
    const button = document.createElement("button");
    button.type = "button"; button.className = "slot"; button.textContent = timeLabel(slot.time);
    button.disabled = !slot.available;
    button.setAttribute("aria-label", `${timeLabel(slot.time)}, ${slot.available ? "available" : "booked"}`);
    if (slot.available) button.addEventListener("click", () => {
      slotsBox.querySelectorAll(".slot").forEach(el => { el.classList.remove("selected"); el.setAttribute("aria-pressed","false"); });
      button.classList.add("selected"); button.setAttribute("aria-pressed","true");
      selectedTime = slot.time; selectedInput.value = slot.time; $("time-error").textContent = "";
    });
    slotsBox.append(button);
  });
}
async function loadAvailability() {
  const date = dateInput.value, current = ++requestNumber;
  selectedTime = ""; selectedInput.value = ""; setMessage(message,"");
  $("time-error").textContent = "";
  if (!date) { $("slot-date-label").textContent = "Select a date first"; slotsBox.innerHTML = '<div class="placeholder">Choose a date to see available times.</div>'; return; }
  $("slot-date-label").textContent = dateLabel(date);
  slotsBox.innerHTML = '<div class="placeholder">Checking available times…</div>';
  try {
    const response = await fetch(`/api/availability?date=${encodeURIComponent(date)}`);
    const data = await response.json();
    if (current !== requestNumber) return;
    if (!response.ok) { slotsBox.innerHTML = ""; const el=document.createElement("div"); el.className="placeholder"; el.textContent=data.error || "Unable to load slots."; slotsBox.append(el); return; }
    renderSlots(data.slots);
  } catch {
    if (current === requestNumber) slotsBox.innerHTML = '<div class="placeholder">Server unavailable. Please try again.</div>';
  }
}
dateInput.addEventListener("change", loadAvailability);

form.addEventListener("submit", async event => {
  event.preventDefault();
  ["name-error","date-error","time-error"].forEach(id => $(id).textContent = "");
  setMessage(message,"");
  const name = nameInput.value.trim(), date = dateInput.value, time = selectedTime;
  if (name.length < 2 || name.length > 80) { $("name-error").textContent = "Enter a name between 2 and 80 characters."; nameInput.focus(); return; }
  if (!date) { $("date-error").textContent = "Choose an appointment date."; dateInput.focus(); return; }
  if (!time) { $("time-error").textContent = "Choose one of the available times."; return; }
  const button = $("book-button"); button.disabled = true; button.textContent = "Reserving your time…";
  try {
    const response = await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,date,time})});
    const data = await response.json();
    if (response.status === 201) {
      setMessage(message,`Confirmed! Your booking reference is ${data.booking.id}. Save it to cancel later.`,"success");
      $("cancel-id").value = data.booking.id; $("cancel-name").value = data.booking.name;
      toast("Your appointment is confirmed."); await loadAvailability();
    } else if (response.status === 409) {
      setMessage(message,data.error,"error"); await loadAvailability();
    } else {
      setMessage(message,data.details ? Object.values(data.details).join(" ") : data.error || "Booking failed.","error");
    }
  } catch { setMessage(message,"Could not connect to the server. Please try again.","error"); }
  finally { button.disabled = false; button.innerHTML = 'Confirm appointment <span>→</span>'; }
});

$("cancel-form").addEventListener("submit", async event => {
  event.preventDefault(); const id=$("cancel-id").value.trim(), name=$("cancel-name").value.trim();
  setMessage($("cancel-message"),"");
  if (!id || !name) { setMessage($("cancel-message"),"Enter both your booking reference and name.","error"); return; }
  const button = event.currentTarget.querySelector("button"); button.disabled=true; button.textContent="Cancelling…";
  try {
    const response = await fetch(`/api/bookings/${encodeURIComponent(id)}/cancel`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name})});
    const data = await response.json();
    if (response.ok) { setMessage($("cancel-message"),data.message,"success"); toast("Appointment cancelled."); await loadAvailability(); }
    else setMessage($("cancel-message"),data.error || "Cancellation failed.","error");
  } catch { setMessage($("cancel-message"),"Could not connect to the server.","error"); }
  finally { button.disabled=false; button.innerHTML='Cancel appointment <span>→</span>'; }
});
loadAvailability();
