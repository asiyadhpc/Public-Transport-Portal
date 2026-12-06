
/* ==========================================
   PUBLIC TRANSPORT INFORMATION PORTAL
   JavaScript file: script.js
   ========================================== */


/* ---------- 1. LOGIN SESSION CHECK ---------- */

// Check whether the user has logged in.

function checkLogin() {
  try {
    const session =
      sessionStorage.getItem("tp_session") ||
      localStorage.getItem("tp_session");

    if (!session) {
      window.location.replace("login.html");
      return null;
    }

    const user = JSON.parse(session);

    if (!user || !user.email) {
      throw new Error("Invalid login session");
    }

    return user;

  } catch (error) {
    sessionStorage.removeItem("tp_session");
    localStorage.removeItem("tp_session");

    window.location.replace("login.html");
    return null;
  }
}

const currentUser = checkLogin();


/* ---------- 2. HELPER FUNCTIONS ---------- */

const $ = id => document.getElementById(id);

const fmt = time => {
  const [hours, minutes] = time.split(":").map(Number);

  return (
    ((hours % 12) || 12) +
    ":" +
    String(minutes).padStart(2, "0") +
    (hours < 12 ? " AM" : " PM")
  );
};

const esc = value =>
  String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));


/* ---------- 3. BACKEND BUS AND ALERT DATA ---------- */

// The passenger dashboard gets bus schedules and alerts from the backend.
const API_BASE = "https://ptportal-api-cin-2026-1205.azurewebsites.net/api";

let buses = [];
let alertsData = [];

// Convert backend status values into the CSS/status values used by this page.
const statusText = {
  on: "On time",
  delay: "Delayed",
  cancel: "Cancelled"
};

function normalizeBus(bus) {
  const rawStatus = String(bus.status || "On Time").trim().toLowerCase();

  let status = "on";
  if (rawStatus === "delayed" || rawStatus === "delay") {
    status = "delay";
  } else if (rawStatus === "cancelled" || rawStatus === "canceled" || rawStatus === "cancel") {
    status = "cancel";
  }

  return {
    ...bus,
    route: String(bus.route || ""),
    from: String(bus.from || ""),
    to: String(bus.to || ""),
    time: String(bus.time || "00:00"),
    status
  };
}

function normalizeAlert(alert) {
  const rawType = String(alert.type || "General").trim().toLowerCase();

  let type = "info";
  if (rawType.includes("delay")) {
    type = "delay";
  } else if (rawType.includes("cancel")) {
    type = "cancel";
  }

  return {
    ...alert,
    type,
    title: String(alert.title || "Service update"),
    msg: String(alert.message || alert.msg || "")
  };
}


/* ---------- 5. LIVE CLOCK AND USER GREETING ---------- */

function tick() {
  const now = new Date();

  $("time").textContent =
    now.toLocaleTimeString("en-IN");

  $("date").textContent =
    now.toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });

  const hour = now.getHours();

  const greeting =
    hour < 12
      ? "🌅 Good morning"
      : hour < 17
        ? "☀️ Good afternoon"
        : hour < 21
          ? "🌇 Good evening"
          : "🌙 Good night";

  const name = currentUser
    ? currentUser.name
    : "Passenger";

  $("greet").textContent =
    greeting + ", " + name +
    "! Where are you travelling today?";
}


/* ---------- 6. BUS LOCATION DROPDOWNS ---------- */

let places = [];


function fillSelect(select, label) {
  select.innerHTML =
    `<option value="">${label}</option>` +
    places.map(place =>
      `<option value="${esc(place)}">${esc(place)}</option>`
    ).join("");
}


/* ---------- 6A. LOAD DATA FROM BACKEND ---------- */

async function loadPortalData() {
  const [busResponse, alertResponse] = await Promise.all([
    fetch(`${API_BASE}/buses`),
    fetch(`${API_BASE}/alerts`)
  ]);

  if (!busResponse.ok) {
    throw new Error(`Bus API returned HTTP ${busResponse.status}`);
  }

  if (!alertResponse.ok) {
    throw new Error(`Alerts API returned HTTP ${alertResponse.status}`);
  }

  const busData = await busResponse.json();
  const alertData = await alertResponse.json();

  if (!Array.isArray(busData) || !Array.isArray(alertData)) {
    throw new Error("The backend returned an unexpected data format.");
  }

  buses = busData.map(normalizeBus);
  alertsData = alertData.map(normalizeAlert);

  // Build dropdown options using locations received from the backend.
  places = [
    ...new Set(
      buses.flatMap(bus => [bus.from, bus.to]).filter(Boolean)
    )
  ].sort();

  fillSelect($("from"), "From (any)");
  fillSelect($("to"), "To (any)");

  displayAlerts();
  updateCounters();
  searchBuses();

  console.log("Bus schedules loaded from backend:", buses);
  console.log("Service alerts loaded from backend:", alertsData);
}


/* ---------- 7. BUS SEARCH ---------- */

function searchBuses() {
  const from = $("from").value;
  const to = $("to").value;
  const after = $("after").value;

  const list = buses
    .filter(bus =>
      (!from || bus.from === from) &&
      (!to || bus.to === to) &&
      (!after || bus.time >= after)
    )
    .sort((a, b) =>
      a.time.localeCompare(b.time)
    );

  if (list.length) {
    $("rows").innerHTML = list.map(bus => `
      <tr>
        <td><b>${esc(bus.route)}</b></td>
        <td>${esc(bus.from)}</td>
        <td>${esc(bus.to)}</td>
        <td>${fmt(bus.time)}</td>
        <td>
          <span class="badge ${bus.status}">
            ${statusText[bus.status]}
          </span>
        </td>
      </tr>
    `).join("");

  } else {
    $("rows").innerHTML = `
      <tr>
        <td colspan="5">
          No buses found. Try different options.
        </td>
      </tr>
    `;
  }

  updateNextBus(list);
}


/* ---------- 8. NEXT BUS ---------- */

function updateNextBus(list) {
  const now = new Date();

  const currentMinutes =
    now.getHours() * 60 + now.getMinutes();

  const upcoming = list
    .filter(bus => bus.status !== "cancel")
    .map(bus => {
      const [hours, minutes] =
        bus.time.split(":").map(Number);

      return {
        bus,
        difference:
          hours * 60 + minutes - currentMinutes
      };
    })
    .filter(item => item.difference >= 0)
    .sort((a, b) =>
      a.difference - b.difference
    )[0];

  $("nextBus").textContent = upcoming
    ? `⏱️ Next bus: Route ${upcoming.bus.route} to ${upcoming.bus.to} at ${fmt(upcoming.bus.time)} (in ${upcoming.difference} min)`
    : "No more buses today for this selection.";
}


/* ---------- 9. QUICK ROUTE BUTTONS ---------- */

function createQuickRoutes() {
  const quickRoutes = [
    "Kozhikode → Feroke",
    "Kozhikode → Kunnamangalam",
    "Kozhikode → Thamarassery"
  ];

  $("chips").innerHTML = "";

  quickRoutes.forEach(route => {
    const [from, to] = route.split(" → ");

    const button = document.createElement("button");

    button.type = "button";
    button.className = "chip";
    button.textContent = "🚏 " + route;

    button.addEventListener("click", () => {
      $("from").value = from;
      $("to").value = to;

      searchBuses();
    });

    $("chips").appendChild(button);
  });
}


/* ---------- 10. SERVICE ALERTS ---------- */

function displayAlerts() {
  $("alerts").innerHTML =
    alertsData.map(alert => `
      <div class="alert ${alert.type}">
        <span>
          ${
            alert.type === "delay"
              ? "⏳"
              : alert.type === "cancel"
                ? "🚫"
                : "ℹ️"
          }
        </span>

        <div>
          <b>${esc(alert.title)}</b>
          ${esc(alert.msg)}
        </div>
      </div>
    `).join("");
}


/* ---------- 11. COMPLAINT DATA ---------- */

// Complaints are sent to the backend so the admin dashboard can receive them.
// This array only keeps track of complaints submitted during this page session.
let complaints = [];

/* ---------- 12. DASHBOARD COUNTERS ---------- */

function updateCounters() {
  $("sSched").textContent = buses.length;

  const uniqueRoutes =
    new Set(buses.map(bus => bus.route));

  $("sRoutes").textContent =
    uniqueRoutes.size;

  $("sAlerts").textContent =
    alertsData.length;

  $("sComp").textContent =
    complaints.length;
}


/* ---------- 13. SUBMIT COMPLAINT ---------- */

async function submitComplaint(event) {
  event.preventDefault();

  const name = $("cName").value.trim();
  const route = $("cRoute").value.trim();
  const description = $("cText").value.trim();
  const result = $("cResult");

  if (!name || !route || !description) {
    result.hidden = false;
    result.textContent = "Please complete all complaint fields.";
    return;
  }

  const submitButton = $("complaintForm").querySelector('button[type="submit"]');
  if (submitButton) submitButton.disabled = true;

  result.hidden = false;
  result.textContent = "Submitting your complaint...";

  try {
    // The backend expects passengerName, email, category and description.
    const response = await fetch(`${API_BASE}/complaints`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        passengerName: name,
        email: currentUser.email,
        category: `Bus route: ${route}`,
        description
      })
    });

    const responseData = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(responseData.message || `Complaint API returned HTTP ${response.status}`);
    }

    const savedComplaint = responseData.complaint || responseData;

    if (!savedComplaint.id) {
      throw new Error("The backend did not return a complaint ID.");
    }

    complaints.push(savedComplaint);

    result.textContent =
      `Complaint submitted successfully. Your complaint ID is ${savedComplaint.id}. Save this ID to track its status.`;

    $("complaintForm").reset();
    $("cName").value = currentUser.name || name;
    updateCounters();

  } catch (error) {
    console.error("Complaint submission failed:", error);
    result.textContent =
      `Could not submit your complaint: ${error.message}. Please check that the backend is running and try again.`;
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}


/* ---------- 14. TRACK COMPLAINT ---------- */

async function trackComplaint() {
  const id = $("trackId").value.trim();
  const result = $("trackResult");

  result.hidden = false;

  if (!id) {
    result.textContent = "Please enter your complaint ID.";
    return;
  }

  result.textContent = "Checking complaint status...";

  try {
    const response = await fetch(`${API_BASE}/complaints/${encodeURIComponent(id)}`);
    const responseData = await response.json().catch(() => ({}));
    const complaint = responseData.complaint || responseData;

    if (response.status === 404 || !response.ok) {
      throw new Error(responseData.message || "Complaint not found.");
    }

    // Only show the complaint to the passenger account that submitted it.
    if (String(complaint.email || "").toLowerCase() !== String(currentUser.email || "").toLowerCase()) {
      result.textContent = "No complaint found with that ID for your account.";
      return;
    }

    result.innerHTML = `
      <b>Complaint ID: ${esc(complaint.id)}</b>
      <p><b>Category:</b> ${esc(complaint.category || "General")}</p>
      <p><b>Description:</b> ${esc(complaint.description || "")}</p>
      <p><b>Status:</b> <span class="badge">${esc(complaint.status || "Pending")}</span></p>
      <small>${esc(complaint.date || "")}</small>
    `;

  } catch (error) {
    console.error("Complaint tracking failed:", error);
    result.textContent = `${error.message} Please check the complaint ID and try again.`;
  }
}


/* ---------- 15. DARK MODE ---------- */

function toggleTheme() {
  document.body.classList.toggle("dark");

  const darkMode =
    document.body.classList.contains("dark");

  $("themeBtn").textContent =
    darkMode
      ? "☀️ Light mode"
      : "🌙 Dark mode";
}


/* ---------- 16. LOGOUT ---------- */

function logout() {
  const confirmed = window.confirm(
    "Are you sure you want to logout?"
  );

  if (!confirmed) {
    return;
  }

  sessionStorage.removeItem("tp_session");
  localStorage.removeItem("tp_session");

  window.location.replace("login.html");
}


/* ---------- 17. INITIALIZE DASHBOARD ---------- */

async function initializeDashboard() {
  // Stop if the user is not logged in.
  if (!currentUser) {
    return;
  }

  // Fill logged-in user's name.
  $("cName").value = currentUser.name || "";
  tick();

  // Load bus schedules and service alerts from the local backend.
  try {
    await loadPortalData();
  } catch (error) {
    console.error("Backend loading error:", error);

    $("rows").innerHTML = `
      <tr>
        <td colspan="5">
          Unable to load bus schedules. Please check that the backend is running.
        </td>
      </tr>
    `;

    $("alerts").textContent =
      "Unable to load service alerts. Please try again later.";
  }

  createQuickRoutes();
  updateCounters();

  // Bus search events.
  $("searchBtn").addEventListener("click", searchBuses);
  $("from").addEventListener("change", searchBuses);
  $("to").addEventListener("change", searchBuses);
  $("after").addEventListener("change", searchBuses);

  // Complaint events (complaints are submitted to the shared backend).
  $("complaintForm").addEventListener("submit", submitComplaint);
  $("trackBtn").addEventListener("click", trackComplaint);
  $("trackId").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      trackComplaint();
    }
  });

  // Dark mode and logout.
  $("themeBtn").addEventListener("click", toggleTheme);
  $("logoutBtn").addEventListener("click", logout);

  // Refresh the clock and next-bus estimate every minute.
  setInterval(() => {
    tick();
    searchBuses();
  }, 60000);
}

// Start dashboard.
initializeDashboard();
