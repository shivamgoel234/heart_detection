const THEME = {
  vitals: {
    heart: { name: "Heart Rate", short: "Heart", unit: "BPM", primary: "#FF3B5C", secondary: "#FF6B6B", glow: "rgba(255,59,92,.3)", duration: 30 },
    oxygen: { name: "Blood Oxygen", short: "SpO2", unit: "%", primary: "#00B4D8", secondary: "#90E0EF", glow: "rgba(0,180,216,.3)", duration: 45 },
    stress: { name: "Stress Level", short: "Stress", unit: "/100", primary: "#7B5EA7", secondary: "#D8B4FE", glow: "rgba(123,94,167,.3)", duration: 60 },
    breath: { name: "Breathing Rate", short: "Breath", unit: "/min", primary: "#00C897", secondary: "#A7F3D0", glow: "rgba(0,200,151,.3)", duration: 30 },
    bp: { name: "Blood Pressure", short: "BP", unit: "mmHg", primary: "#FF8500", secondary: "#FCD34D", glow: "rgba(255,133,0,.3)", duration: 60 },
    full: { name: "Full Scan", short: "Full", unit: "", primary: "#4D9FFF", secondary: "#00C897", glow: "rgba(77,159,255,.3)", duration: 45 }
  },
  status: {
    normal: { label: "Normal", color: "#00E096" },
    good: { label: "Good", color: "#00E096" },
    excellent: { label: "Excellent", color: "#00E096" },
    low: { label: "Low", color: "#00E096" },
    caution: { label: "Caution", color: "#FFB347" },
    elevated: { label: "Elevated", color: "#FF4757" },
    info: { label: "Info", color: "#4D9FFF" },
    none: { label: "No reading yet", color: "#8B9BB4" }
  }
};

const DEMO_READINGS = [
  ["heart", 72, "normal", -1, [68, 73, 75, 70, 72, 71, 72]],
  ["oxygen", 98, "excellent", -4, [97, 98, 98, 97, 99, 98, 98]],
  ["stress", 35, "low", -7, [42, 38, 51, 46, 33, 39, 35]],
  ["breath", 16, "normal", -9, [15, 16, 16, 14, 17, 15, 16]],
  ["bp", "120/80", "normal", -12, ["118/78", "122/80", "121/79", "119/78", "120/80", "117/77", "120/80"]],
  ["heart", 108, "caution", -26, [72, 77, 84, 91, 103, 108]],
  ["stress", 65, "caution", -30, [42, 48, 58, 65]],
  ["oxygen", 97, "normal", -34, [96, 97, 98, 97]]
];

const apiState = {
  accessToken: localStorage.getItem("vitalscan.accessToken"),
  refreshToken: localStorage.getItem("vitalscan.refreshToken")
};

const state = {
  tab: "home",
  sheet: false,
  selectedVital: "heart",
  scanStage: "select",
  scanProgress: 0,
  scanStartedAt: null,
  readings: loadReadings(),
  range: "7D",
  alert: null,
  banner: null,
  profileEditing: false,
  scanStatus: "idle",
  scanMessage: "",
  scanQuality: 0,
  scanConfidence: "Low",
  scanLiveBpm: null,
  scanSamples: 0,
  scanWaveform: [],
  scanBackendStatus: "Not connected",
  scanError: "",
  scanCanComplete: false
};

let scanTimer = null;
let scanRuntime = null;
const app = document.getElementById("app");

function loadReadings() {
  const stored = localStorage.getItem("vitalscan.readings");
  if (stored) return JSON.parse(stored);
  const now = Date.now();
  const rows = DEMO_READINGS.map(([vital, value, status, hours, series], index) => ({
    id: `${vital}-${index}-${now}`,
    vital,
    value,
    status,
    quality: index < 5 ? "Excellent" : "Good",
    confidence: index < 5 ? "High" : "Medium",
    duration: THEME.vitals[vital].duration,
    timestamp: now + hours * 60 * 60 * 1000,
    series
  }));
  localStorage.setItem("vitalscan.readings", JSON.stringify(rows));
  return rows;
}

function persistReadings() {
  localStorage.setItem("vitalscan.readings", JSON.stringify(state.readings));
}

async function apiRequest(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (apiState.accessToken) headers.Authorization = `Bearer ${apiState.accessToken}`;
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    throw new Error(payload.error?.message || `API request failed: ${response.status}`);
  }
  return payload.data;
}

async function ensureSession() {
  if (apiState.accessToken) return;
  const credentials = { email: "alex@example.com", password: "vitalscan-demo" };
  let session;
  try {
    session = await apiRequest("/auth/login", { method: "POST", body: credentials });
  } catch {
    session = await apiRequest("/auth/register", {
      method: "POST",
      body: { ...credentials, firstName: "Alex", lastName: "Johnson", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }
    });
  }
  apiState.accessToken = session.accessToken;
  apiState.refreshToken = session.refreshToken;
  localStorage.setItem("vitalscan.accessToken", apiState.accessToken);
  localStorage.setItem("vitalscan.refreshToken", apiState.refreshToken);
}

async function hydrateFromApi() {
  try {
    await ensureSession();
    const readings = await apiRequest("/vitals/latest");
    if (Array.isArray(readings) && readings.length) {
      state.readings = readings;
      persistReadings();
      render();
    }
  } catch (error) {
    console.warn("VitalScan API hydration skipped:", error.message);
  }
}

function wsUrl() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${location.host}/ws?token=${encodeURIComponent(apiState.accessToken || "")}`;
}

function resetScanState() {
  state.scanProgress = 0;
  state.scanStartedAt = null;
  state.scanStatus = "idle";
  state.scanMessage = "";
  state.scanQuality = 0;
  state.scanConfidence = "Low";
  state.scanLiveBpm = null;
  state.scanSamples = 0;
  state.scanWaveform = [];
  state.scanBackendStatus = "Not connected";
  state.scanError = "";
  state.scanCanComplete = false;
}

function stopRealScan() {
  clearInterval(scanTimer);
  scanTimer = null;
  if (!scanRuntime) return;
  scanRuntime.active = false;
  if (scanRuntime.animationFrame) cancelAnimationFrame(scanRuntime.animationFrame);
  if (scanRuntime.progressTimer) clearInterval(scanRuntime.progressTimer);
  if (scanRuntime.video?.srcObject) scanRuntime.video.srcObject = null;
  if (scanRuntime.stream) scanRuntime.stream.getTracks().forEach(track => track.stop());
  if (scanRuntime.ws && scanRuntime.ws.readyState <= WebSocket.OPEN) scanRuntime.ws.close();
  scanRuntime = null;
}

function renderAfterScanFrame() {
  if (state.scanStage === "active") render();
}

function syncScanPreview() {
  if (!scanRuntime?.stream || state.scanStage !== "active") return;
  const video = document.getElementById("scanVideo");
  const canvas = document.getElementById("scanCanvas");
  if (video && video !== scanRuntime.video) {
    video.srcObject = scanRuntime.stream;
    video.play().catch(() => {});
    scanRuntime.video = video;
  }
  if (canvas && canvas !== scanRuntime.canvas) {
    scanRuntime.canvas = canvas;
    scanRuntime.ctx = canvas.getContext("2d", { willReadFrequently: true });
  }
}

function icon(name) {
  const map = {
    heart: `<path d="M12 20s-7-4.7-8.7-9.1C1.8 7.1 4.1 4 7.5 4c2 0 3.5 1.1 4.5 2.6C13 5.1 14.5 4 16.5 4c3.4 0 5.7 3.1 4.2 6.9C19 15.3 12 20 12 20Z"/><path d="M3 12h4l2-4 4 8 2-5h6"/>`,
    oxygen: `<path d="M8 13c-2.5-.2-4-1.8-4-4.2C4 5.7 6.2 4 8.5 4c2.7 0 4.1 2.2 3.5 5.1L11 14.5"/><path d="M16 13c2.5-.2 4-1.8 4-4.2C20 5.7 17.8 4 15.5 4c-2.7 0-4.1 2.2-3.5 5.1l1 5.4"/><path d="M8 19c1.6-1.7 6.4-1.7 8 0"/><circle cx="18" cy="18" r="2"/>`,
    stress: `<path d="M9 4c-2 0-3.5 1.4-3.5 3.2C3.8 7.8 3 9.1 3 10.6c0 1.7 1.2 3.1 2.8 3.5V17c0 1.7 1.3 3 3 3h6.4c1.7 0 3-1.3 3-3v-2.9c1.6-.4 2.8-1.8 2.8-3.5 0-1.5-.8-2.8-2.5-3.4C18.5 5.4 17 4 15 4c-1.2 0-2.3.5-3 1.4C11.3 4.5 10.2 4 9 4Z"/><path d="M7 13h3l1.4-2.6 2.3 5.2L15 13h2"/>`,
    breath: `<path d="M10 5v14"/><path d="M14 5v14"/><path d="M10 11c-3.8.4-6 2.6-6 5.5A3.5 3.5 0 0 0 7.5 20c2 0 2.5-1.6 2.5-3v-6Z"/><path d="M14 11c3.8.4 6 2.6 6 5.5a3.5 3.5 0 0 1-3.5 3.5c-2 0-2.5-1.6-2.5-3v-6Z"/><path d="M7 7c1-1.2 2.2-1.8 3-2"/><path d="M17 7c-1-1.2-2.2-1.8-3-2"/>`,
    bp: `<path d="M12 3s6 6.1 6 11a6 6 0 0 1-12 0c0-4.9 6-11 6-11Z"/><path d="M8 14h8"/><path d="M10 17h4"/>`,
    home: `<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/>`,
    analytics: `<path d="M4 19V5"/><path d="M4 19h16"/><path d="m7 15 3-4 4 2 4-7"/>`,
    scan: `<circle cx="12" cy="12" r="7"/><path d="M12 8v8"/><path d="M8 12h8"/>`,
    history: `<path d="M4 5h16"/><path d="M6 5v15h12V5"/><path d="M8 9h8"/><path d="M8 13h8"/><path d="M8 17h5"/>`,
    profile: `<circle cx="12" cy="8" r="4"/><path d="M4 21c1.7-4.2 14.3-4.2 16 0"/>`,
    bell: `<path d="M18 16v-5a6 6 0 0 0-12 0v5l-2 2h16l-2-2Z"/><path d="M10 20a2 2 0 0 0 4 0"/>`,
    chevron: `<path d="m9 18 6-6-6-6"/>`,
    close: `<path d="M6 6l12 12"/><path d="M18 6 6 18"/>`,
    pdf: `<path d="M7 3h7l4 4v14H7V3Z"/><path d="M14 3v5h4"/><path d="M9 13h6"/><path d="M9 17h6"/>`,
    check: `<path d="m5 13 4 4L19 7"/>`,
    warn: `<path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5"/><path d="M12 17h.01"/>`,
    info: `<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7h.01"/>`
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${map[name] || map.info}</svg>`;
}

function vitalStyle(id) {
  return `style="--vital:${THEME.vitals[id].primary}; --status:${statusMeta(latest(id)?.status || "none").color}"`;
}

function statusMeta(status) {
  return THEME.status[status] || THEME.status.info;
}

function latest(vital) {
  return state.readings.filter(r => r.vital === vital).sort((a, b) => b.timestamp - a.timestamp)[0];
}

function formatValue(r) {
  if (!r) return `<span class="num">---</span>`;
  if (r.vital === "bp") return `<span class="num">${r.value}</span> <span class="unit">mmHg</span>`;
  const unit = THEME.vitals[r.vital].unit;
  return `<span class="num">${r.value}</span> <span class="unit">${unit}</span>`;
}

function timeAgo(ts) {
  const diff = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (diff < 60) return `${diff} min ago`;
  const hours = Math.round(diff / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.round(hours / 24)} days ago`;
}

function statusBadge(status) {
  const meta = statusMeta(status);
  return `<span class="badge" style="--status:${meta.color}"><span class="status-dot"></span>${meta.label}</span>`;
}

function svgPath(points, w = 260, h = 88, pad = 10) {
  const nums = points.map(v => typeof v === "string" ? Number(v.split("/")[0]) : Number(v));
  const min = Math.min(...nums) - 2;
  const max = Math.max(...nums) + 2;
  return nums.map((v, i) => {
    const x = pad + (i * (w - pad * 2)) / Math.max(1, nums.length - 1);
    const y = h - pad - ((v - min) / Math.max(1, max - min)) * (h - pad * 2);
    return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");
}

function sparkline(series = [70, 72, 68, 75, 71, 73]) {
  return `<svg class="sparkline" viewBox="0 0 220 34" preserveAspectRatio="none"><path d="${svgPath(series, 220, 34, 4)}"/></svg>`;
}

function gauge(value, max = 100, size = 140, color = "#00E096", label = "", unit = "") {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, value / max));
  const dash = circumference * .75;
  const offset = dash * (1 - pct);
  return `
    <svg class="gauge" style="--size:${size}px;--dash:${dash};--offset:${offset};--gauge:${color}" viewBox="0 0 140 140" role="img" aria-label="${label} ${value} ${unit}">
      <path class="track" d="M28 104a58 58 0 1 1 84 0" fill="none" stroke-width="10" stroke-linecap="round" pathLength="${dash}"/>
      <path class="fill" d="M28 104a58 58 0 1 1 84 0" fill="none" stroke-width="10" stroke-linecap="round" pathLength="${dash}"/>
      <text x="70" y="70" text-anchor="middle" font-size="24">${value}</text>
      <text x="70" y="91" text-anchor="middle" font-size="10" fill="#8B9BB4">${unit}</text>
    </svg>`;
}

function chart(series, vital = "heart", height = 190) {
  const w = 340;
  const h = height - 26;
  const path = svgPath(series, w, h, 18);
  const lastY = path.split(" ").slice(-1)[0] || "80";
  const area = `${path} L${w - 18} ${h - 4} L18 ${h - 4} Z`;
  const points = series.map((v, i) => {
    const nums = series.map(n => typeof n === "string" ? Number(n.split("/")[0]) : Number(n));
    const min = Math.min(...nums) - 2;
    const max = Math.max(...nums) + 2;
    const val = typeof v === "string" ? Number(v.split("/")[0]) : Number(v);
    const x = 18 + (i * (w - 36)) / Math.max(1, series.length - 1);
    const y = h - 18 - ((val - min) / Math.max(1, max - min)) * (h - 36);
    return `<circle class="point" style="animation-delay:${.78 + i * .03}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"><title>${val}</title></circle>`;
  }).join("");
  return `
    <div class="chart" style="--vital:${THEME.vitals[vital].primary};height:${height}px">
      <svg viewBox="0 0 ${w} ${height}" preserveAspectRatio="none">
        <path class="grid" d="M18 36H322M18 80H322M18 124H322"/>
        <path class="area" d="${area}"/>
        <path class="line" d="${path}"/>
        ${points}
        <text x="18" y="${height - 4}">Mon</text><text x="150" y="${height - 4}">Thu</text><text x="302" y="${height - 4}">Sun</text>
      </svg>
    </div>`;
}

function render() {
  app.innerHTML = `
    <main class="phone-shell">
      ${renderCurrentScreen()}
      ${renderNav()}
    </main>
    ${state.sheet ? renderScanSheet() : ""}
    ${state.banner ? renderBanner() : ""}
    ${state.alert ? renderAlert() : ""}
  `;
  syncScanPreview();
}

function renderCurrentScreen() {
  if (state.tab === "home") return renderHome();
  if (state.tab === "analytics") return renderAnalytics();
  if (state.tab === "scan") return renderScan();
  if (state.tab === "history") return renderHistory();
  if (state.tab === "profile") return renderProfile();
  if (state.tab === "pdf") return renderPdf();
  return renderHome();
}

function renderNav() {
  const tabs = [
    ["home", "Home", "home"],
    ["analytics", "Analytics", "analytics"],
    ["scan", "Scan", "scan"],
    ["history", "History", "history"],
    ["profile", "Profile", "profile"]
  ];
  return `<nav class="bottom-nav" aria-label="Primary navigation">
    ${tabs.map(([id, label, ico]) => {
      const scan = id === "scan";
      return `<button class="nav-item ${scan ? "nav-scan" : ""} ${state.tab === id ? "is-active" : ""}" data-tab="${id}" aria-label="${label}">
        ${scan ? `<span class="scan-orb">${icon(ico)}</span>` : icon(ico)}
        <span>${label}</span>
      </button>`;
    }).join("")}
  </nav>`;
}

function renderHome() {
  const v = ["heart", "oxygen", "stress", "breath", "bp"];
  const wellness = computeWellness();
  return `
    <section class="screen-grid">
      <div class="screen-title">
        <div><h1>Good morning, Alex</h1><p>${new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p></div>
        <div class="row"><button class="icon-btn" aria-label="Notifications">${icon("bell")}</button><div class="avatar" aria-label="Profile initials">AJ</div></div>
      </div>
      <section class="glass pad wellness">
        ${gauge(wellness, 100, 132, wellness >= 80 ? "#00E096" : wellness >= 60 ? "#FFB347" : "#FF4757", "Wellness score", "/100")}
        <div class="stack">
          <div class="row between"><span class="section-title" style="margin:0">Wellness Score</span>${statusBadge(wellness >= 80 ? "good" : "caution")}</div>
          <p class="muted" style="margin:0">Your latest readings look steady. Review trends and keep measuring at similar times for better context.</p>
          <div class="mini-vitals">
            ${v.slice(0,4).map(id => {
              const r = latest(id);
              return `<div class="mini-vital" style="--vital:${THEME.vitals[id].primary}"><div class="row between"><span>${THEME.vitals[id].short}</span><strong>${r ? formatValue(r) : "---"}</strong></div></div>`;
            }).join("")}
          </div>
          <button class="cta" data-open-sheet="true">Scan All Now</button>
        </div>
      </section>
      <section>
        <div class="section-title">Quick Scan</div>
        <div class="scroll-row">
          ${v.map(id => `<button class="glass quick-pill row" ${vitalStyle(id)} data-select-scan="${id}">
            <span class="icon pulse-ring">${icon(id)}</span><strong>${THEME.vitals[id].short}</strong>
          </button>`).join("")}
        </div>
      </section>
      <section>
        <div class="section-title">Today's Readings</div>
        <div class="two-col">
          ${v.map(id => renderVitalCard(id)).join("")}
        </div>
      </section>
      <section>
        <div class="row between"><div class="section-title" style="margin:0">Today's Insights</div><button class="ghost" data-tab="analytics">See All</button></div>
        <div class="scroll-row">
          ${renderInsights()}
        </div>
      </section>
      <section class="glass pad trend-card">
        <div class="row between"><div class="section-title" style="margin:0">7-Day Overview</div><div class="row">${v.slice(0,5).map(id => `<button class="icon-btn" data-trend="${id}" style="--vital:${THEME.vitals[id].primary}">${icon(id)}</button>`).join("")}</div></div>
        ${chart(latest("heart").series, "heart", 160)}
      </section>
    </section>`;
}

function renderVitalCard(id) {
  const r = latest(id);
  const wide = id === "bp" ? " vital-card--wide" : "";
  return `<article class="glass vital-tint vital-card${wide}" ${vitalStyle(id)}>
    <div class="card-top"><span class="icon">${icon(id)}</span><span>${r ? timeAgo(r.timestamp) : "No scan yet"}</span></div>
    <div><h3>${THEME.vitals[id].name}</h3><div class="display-num" style="color:var(--vital)">${formatValue(r)}</div></div>
    <div class="row between">${statusBadge(r?.status || "none")}<button class="ghost" data-select-scan="${id}">Scan Now</button></div>
    ${sparkline(r?.series || [1,1,1,1,1,1])}
  </article>`;
}

function renderInsights() {
  const insights = [
    ["normal", "Your resting heart rate has been stable all day.", "heart"],
    ["caution", "Stress was slightly elevated this afternoon.", "stress"],
    ["normal", "SpO2 readings have been excellent this week.", "oxygen"],
    ["caution", "You have not measured estimated blood pressure in 3 days.", "bp"]
  ];
  return insights.map(([status, text, vital]) => `<button class="glass insight-card row between" data-tab="analytics" style="--status:${statusMeta(status).color};--vital:${THEME.vitals[vital].primary}">
    <span class="status-dot" style="color:var(--status)"></span><span>${text}</span><span>${icon("chevron")}</span>
  </button>`).join("");
}

function computeWellness() {
  const latestFive = ["heart", "oxygen", "stress", "breath", "bp"].map(latest).filter(Boolean);
  const penalties = latestFive.reduce((sum, r) => sum + (r.status === "normal" || r.status === "excellent" || r.status === "low" ? 0 : r.status === "caution" ? 8 : 16), 0);
  return Math.max(0, Math.min(100, 88 - penalties));
}

function renderAnalytics() {
  const vitals = ["heart", "oxygen", "stress", "breath", "bp"];
  return `<section class="screen-grid">
    <div class="screen-title"><h1>Analytics</h1><button class="cta" data-tab="pdf">${icon("pdf")} PDF</button></div>
    <div class="segmented" role="tablist">${["Today","7D","30D","3M","Custom"].map(x => `<button class="${state.range === x ? "is-active" : ""}" data-range="${x}">${x}</button>`).join("")}</div>
    <div class="scroll-row">
      ${vitals.map(id => {
        const r = latest(id);
        return `<article class="glass pad" style="--vital:${THEME.vitals[id].primary};min-width:150px"><span class="muted">Avg ${THEME.vitals[id].short}</span><h3 class="num" style="color:var(--vital);margin:.3rem 0 0">${r ? plainValue(r) : "---"}</h3></article>`;
      }).join("")}
    </div>
    <div class="dashboard-grid">
      ${vitals.map(id => renderAnalysisCard(id)).join("")}
    </div>
    <section class="glass pad">
      <div class="row between"><div><div class="section-title">AI-Generated Insights</div><h3 style="margin:0">Stress and Heart Rate</h3></div><span class="badge" style="--status:#00E096"><span class="status-dot"></span>Strong correlation</span></div>
      <p class="muted">When your stress index rises, your resting heart rate tends to follow. This can reflect schedule, sleep, hydration, or recent activity patterns.</p>
      ${renderCorrelation()}
      <div class="stack">
        <div class="glass pad">SpO2 has been stable and excellent this week.</div>
        <div class="glass pad">Estimated blood pressure has stayed close to your personal baseline.</div>
      </div>
    </section>
    <section class="glass pad">
      <div class="section-title">Health Events Timeline</div>
      <div class="timeline">${state.readings.slice().sort((a,b)=>b.timestamp-a.timestamp).slice(0,6).map(r => `<div class="timeline-item" style="--vital:${THEME.vitals[r.vital].primary}"><div><strong>${new Date(r.timestamp).toLocaleString([], { weekday:"short", hour:"2-digit", minute:"2-digit" })}</strong><br><span class="muted">${THEME.vitals[r.vital].name}: ${plainValue(r)} - ${statusMeta(r.status).label}</span></div></div>`).join("")}</div>
    </section>
    <button class="cta" data-tab="pdf">${icon("pdf")} Generate Full PDF Report</button>
  </section>`;
}

function plainValue(r) {
  if (!r) return "---";
  if (r.vital === "bp") return `${r.value} mmHg`;
  return `${r.value}${r.vital === "oxygen" ? "%" : " " + THEME.vitals[r.vital].unit}`;
}

function renderAnalysisCard(id) {
  const r = latest(id);
  const s = r?.series || [70,72,71,73,70,72,74];
  const values = s.map(v => typeof v === "string" ? Number(v.split("/")[0]) : Number(v));
  const avg = Math.round(values.reduce((a,b)=>a+b,0) / values.length);
  return `<article class="glass analysis-card" style="--vital:${THEME.vitals[id].primary}">
    <div class="row between"><div class="row"><span class="icon">${icon(id)}</span><h3>${THEME.vitals[id].name} Analysis</h3></div>${statusBadge(r?.status || "none")}</div>
    <div class="stat-row"><span>Average: <strong class="num">${id === "bp" ? "118/78" : avg}</strong></span><span>Min: <strong class="num">${Math.min(...values)}</strong></span><span>Max: <strong class="num">${Math.max(...values)}</strong></span><span>Normal: 7/7 days</span></div>
    ${id === "stress" ? renderBars(id) : id === "bp" ? renderDualChart() : chart(s, id)}
    <p class="muted">Trend: Stable vs last week. The values remain within your typical range.</p>
  </article>`;
}

function renderBars(id) {
  return `<div class="stack" style="margin-top:16px;--vital:${THEME.vitals[id].primary}">
    ${[["Relaxed",70],["Moderate",45],["Elevated",18]].map(([label,val]) => `<div><div class="row between"><span>${label}</span><span class="num">${val}%</span></div><div class="bar" style="--value:${val}%"><span></span></div></div>`).join("")}
  </div>`;
}

function renderDualChart() {
  return `<div class="chart" style="--vital:#FF8500"><svg viewBox="0 0 340 190" preserveAspectRatio="none">
    <rect x="18" y="70" width="304" height="46" fill="rgba(0,224,150,.08)"/>
    <path class="grid" d="M18 36H322M18 80H322M18 124H322"/>
    <path class="line" d="${svgPath([118,122,121,119,120,117,120],340,164,18)}"/>
    <path class="line" style="--vital:#00B4D8;animation-delay:.15s" d="${svgPath([78,80,79,78,80,77,80],340,164,18)}"/>
    <text x="18" y="184">Systolic amber, diastolic cyan</text>
  </svg></div>`;
}

function renderCorrelation() {
  const dots = [[20,116],[34,104],[48,91],[58,82],[65,71],[74,62],[82,50]];
  return `<div class="chart" style="--vital:#7B5EA7">
    <svg viewBox="0 0 340 190" preserveAspectRatio="none">
      ${[40,90,140,190,240,290].map(x => [45,80,115,150].map(y => `<circle cx="${x}" cy="${y}" r="2" fill="rgba(255,255,255,.08)"/>`).join("")).join("")}
      <path d="M48 140L292 42" fill="none" stroke="rgba(255,255,255,.42)" stroke-width="1.5" stroke-dasharray="6 5"/>
      ${dots.map(([x,y],i)=>`<circle class="point" style="animation-delay:${i*.03}s" cx="${x*3.2}" cy="${y}" r="5"/>`).join("")}
      <text x="230" y="22">r = 0.82</text><text x="18" y="184">Stress index</text><text x="250" y="184">Heart rate</text>
    </svg>
  </div>`;
}

function renderScanSheet() {
  const items = ["heart", "oxygen", "stress", "breath", "bp", "full"];
  return `<div class="sheet-backdrop" data-close-sheet="true">
    <section class="bottom-sheet" role="dialog" aria-modal="true" aria-label="Scan type selection" onclick="event.stopPropagation()">
      <div class="handle"></div>
      <div class="section-title">What would you like to measure?</div>
      ${items.map(id => `<button class="glass vital-tint sheet-card row between" style="--vital:${THEME.vitals[id].primary}" data-select-scan="${id}">
        <span class="row"><span class="icon">${icon(id === "full" ? "scan" : id)}</span><span><strong>${THEME.vitals[id].name}</strong><br><span class="muted">${id === "stress" ? "Breathing guide plus camera" : id === "breath" ? "Camera monitors movement" : id === "bp" ? "Camera plus quick check-in" : id === "full" ? "Complete assessment" : "Place finger on camera"} - ${id === "full" ? "~5 minutes" : THEME.vitals[id].duration + " seconds"}</span></span></span>
        <span>${icon("chevron")}</span>
      </button>`).join("")}
    </section>
  </div>`;
}

function renderScan() {
  if (state.scanStage === "init") return renderScanInit();
  if (state.scanStage === "active") return renderActiveScan();
  if (state.scanStage === "result") return renderResult();
  const v = ["heart", "oxygen", "stress", "breath", "bp", "full"];
  return `<section class="screen-grid">
    <div class="screen-title"><div><h1>Scan</h1><p>Select a measurement. Heart scans use live camera PPG; full scan adds experimental estimates.</p></div></div>
    <div class="stack">${v.map(id => `<button class="glass vital-tint sheet-card row between" style="--vital:${THEME.vitals[id].primary}" data-select-scan="${id}">
      <span class="row"><span class="icon">${icon(id === "full" ? "scan" : id)}</span><span><strong>${THEME.vitals[id].name}</strong><br><span class="muted">${id === "full" ? "All vitals" : THEME.vitals[id].duration + " second guided scan"}</span></span></span>${icon("chevron")}
    </button>`).join("")}</div>
  </section>`;
}

function renderScanInit() {
  const id = state.selectedVital === "full" ? "heart" : state.selectedVital;
  const v = THEME.vitals[id];
  if (id === "bp") return renderBpSetup();
  if (id === "stress") return renderBreathingGuide();
  return `<section class="scan-stage" style="--vital:${v.primary}">
    <div class="screen-title"><button class="ghost" data-back-scan="true">Back</button><h1>${v.name} Scan</h1><span></span></div>
    <div class="stepper"><span class="is-active">1 Place</span><span>2 Wait</span><span>3 Results</span></div>
    <section class="glass pad">
      <div class="camera-wrap">
        <span class="scan-ring"></span><span class="scan-ring inner"></span><span class="scan-dot d1"></span><span class="scan-dot d2"></span><span class="scan-dot d3"></span><span class="scan-dot d4"></span>
        <div class="camera-feed" aria-label="Camera preview mock"></div>
      </div>
      <div class="row between" style="margin-top:16px"><span class="flash">Flashlight: ON</span><span class="badge" style="--status:#8B9BB4"><span class="status-dot"></span>Waiting for finger</span></div>
    </section>
    <section class="glass pad">
      <h3>Cover the camera completely</h3>
      <p class="muted">Apply gentle pressure, keep your finger still, and make sure the lens is fully covered. The signal auto-advances after clean detection.</p>
      <button class="cta vital" data-start-scan="true">Finger Detected - Start Scan</button>
    </section>
    <section class="glass pad disclaimer">${icon("info")} For personal wellness tracking only. Not a substitute for professional medical evaluation.</section>
  </section>`;
}

function renderBpSetup() {
  return `<section class="scan-stage" style="--vital:${THEME.vitals.bp.primary}">
    <div class="screen-title"><button class="ghost" data-back-scan="true">Back</button><h1>Quick Setup for Accuracy</h1><span></span></div>
    <section class="glass pad stack">
      ${["Are you sitting comfortably?","Exercised in the last 30 min?","Arm resting at heart level?"].map(q => `<div class="row between"><span>${q}</span><span class="segmented"><button class="is-active">Yes</button><button>No</button></span></div>`).join("")}
      <p class="disclaimer glass pad">Blood pressure is estimated using pulse transit time analysis. Results are approximate and not a replacement for a certified blood pressure monitor.</p>
      <button class="cta vital" data-start-scan="true">Continue to Scan</button>
    </section>
  </section>`;
}

function renderBreathingGuide() {
  return `<section class="scan-stage" style="--vital:${THEME.vitals.stress.primary}">
    <div class="screen-title"><button class="ghost" data-back-scan="true">Back</button><h1>Stress Assessment</h1><span></span></div>
    <section class="glass pad" style="min-height:430px;display:grid;place-items:center;text-align:center;background:radial-gradient(circle,rgba(123,94,167,.2),rgba(255,255,255,.04) 58%)">
      <div class="camera-wrap" style="width:220px">
        <span class="scan-ring"></span><div class="camera-feed" style="background:radial-gradient(circle,rgba(123,94,167,.36),rgba(18,11,31,.8))"></div>
        <strong style="position:absolute">Breathe In...</strong>
      </div>
      <p class="muted">Cycle 3 of 6. Breathe naturally and stay relaxed.</p>
      <button class="cta vital" data-start-scan="true">Start Guided Measurement</button>
    </section>
  </section>`;
}

function renderActiveScan() {
  const id = state.selectedVital === "full" ? "full" : state.selectedVital;
  const v = THEME.vitals[id];
  const progress = state.scanProgress;
  const remain = Math.max(0, Math.ceil(v.duration * (100 - progress) / 100));
  const phase = state.scanMessage || (progress < 17 ? "Opening camera..." : progress < 50 ? "Reading fingertip pulse..." : progress < 84 ? "Stabilizing waveform..." : "Ready to process results...");
  const liveUnit = state.selectedVital === "full" ? "BPM" : v.unit;
  const liveLabel = state.selectedVital === "full" ? "Live Heart" : `Live ${v.short}`;
  const quality = qualityLabel(state.scanQuality);
  const canComplete = state.scanCanComplete && !state.scanError;
  return `<section class="scan-stage" style="--vital:${v.primary}">
    <div class="screen-title"><button class="ghost" data-back-scan="true">Cancel</button><h1>Measuring...</h1><span class="num">${remain}s</span></div>
    <div class="camera-wrap">
      <span class="scan-ring"></span><span class="scan-ring inner"></span>
      <video id="scanVideo" class="camera-feed camera-video" autoplay muted playsinline></video>
      <canvas id="scanCanvas" class="scan-canvas" width="96" height="96" aria-hidden="true"></canvas>
      <div class="finger-guide"><span>${state.scanError ? "!" : state.scanLiveBpm ? state.scanLiveBpm : "PPG"}</span></div>
    </div>
    <div class="stack" style="text-align:center">
      <h2>${phase}</h2>
      <div class="progress" style="--progress:${progress}%"><span></span></div>
      <p class="muted">${state.scanBackendStatus}. Samples: ${state.scanSamples}. ${remain}s remaining.</p>
      ${state.scanError ? `<p class="scan-error">${state.scanError}</p>` : `<p class="muted">Place your fingertip gently over the rear camera and keep still.</p>`}
    </div>
    <section class="glass wave-card">
      <div class="row between"><strong>Live PPG Waveform</strong><span class="badge" style="--status:${quality.color}"><span class="status-dot"></span>${quality.label}</span></div>
      <svg class="waveform" viewBox="0 0 360 88" preserveAspectRatio="none"><path d="${waveformPath(state.scanWaveform)}"/></svg>
    </section>
    <div class="two-col">
      <div class="glass pad"><span class="muted">${liveLabel}</span><div class="display-num" style="color:var(--vital)">${state.scanLiveBpm || "--"} <span class="unit">${liveUnit}</span></div></div>
      <div class="glass pad"><span class="muted">Quality</span><div class="display-num" style="font-size:28px;color:${quality.color}">${state.scanQuality}%</div><p class="muted">${state.scanConfidence} confidence</p></div>
    </div>
    <section class="glass pad disclaimer">${icon("info")} Experimental wellness estimate, not a medical diagnosis. Use certified devices for clinical decisions.</section>
    ${state.scanError ? `<button class="cta vital" data-start-scan="true">Retry Camera Scan</button>` : `<button class="cta vital" data-complete-scan="true" ${canComplete ? "" : "disabled"}>${canComplete ? "Complete Real Scan" : "Collecting Signal..."}</button>`}
  </section>`;
}

function qualityLabel(score) {
  if (score >= 75) return { label: "Good signal", color: "#00E096" };
  if (score >= 45) return { label: "Adjusting", color: "#FFB347" };
  return { label: "Low signal", color: "#FF4757" };
}

function waveformPath(values = []) {
  const points = values.length ? values.slice(-90) : [52, 48, 62, 54, 24, 52, 62, 52, 25, 52, 64, 52];
  const nums = points.map(Number);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return nums.map((value, index) => {
    const x = (index * 360) / Math.max(1, nums.length - 1);
    const y = 78 - ((value - min) / Math.max(1, max - min)) * 62;
    return `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");
}

function sampleResult(id) {
  const map = {
    heart: { value: 72, status: "normal" },
    oxygen: { value: 98, status: "excellent" },
    stress: { value: 35, status: "low" },
    breath: { value: 16, status: "normal" },
    bp: { value: "120/80", status: "normal" }
  };
  return map[id] || map.heart;
}

function renderResult() {
  const id = state.selectedVital === "full" ? "heart" : state.selectedVital;
  const v = THEME.vitals[id];
  const r = latest(id);
  const isBp = id === "bp";
  const value = isBp ? 120 : Number(r?.value || sampleResult(id).value);
  const max = id === "oxygen" ? 100 : id === "heart" ? 200 : id === "breath" ? 30 : 100;
  return `<section class="screen-grid" style="--vital:${v.primary}">
    <div class="screen-title"><button class="ghost" data-back-scan="true">Back</button><h1>Your Results</h1><button class="ghost" data-tab="pdf">${icon("pdf")} PDF</button></div>
    <div class="result-layout">
      <section class="glass result-hero vital-tint">
        <span class="icon" style="width:56px;height:56px">${icon(id)}</span>
        ${gauge(Math.min(value, max), max, 180, v.primary, v.name, v.unit)}
        <div class="display-num" style="color:var(--vital)">${formatValue(r || { vital:id, value:sampleResult(id).value })}</div>
        ${statusBadge(r?.status || sampleResult(id).status)}
        <p class="muted">${v.name} - Just now</p>
      </section>
      <div class="stack">
        <section class="glass pad"><div class="section-title">Range Indicator</div><div class="range" style="--x:${rangePosition(id, r)}"><span class="range-marker"></span><div class="range-track"></div><div class="range-labels"><span>Low</span><span>You</span><span>High</span></div></div></section>
        <section class="glass pad"><div class="section-title">What This Means</div><p>${interpretation(id, r)}</p><p class="muted">Tip: Measure at the same time daily for more consistent tracking.</p></section>
        <section class="glass pad"><div class="section-title">Measurement Details</div><div class="detail-list"><div><span>Duration</span><strong>${v.duration} seconds</strong></div><div><span>Quality</span><strong>${r?.quality || "Excellent"}</strong></div><div><span>Confidence</span><strong>${r?.confidence || "High"}</strong></div><div><span>Method</span><strong>${id === "bp" ? "Estimated PTT" : "Camera-based PPG"}</strong></div></div></section>
      </div>
    </div>
    <section class="two-col"><div class="glass pad"><span class="muted">Previous Reading</span><h3 class="num">${id === "bp" ? "118/78" : value + " " + v.unit}</h3><span style="color:#00E096">Stable</span></div><div class="glass pad"><span class="muted">7-Day Average</span><h3 class="num">${id === "bp" ? "118/78" : value - (id === "oxygen" ? 1 : 1) + " " + v.unit}</h3><span class="muted">Near baseline</span></div></section>
    <section class="glass pad">${chart(r?.series || [68,72,75,70,73,71,72], id, 170)}</section>
    <section class="glass pad"><div class="section-title">Recommendations</div><div class="stack"><p>Stay well hydrated.</p><p>Maintain regular aerobic activity.</p><p>Re-measure after resting if a value feels unusual.</p></div></section>
    <section class="glass pad disclaimer">${icon("info")} This measurement is intended for personal wellness tracking only. It is not a substitute for professional medical evaluation. Consult your healthcare provider for any health concerns.</section>
  </section>`;
}

function rangePosition(id, r) {
  const raw = r?.value || sampleResult(id).value;
  const val = id === "bp" ? Number(String(raw).split("/")[0]) : Number(raw);
  const ranges = { heart:[40,200], oxygen:[85,100], stress:[0,100], breath:[8,30], bp:[80,180] };
  const [min,max] = ranges[id] || ranges.heart;
  return `${Math.max(4, Math.min(96, ((val - min) / (max - min)) * 100))}%`;
}

function interpretation(id, r) {
  const value = r?.value || sampleResult(id).value;
  const text = {
    heart: `Your heart rate of ${value} beats per minute is within the normal adult resting range of 60-100 BPM. This suggests your heart is pumping efficiently at rest.`,
    oxygen: `Your blood oxygen of ${value}% is excellent. Your blood is efficiently carrying oxygen to your organs and tissues. Smartphone camera SpO2 is approximate; use a certified pulse oximeter for precise measurements.`,
    stress: `Your stress index of ${value}/100 suggests a relaxed state. This HRV-derived estimate can change with sleep, hydration, breathing, and daily schedule patterns.`,
    breath: `Your breathing rate of ${value} breaths per minute is within the normal adult range of 12-20 per minute. Your rhythm appears steady in this sample.`,
    bp: `Your estimated blood pressure of ${value} mmHg is in the typical range. Use a certified blood pressure monitor for accurate clinical measurements.`
  };
  return text[id] || text.heart;
}

async function startRealScan() {
  stopRealScan();
  resetScanState();
  state.scanStage = "active";
  state.scanStartedAt = Date.now();
  state.scanStatus = "starting";
  state.scanMessage = "Opening camera...";
  state.scanBackendStatus = "Connecting to backend";
  render();

  try {
    await ensureSession();
    const ws = await openScanSocket();
    const scanType = state.selectedVital === "full" ? "full" : state.selectedVital;
    const session = await wsStartScan(ws, scanType);
    const stream = await openCameraStream();
    const video = document.getElementById("scanVideo");
    const canvas = document.getElementById("scanCanvas");
    if (!video || !canvas) throw new Error("Scan view is not ready. Please retry.");
    video.srcObject = stream;
    await video.play();

    scanRuntime = {
      active: true,
      ws,
      sessionId: session.id,
      stream,
      video,
      canvas,
      ctx: canvas.getContext("2d", { willReadFrequently: true }),
      detector: new HeartRateDetector({ sampleRate: 30 }),
      pendingSamples: [],
      lastFrameAt: 0,
      animationFrame: null,
      progressTimer: null
    };
    state.scanStatus = "active";
    state.scanMessage = "Place your fingertip over the camera";
    state.scanBackendStatus = "Backend scan active";
    scanRuntime.progressTimer = setInterval(updateScanProgress, 500);
    scanRuntime.animationFrame = requestAnimationFrame(sampleCameraFrame);
    render();
  } catch (error) {
    stopRealScan();
    state.scanStage = "active";
    state.scanStatus = "error";
    state.scanError = cameraErrorMessage(error);
    state.scanMessage = "Camera scan needs permission";
    state.scanBackendStatus = "Camera not active";
    render();
  }
}

function openScanSocket() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl());
    const timer = window.setTimeout(() => {
      ws.close();
      reject(new Error("Backend WebSocket timed out"));
    }, 8000);
    ws.addEventListener("open", () => {
      state.scanBackendStatus = "Backend connected";
      renderAfterScanFrame();
    });
    ws.addEventListener("message", event => {
      const message = JSON.parse(event.data);
      if (message.type === "ready") {
        window.clearTimeout(timer);
        resolve(ws);
      }
    });
    ws.addEventListener("error", () => {
      window.clearTimeout(timer);
      reject(new Error("Backend WebSocket connection failed"));
    });
  });
}

function wsStartScan(ws, scanType) {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("Backend did not start scan")), 8000);
    const onMessage = event => {
      const message = JSON.parse(event.data);
      if (message.type === "scan_started") {
        window.clearTimeout(timer);
        ws.removeEventListener("message", onMessage);
        resolve(message.session);
      }
    };
    ws.addEventListener("message", onMessage);
    ws.send(JSON.stringify({ type: "start_scan", scanType }));
  });
}

async function openCameraStream() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera API is unavailable. Use HTTPS on phone or localhost during development.");
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { exact: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false
    });
  } catch {
    return navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false
    });
  }
}

function sampleCameraFrame(timestamp) {
  if (!scanRuntime?.active) return;
  scanRuntime.animationFrame = requestAnimationFrame(sampleCameraFrame);
  if (timestamp - scanRuntime.lastFrameAt < 33) return;
  scanRuntime.lastFrameAt = timestamp;
  const { video, canvas, ctx } = scanRuntime;
  if (!video.videoWidth || !video.videoHeight) return;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let red = 0;
  let green = 0;
  let blue = 0;
  const pixels = frame.length / 4;
  for (let index = 0; index < frame.length; index += 4) {
    red += frame[index];
    green += frame[index + 1];
    blue += frame[index + 2];
  }
  red /= pixels;
  green /= pixels;
  blue /= pixels;
  const luma = red * 0.2126 + green * 0.7152 + blue * 0.0722;
  const sample = { timestamp: performance.now(), red, green, blue, luma };
  scanRuntime.pendingSamples.push(sample);
  const analysis = scanRuntime.detector.addFrame(red, sample.timestamp);
  state.scanSamples += 1;
  state.scanLiveBpm = analysis.bpm || state.scanLiveBpm;
  state.scanQuality = analysis.qualityScore;
  state.scanConfidence = analysis.confidence;
  state.scanWaveform = analysis.waveform.length ? analysis.waveform : state.scanWaveform;
  state.scanCanComplete = state.scanSamples >= 240 && (state.scanQuality >= 35 || Boolean(state.scanLiveBpm));
  if (state.scanSamples < 120) state.scanMessage = "Calibrating fingertip signal...";
  else if (state.scanQuality < 35) state.scanMessage = "Adjust finger pressure or lighting";
  else state.scanMessage = state.scanLiveBpm ? "Pulse signal detected" : "Stabilizing waveform...";
  if (scanRuntime.pendingSamples.length >= 30) flushSampleBatch();
}

function flushSampleBatch() {
  if (!scanRuntime?.pendingSamples.length || scanRuntime.ws.readyState !== WebSocket.OPEN) return;
  const samples = scanRuntime.pendingSamples.splice(0, scanRuntime.pendingSamples.length);
  scanRuntime.ws.send(JSON.stringify({ type: "samples", sessionId: scanRuntime.sessionId, samples }));
  state.scanBackendStatus = "Streaming signal";
}

function updateScanProgress() {
  if (!scanRuntime?.active) return;
  const id = state.selectedVital === "full" ? "full" : state.selectedVital;
  const elapsed = Date.now() - state.scanStartedAt;
  const durationMs = THEME.vitals[id].duration * 1000;
  state.scanProgress = Math.min(100, Math.round((elapsed / durationMs) * 100));
  if (state.scanProgress >= 100 && state.scanCanComplete) completeRealScan();
  else renderAfterScanFrame();
}

function completeRealScan() {
  if (!scanRuntime?.active) {
    completeScan();
    return;
  }
  if (!state.scanCanComplete) {
    state.scanMessage = "Keep finger steady until signal improves";
    render();
    return;
  }
  state.scanStatus = "processing";
  state.scanMessage = "Processing scan on backend...";
  state.scanBackendStatus = "Finalizing scan";
  flushSampleBatch();
  const runtime = scanRuntime;
  runtime.active = false;
  if (runtime.animationFrame) cancelAnimationFrame(runtime.animationFrame);
  if (runtime.progressTimer) clearInterval(runtime.progressTimer);
  runtime.ws.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.type === "scan_completed") handleScanCompleted(message, runtime);
    if (message.type === "error") {
      state.scanError = message.message;
      state.scanMessage = "Backend processing failed";
      render();
    }
  });
  runtime.ws.send(JSON.stringify({ type: "complete_scan", sessionId: runtime.sessionId }));
  render();
}

function handleScanCompleted(message, runtime) {
  const readings = Array.isArray(message.readings) ? message.readings : [];
  if (readings.length) {
    const existing = new Set(state.readings.map(reading => reading.id));
    state.readings = [...readings.filter(reading => !existing.has(reading.id)), ...state.readings];
    persistReadings();
  }
  if (message.alerts?.length) {
    const alert = message.alerts[0];
    state.banner = { vital: alert.vitalType, text: alert.message };
  }
  if (runtime.video?.srcObject) runtime.video.srcObject = null;
  if (runtime.stream) runtime.stream.getTracks().forEach(track => track.stop());
  if (runtime.ws.readyState <= WebSocket.OPEN) runtime.ws.close();
  scanRuntime = null;
  state.scanProgress = 100;
  state.scanStage = "result";
  state.scanStatus = "completed";
  state.scanBackendStatus = "Saved to backend";
  state.scanCanComplete = false;
  render();
}

function cameraErrorMessage(error) {
  const message = error?.message || "";
  if (location.protocol !== "https:" && location.hostname !== "127.0.0.1" && location.hostname !== "localhost") {
    return "Phone camera access requires HTTPS. Open the deployed HTTPS URL for the live demo.";
  }
  if (/permission|denied|notallowed/i.test(message)) return "Camera permission was denied. Allow camera access and retry.";
  if (/notfound|devicesnotfound/i.test(message)) return "No usable camera was found on this device.";
  return message || "Camera could not start. Check browser permissions and retry.";
}

function completeScan() {
  const id = state.selectedVital === "full" ? "heart" : state.selectedVital;
  const sample = sampleResult(id);
  const newReading = {
    id: `${id}-${Date.now()}`,
    vital: id,
    value: sample.value,
    status: sample.status,
    quality: "Excellent",
    confidence: "High",
    duration: THEME.vitals[id].duration,
    timestamp: Date.now(),
    series: latest(id)?.series || [68, 72, 75, 70, 73, 71, sample.value]
  };
  state.readings.unshift(newReading);
  persistReadings();
  saveReadingToApi(newReading);
  state.scanProgress = 100;
  state.scanStage = "result";
  clearInterval(scanTimer);
  maybeAlert(newReading);
  render();
}

async function saveReadingToApi(reading) {
  try {
    await ensureSession();
    const result = await apiRequest("/vitals", { method: "POST", body: reading });
    if (result?.reading) {
      state.readings = state.readings.map(item => item.id === reading.id ? result.reading : item);
      persistReadings();
      if (result.alert) state.banner = { vital: result.alert.vitalType, text: result.alert.message };
      render();
    }
  } catch (error) {
    console.warn("VitalScan API save skipped:", error.message);
  }
}

function maybeAlert(r) {
  const value = r.vital === "bp" ? Number(String(r.value).split("/")[0]) : Number(r.value);
  if ((r.vital === "heart" && value > 100) || (r.vital === "oxygen" && value < 95)) {
    state.banner = { vital: r.vital, text: `${THEME.vitals[r.vital].short} is outside your typical range. Tap for details.` };
    window.setTimeout(() => { state.banner = null; render(); }, 10000);
  }
}

function renderHistory() {
  return `<section class="screen-grid">
    <div class="screen-title"><h1>History</h1><button class="ghost">Filter</button></div>
    <div class="scroll-row">${["all","heart","oxygen","stress","breath","bp"].map(id => `<button class="ghost">${id === "all" ? "All" : THEME.vitals[id].short}</button>`).join("")}</div>
    <div class="stack">
      ${state.readings.slice().sort((a,b)=>b.timestamp-a.timestamp).map(r => `<article class="glass history-card" style="--status:${statusMeta(r.status).color};--vital:${THEME.vitals[r.vital].primary}">
        <div class="row between"><span class="row"><span class="icon">${icon(r.vital)}</span><strong>${THEME.vitals[r.vital].name}</strong></span><span class="muted">${new Date(r.timestamp).toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" })}</span></div>
        <div class="row between"><div class="display-num" style="font-size:30px;color:var(--vital)">${formatValue(r)}</div>${statusBadge(r.status)}</div>
        <p class="muted">Duration: ${r.duration}s - Quality: ${r.quality}</p>
      </article>`).join("")}
    </div>
  </section>`;
}

function renderProfile() {
  return `<section class="screen-grid">
    <div class="screen-title"><h1>My Profile</h1><button class="ghost" data-toggle-edit="true">${state.profileEditing ? "Done" : "Edit"}</button></div>
    <section class="glass pad profile-hero"><div class="avatar">AJ</div><h2>Alex Johnson</h2><p class="muted">Male - 28 years old - Member since Jan 2025</p></section>
    <div class="three-col"><div class="glass pad"><div class="display-num" style="font-size:30px">${state.readings.length}</div><span class="muted">Total Scans</span></div><div class="glass pad"><div class="display-num" style="font-size:30px;color:#00E096">${computeWellness()}</div><span class="muted">Wellness Score</span></div><div class="glass pad"><div class="display-num" style="font-size:30px">0</div><span class="muted">Active Alerts</span></div></div>
    <section class="glass pad"><div class="section-title">Health Profile</div>${profileRows([["Age","28 years"],["Height","178 cm"],["Weight","75 kg"],["Sex","Male"],["Activity Level","Moderate"]])}</section>
    <section class="glass pad"><div class="section-title">Medical Context</div>${profileRows([["Known Conditions","None reported"],["Medications","None reported"],["Family History","Edit"]])}</section>
    <section class="glass pad"><div class="section-title">Settings</div>${["Notification Preferences","Measurement Reminders","Units (Metric / Imperial)","Health Goals","Privacy & Data Storage","Export All My Data"].map(x => `<div class="settings-row"><span>${x}</span><span>${icon("chevron")}</span></div>`).join("")}</section>
    <section class="glass pad disclaimer">${icon("info")} This app uses camera-based photoplethysmography to estimate health metrics for personal wellness tracking. Results are not intended for medical diagnosis, treatment decisions, or emergency assessment.</section>
  </section>`;
}

function profileRows(rows) {
  return `<div class="detail-list">${rows.map(([k,v]) => `<div><span>${k}</span><strong>${state.profileEditing ? `<input value="${v}" aria-label="${k}" style="background:#1E2A3D;border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:8px;max-width:160px">` : v}</strong></div>`).join("")}</div>`;
}

function renderPdf() {
  const id = `VSA-${new Date().toISOString().slice(0,10)}-001`;
  const vitals = ["heart","oxygen","stress","breath","bp"];
  return `<section class="screen-grid">
    <div class="screen-title no-print"><button class="ghost" data-tab="analytics">Back</button><h1>Generate Health Report</h1><button class="cta" data-print="true">Generate and Download PDF</button></div>
    <article class="pdf-page"><div style="text-align:center">${gauge(computeWellness(),100,130,"#00E096","Wellness","/100")}<h2>VitalScan AI</h2><h3>Personal Health Report</h3><p>Patient: Alex Johnson - Age 28 - Male</p><p>Report period: Last 7 days - Report ID: ${id}</p></div><div class="disclaimer glass pad">This report is generated by AI-assisted measurement and is intended for personal wellness monitoring only. It does not constitute a medical diagnosis. Please consult a licensed healthcare provider for clinical evaluation.</div></article>
    <article class="pdf-page"><h2>Health Summary</h2><div class="pdf-grid">${vitals.map(v => `<div class="pdf-cell"><strong>${THEME.vitals[v].name}</strong><br>${plainValue(latest(v))}<br>${statusMeta(latest(v)?.status || "none").label}</div>`).join("")}</div><p>Total measurements: ${state.readings.length}</p><ul><li>Latest readings are mostly within typical wellness ranges.</li><li>SpO2 has been stable this week.</li><li>Stress and heart rate can rise together during busy periods.</li></ul></article>
    ${vitals.map((v,i) => `<article class="pdf-page"><h2>Page ${i+3}: ${THEME.vitals[v].name}</h2><p>Latest: ${plainValue(latest(v))}</p><p>${interpretation(v, latest(v))}</p><p>Trend analysis: Stable. Recommendations: rest before measuring, hydrate, and repeat at consistent times.</p></article>`).join("")}
    <article class="pdf-page"><h2>AI Insights</h2><p>Stress and heart rate show a strong positive correlation in the demo data. This may reflect weekly schedule patterns.</p><p>Next measurement suggestion: repeat a resting scan tomorrow morning.</p></article>
    <article class="pdf-page"><h2>Reference Ranges</h2><p>Heart rate: 60-100 BPM. SpO2: 95-100%. Breathing rate: 12-20/min. Estimated blood pressure: below 120/80 is typical. Consult a healthcare provider for persistent unusual readings.</p><footer>For personal wellness use only - Not a medical diagnosis - ${id}</footer></article>
  </section>`;
}

function renderBanner() {
  return `<button class="alert-banner" data-alert-level="2">${state.banner.text}</button>`;
}

function renderAlert() {
  if (state.alert === "3") {
    return `<div class="modal-backdrop"><section class="critical"><div class="stack"><span class="icon" style="--vital:#FF4757;width:72px;height:72px;margin:auto">${icon("warn")}</span><h1>Unusual Reading Detected</h1><div class="display-num">180 BPM</div><p>Please rest and re-measure. If symptoms persist, contact your healthcare provider.</p><button class="cta">Emergency Services</button><button class="ghost" data-dismiss-alert="true">I'm Okay - Re-measure Now</button><button class="ghost" data-dismiss-alert="true">View Measurement Details</button></div></section></div>`;
  }
  return `<div class="modal-backdrop"><section class="glass modal-card"><div class="stack"><span class="icon" style="--vital:#FFB347">${icon("warn")}</span><h2>Elevated Reading Detected</h2><p>Your reading is above the typical resting range. This can happen after activity, caffeine, stress, anxiety, or dehydration.</p><h3>What to do</h3><ol><li>Sit and rest for 5 minutes.</li><li>Drink a glass of water.</li><li>Take slow, deep breaths.</li><li>Re-measure in 10 minutes.</li></ol><p class="disclaimer glass pad">This is not a medical diagnosis. Consult a healthcare provider if unusual readings persist or you feel unwell.</p><div class="row"><button class="ghost" data-tab="pdf">Save Report</button><button class="cta" data-dismiss-alert="true">Understood</button></div></div></section></div>`;
}

document.addEventListener("click", event => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.dataset.tab) {
    if (state.scanStage === "active") stopRealScan();
    state.tab = target.dataset.tab;
    state.sheet = false;
    if (state.tab !== "scan") state.scanStage = "select";
    render();
  }
  if (target.dataset.openSheet) {
    state.sheet = true;
    render();
  }
  if (target.dataset.closeSheet) {
    state.sheet = false;
    render();
  }
  if (target.dataset.selectScan) {
    stopRealScan();
    state.selectedVital = target.dataset.selectScan;
    state.tab = "scan";
    state.sheet = false;
    state.scanStage = "init";
    resetScanState();
    render();
  }
  if (target.dataset.backScan) {
    stopRealScan();
    state.scanStage = "select";
    resetScanState();
    render();
  }
  if (target.dataset.startScan) {
    startRealScan();
  }
  if (target.dataset.completeScan) completeRealScan();
  if (target.dataset.range) {
    state.range = target.dataset.range;
    render();
  }
  if (target.dataset.alertLevel) {
    state.alert = target.dataset.alertLevel;
    state.banner = null;
    render();
  }
  if (target.dataset.dismissAlert) {
    state.alert = null;
    render();
  }
  if (target.dataset.toggleEdit) {
    state.profileEditing = !state.profileEditing;
    render();
  }
  if (target.dataset.print) {
    window.print();
  }
});

document.addEventListener("click", event => {
  if (event.target.classList.contains("sheet-backdrop")) {
    state.sheet = false;
    render();
  }
});

class HeartRateDetector {
  constructor({ sampleRate = 30, smoothingWindow = 5 } = {}) {
    this.sampleRate = sampleRate;
    this.smoothingWindow = smoothingWindow;
    this.samples = [];
  }

  addFrame(redChannelMean, timestamp = performance.now()) {
    this.samples.push({ value: redChannelMean, timestamp });
    if (this.samples.length > this.sampleRate * 45) this.samples.shift();
    return this.analyze();
  }

  analyze() {
    const smoothed = this.movingAverage(this.samples.map(s => s.value), this.smoothingWindow);
    const filtered = this.bandpassApprox(smoothed);
    const peaks = this.detectPeaks(filtered);
    const intervals = peaks.slice(1).map((p, i) => (this.samples[p].timestamp - this.samples[peaks[i]].timestamp) / 1000).filter(v => v > .28 && v < 2);
    const clean = this.rejectOutliers(intervals);
    const bpm = clean.length ? Math.round(60 / (clean.reduce((a,b)=>a+b,0) / clean.length)) : null;
    const valid = bpm && bpm >= 30 && bpm <= 220;
    const quality = this.qualityScore(filtered, clean);
    return {
      bpm: valid ? bpm : null,
      qualityScore: quality,
      confidence: quality > 80 ? "High" : quality > 55 ? "Medium" : "Low",
      waveform: filtered.slice(-180)
    };
  }

  movingAverage(values, windowSize) {
    return values.map((_, i) => {
      const start = Math.max(0, i - windowSize + 1);
      const slice = values.slice(start, i + 1);
      return slice.reduce((a,b)=>a+b,0) / slice.length;
    });
  }

  bandpassApprox(values) {
    if (values.length < 3) return values;
    const slow = this.movingAverage(values, Math.max(8, Math.round(this.sampleRate * .7)));
    const highPassed = values.map((v, i) => v - slow[i]);
    return this.movingAverage(highPassed, 3);
  }

  detectPeaks(values) {
    const peaks = [];
    const minDistance = Math.round(this.sampleRate * .32);
    const mean = values.reduce((a,b)=>a+b,0) / Math.max(1, values.length);
    const variance = values.reduce((a,b)=>a + Math.pow(b - mean, 2),0) / Math.max(1, values.length);
    const threshold = mean + Math.sqrt(variance) * .55;
    for (let i = 1; i < values.length - 1; i++) {
      if (values[i] > threshold && values[i] > values[i - 1] && values[i] > values[i + 1]) {
        if (!peaks.length || i - peaks[peaks.length - 1] >= minDistance) peaks.push(i);
      }
    }
    return peaks;
  }

  rejectOutliers(intervals) {
    if (intervals.length < 3) return intervals;
    const sorted = [...intervals].sort((a,b)=>a-b);
    const median = sorted[Math.floor(sorted.length / 2)];
    return intervals.filter(v => Math.abs(v - median) < median * .22);
  }

  qualityScore(waveform, intervals) {
    if (waveform.length < this.sampleRate * 5 || intervals.length < 2) return 25;
    const meanInterval = intervals.reduce((a,b)=>a+b,0) / intervals.length;
    const intervalVariance = intervals.reduce((a,b)=>a + Math.pow(b - meanInterval, 2),0) / intervals.length;
    const regularity = Math.max(0, 100 - Math.sqrt(intervalVariance) * 180);
    const amplitude = Math.max(...waveform) - Math.min(...waveform);
    const amplitudeScore = Math.max(0, Math.min(100, amplitude * 4));
    return Math.round(regularity * .7 + amplitudeScore * .3);
  }
}

window.HeartRateDetector = HeartRateDetector;
render();
hydrateFromApi();
window.setTimeout(() => document.getElementById("splash")?.classList.add("is-hidden"), 3200);
