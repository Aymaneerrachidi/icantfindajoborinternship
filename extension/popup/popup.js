/**
 * Career Copilot AI — Popup UI
 * Vanilla JS to avoid build step dependency.
 */

const app = document.getElementById("app");

// ── Messaging helpers ─────────────────────────────────────────────────────────

function sendMsg(type, payload = {}) {
  return new Promise((res) => chrome.runtime.sendMessage({ type, payload }, res));
}

// ── State ─────────────────────────────────────────────────────────────────────

let state = {
  view: "loading",       // loading | auth | analysis | no-job | cover-letter
  user: null,
  analysis: null,
  detectedJob: null,
  coverLetter: null,
  error: null,
  generating: false,
};

function setState(updates) {
  state = { ...state, ...updates };
  render();
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  const auth = await sendMsg("AUTH_CHECK");

  if (!auth.authenticated) {
    setState({ view: "auth" });
    return;
  }

  setState({ user: auth.user });

  // Load last analysis from session
  const cached = await chrome.storage.session.get(["lastAnalysis", "detectedJob"]);
  const analysis = cached.lastAnalysis || null;
  const detectedJob = cached.detectedJob || null;

  if (analysis || detectedJob) {
    setState({ view: "analysis", analysis, detectedJob: detectedJob || analysis });
  } else {
    setState({ view: "no-job" });
  }
}

// ── Render ────────────────────────────────────────────────────────────────────

function render() {
  switch (state.view) {
    case "loading":     app.innerHTML = renderLoading(); break;
    case "auth":        app.innerHTML = renderAuth();    attachAuthHandlers(); break;
    case "analysis":    app.innerHTML = renderAnalysis(); attachAnalysisHandlers(); break;
    case "cover-letter": app.innerHTML = renderCoverLetter(); attachCLHandlers(); break;
    case "no-job":      app.innerHTML = renderNoJob();   break;
  }
}

// ── Views ─────────────────────────────────────────────────────────────────────

function renderHeader() {
  const plan = state.user?.plan || "free";
  return `
    <div class="header">
      <div class="logo">
        <div class="logo-icon">⚡</div>
        <span class="logo-name">Career Copilot</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <span class="plan-badge ${plan === 'pro' ? 'pro' : ''}">${plan}</span>
        ${state.user ? `<button class="logout-btn" id="logout-btn">Sign out</button>` : ""}
      </div>
    </div>
  `;
}

function renderLoading() {
  return `
    ${renderHeader()}
    <div class="loading"><div class="spinner"></div></div>
  `;
}

function renderAuth() {
  return `
    ${renderHeader()}
    <div class="auth-view">
      <div class="auth-title">Sign in to Career Copilot</div>
      <div class="auth-sub">Analyze any job instantly while you browse</div>
      <input id="email-input" class="input" type="email" placeholder="Email" />
      <input id="password-input" class="input" type="password" placeholder="Password" />
      <button id="login-btn" class="btn btn-primary">Sign in</button>
      ${state.error ? `<div class="error">${state.error}</div>` : ""}
      <button class="btn btn-ghost" onclick="chrome.tabs.create({url:'http://localhost:3000/register'})">
        No account? Create one free →
      </button>
    </div>
  `;
}

function scoreColor(score) {
  if (score >= 80) return "#4ade80";
  if (score >= 60) return "#fbbf24";
  return "#f87171";
}

function renderAnalysis() {
  const a = state.analysis;
  const job = state.detectedJob;

  if (!a && !job) return renderNoJob();

  const score = a?.match_score || 0;
  const matched = a?.matched_skills || [];
  const missing = a?.missing_skills || [];
  const strengths = a?.strengths || [];
  const remote = a?.remote_type;
  const level = a?.seniority_level;

  return `
    ${renderHeader()}
    <div class="body">
      <div class="score-hero">
        <div class="score-left">
          <div class="job-title">${job?.job_title || job?.title || "Job"}</div>
          <div class="company">${job?.company || "—"}</div>
          <div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap">
            ${level ? `<span class="chip chip-blue">${level}</span>` : ""}
            ${remote ? `<span class="chip chip-gray">${remote}</span>` : ""}
          </div>
        </div>
        <div style="text-align:right">
          <div class="score-number" style="color:${scoreColor(score)}">${score}%</div>
          <div class="score-label">match score</div>
        </div>
      </div>

      ${matched.length ? `
        <div class="section">
          <div class="section-title">You have ✓</div>
          <div class="skill-chips">
            ${matched.map(s => `<span class="chip chip-green">${s}</span>`).join("")}
          </div>
        </div>
      ` : ""}

      ${missing.length ? `
        <div class="section">
          <div class="section-title">You need</div>
          <div class="skill-chips">
            ${missing.slice(0, 8).map(s => `<span class="chip chip-red">${s}</span>`).join("")}
          </div>
        </div>
      ` : ""}

      <div class="divider"></div>

      <button class="action-btn" id="cover-letter-btn">
        <span class="action-icon">📝</span>
        Generate cover letter
        ${state.generating ? '<div class="spinner" style="margin-left:auto"></div>' : ''}
      </button>

      <a class="open-app-btn" href="http://localhost:3000/dashboard/jobs" target="_blank">
        Open Career Copilot dashboard →
      </a>
    </div>
  `;
}

function renderCoverLetter() {
  return `
    ${renderHeader()}
    <div class="body">
      <div class="section-title" style="margin-bottom:8px">Cover Letter</div>
      <div class="cover-letter-box">${state.coverLetter || ""}</div>
      <button class="btn btn-primary" id="copy-cl-btn">Copy to clipboard</button>
      <button class="btn btn-ghost" id="back-btn">← Back</button>
    </div>
  `;
}

function renderNoJob() {
  return `
    ${renderHeader()}
    <div class="no-job">
      <div class="no-job-icon">💼</div>
      <p>Navigate to a job listing on<br><strong>LinkedIn</strong> or <strong>Indeed</strong><br>to see your match score.</p>
    </div>
    <a class="open-app-btn" href="http://localhost:3000/dashboard" target="_blank">
      Open dashboard →
    </a>
  `;
}

// ── Event handlers ────────────────────────────────────────────────────────────

function attachAuthHandlers() {
  document.getElementById("login-btn")?.addEventListener("click", async () => {
    const email = document.getElementById("email-input")?.value;
    const password = document.getElementById("password-input")?.value;

    if (!email || !password) {
      setState({ error: "Please enter email and password" });
      return;
    }

    setState({ error: null });
    const result = await sendMsg("AUTH_LOGIN", { email, password });

    if (result?.error) {
      setState({ error: result.error });
    } else {
      setState({ user: result.user });
      init();
    }
  });
}

function attachAnalysisHandlers() {
  document.getElementById("logout-btn")?.addEventListener("click", async () => {
    await sendMsg("AUTH_LOGOUT");
    setState({ view: "auth", user: null, analysis: null });
  });

  document.getElementById("cover-letter-btn")?.addEventListener("click", async () => {
    if (state.generating) return;
    setState({ generating: true });

    // We don't have a job_id here, use the ad-hoc analysis flow
    // For now, simulate with the analysis content we have
    try {
      // Try to get analysis from session
      const cached = await chrome.storage.session.get(["lastAnalysis"]);
      const analysis = cached.lastAnalysis;

      if (!analysis) {
        setState({ generating: false, error: "No analysis found" });
        return;
      }

      // Since we don't have a real job_id, show placeholder
      // In production, the extension would link to a real saved job
      const placeholder = `Dear Hiring Team,

I am excited to apply for the ${state.detectedJob?.job_title || "position"} role at ${state.detectedJob?.company || "your company"}.

Based on my analysis, I bring ${analysis.matched_skills?.slice(0, 3).join(", ")} skills that align directly with your requirements.

${analysis.strengths?.slice(0, 2).join(". ")}

I would welcome the opportunity to discuss how my background can contribute to your team.

Best regards`;

      setState({ view: "cover-letter", coverLetter: placeholder, generating: false });
    } catch {
      setState({ generating: false });
    }
  });
}

function attachCLHandlers() {
  document.getElementById("copy-cl-btn")?.addEventListener("click", () => {
    navigator.clipboard.writeText(state.coverLetter || "");
    document.getElementById("copy-cl-btn").textContent = "Copied!";
    setTimeout(() => {
      if (document.getElementById("copy-cl-btn")) {
        document.getElementById("copy-cl-btn").textContent = "Copy to clipboard";
      }
    }, 2000);
  });

  document.getElementById("back-btn")?.addEventListener("click", () => {
    setState({ view: "analysis" });
  });

  document.getElementById("logout-btn")?.addEventListener("click", async () => {
    await sendMsg("AUTH_LOGOUT");
    setState({ view: "auth", user: null });
  });
}

// ── Boot ──────────────────────────────────────────────────────────────────────

init();
