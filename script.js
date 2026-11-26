const STORAGE_KEY = "queueflow_state_v1";
let queue = [];
let history = [];
let nextToken = 1;
let lastServed = null;
let toastTimer;

const $ = (id) => document.getElementById(id);
const form = $("customerForm");
const nameInput = $("customerName");

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) {
      queue = Array.isArray(saved.queue) ? saved.queue : [];
      history = Array.isArray(saved.history) ? saved.history : [];
      nextToken = Number.isInteger(saved.nextToken) && saved.nextToken > 0 ? saved.nextToken : 1;
      lastServed = saved.lastServed || null;
    }
  } catch (error) {
    console.warn("Could not restore saved queue:", error);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ queue, history, nextToken, lastServed }));
}

function tokenLabel(number) {
  return `#${String(number).padStart(3, "0")}`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function renderQueue() {
  $("waitingCount").textContent = queue.length;
  $("queueChip").textContent = queue.length;
  $("nextToken").textContent = String(nextToken).padStart(3, "0");
  $("servedCount").textContent = history.length;

  if (!queue.length) {
    $("queueList").innerHTML = `<div class="empty-state"><div class="empty-illustration">⌁</div><strong>Your queue is clear</strong><p>Add a customer to get started.</p></div>`;
    $("queueSummary").textContent = "No customers waiting";
  } else {
    $("queueList").innerHTML = queue.map((person, index) => `
      <div class="queue-row">
        <div class="token-cell"><span class="position">${index + 1}</span>${tokenLabel(person.token)}</div>
        <div class="customer-cell">${escapeHTML(person.name)}</div>
        <div class="time-cell">${escapeHTML(person.time)}</div>
        <div><span class="waiting-badge">WAITING</span></div>
      </div>`).join("");
    $("queueSummary").textContent = `${queue.length} customer${queue.length === 1 ? "" : "s"} waiting in line`;
  }

  const active = lastServed;
  $("nowServing").textContent = active ? tokenLabel(active.token) : "—";
  $("servingSub").textContent = active ? active.name : "Ready for the next customer";

  if (active) {
    $("currentTicket").innerHTML = `<div class="ticket-number">${tokenLabel(active.token)}</div><div class="ticket-name">${escapeHTML(active.name)}</div><div class="ticket-caption">Most recently served</div>`;
  } else {
    $("currentTicket").innerHTML = `<div class="ticket-placeholder">—</div><div class="ticket-caption">No active customer</div>`;
  }

  $("serveBtn").disabled = queue.length === 0;
  $("serveBtn").style.opacity = queue.length === 0 ? ".55" : "1";
  $("serveBtn").style.cursor = queue.length === 0 ? "not-allowed" : "pointer";
  renderHistory();
  saveState();
}

function renderHistory() {
  if (!history.length) {
    $("historyList").innerHTML = `<div class="history-empty">Served customers will appear here.</div>`;
    return;
  }
  $("historyList").innerHTML = history.slice(0, 5).map(person => `
    <div class="history-item">
      <div class="history-check">✓</div>
      <div class="history-details"><strong>${escapeHTML(person.name)}</strong><span>${escapeHTML(person.servedAt)}</span></div>
      <div class="history-token">${tokenLabel(person.token)}</div>
    </div>`).join("");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) {
    showToast("Please enter a customer name.");
    nameInput.focus();
    return;
  }
  queue.push({
    token: nextToken++,
    name,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  });
  nameInput.value = "";
  nameInput.focus();
  renderQueue();
  showToast(`${name} added to the queue.`);
});

$("serveBtn").addEventListener("click", () => {
  if (!queue.length) {
    showToast("The queue is empty.");
    return;
  }
  const person = queue.shift();
  person.servedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  history.unshift(person);
  lastServed = person;
  renderQueue();
  $("serveHint").textContent = `${person.name} has been served successfully.`;
  showToast(`${person.name} (${tokenLabel(person.token)}) served.`);
});

$("peekBtn").addEventListener("click", () => {
  if (!queue.length) {
    $("serveHint").textContent = "There is nobody waiting right now.";
    showToast("The queue is empty.");
    return;
  }
  const person = queue[0];
  $("serveHint").textContent = `Next: ${person.name} · ${tokenLabel(person.token)}`;
  showToast(`Next customer is ${person.name}.`);
});

$("refreshBtn").addEventListener("click", () => {
  renderQueue();
  showToast("Queue display refreshed.");
});

$("clearHistoryBtn").addEventListener("click", () => {
  if (!history.length) {
    showToast("There is no history to clear.");
    return;
  }
  if (confirm("Clear all served-customer history? The waiting queue will not be affected.")) {
    history = [];
    lastServed = null;
    renderQueue();
    showToast("Service history cleared.");
  }
});

loadState();
renderQueue();
