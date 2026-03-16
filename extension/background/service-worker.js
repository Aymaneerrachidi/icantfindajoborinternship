/**
 * Career Copilot AI — Background Service Worker
 * Handles API calls, auth token storage, and message passing.
 */

const API_BASE = "http://localhost:8000/api/v1";  // Change to production URL

// ── Auth helpers ──────────────────────────────────────────────────────────────

async function getToken() {
  const result = await chrome.storage.local.get(["cc_token"]);
  return result.cc_token || null;
}

async function setToken(token) {
  await chrome.storage.local.set({ cc_token: token });
}

async function clearToken() {
  await chrome.storage.local.remove(["cc_token", "cc_user"]);
}

// ── API helper ────────────────────────────────────────────────────────────────

async function callAPI(path, method = "GET", body = null) {
  const token = await getToken();
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${API_BASE}${path}`, opts);

  if (res.status === 401) {
    await clearToken();
    throw new Error("UNAUTHORIZED");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `API error ${res.status}`);
  }

  return res.json();
}

// ── Message handler ───────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then(sendResponse)
    .catch((err) => sendResponse({ error: err.message }));
  return true; // keep channel open for async
});

async function handleMessage(message, sender) {
  switch (message.type) {
    case "ANALYZE_JOB": {
      const { title, company, description, url } = message.payload;

      // Get candidate skills from storage cache or skip
      const cached = await chrome.storage.session.get(["candidate_skills"]);
      const skills = cached.candidate_skills || [];

      // Call API to analyze job description vs candidate
      try {
        const result = await callAPI("/resume/analyze/job-description", "POST", {
          job_text: `${title}\n${company}\n\n${description}`,
        });

        // Cache the result
        await chrome.storage.session.set({
          lastAnalysis: { ...result, job_title: title, company, url },
        });

        return { success: true, data: result };
      } catch (err) {
        return { error: err.message };
      }
    }

    case "GENERATE_COVER_LETTER": {
      const { job_id } = message.payload;
      if (!job_id) return { error: "No job ID" };

      try {
        const result = await callAPI("/jobs/cover-letter", "POST", { job_id });
        return { success: true, data: result };
      } catch (err) {
        return { error: err.message };
      }
    }

    case "GET_LAST_ANALYSIS": {
      const cached = await chrome.storage.session.get(["lastAnalysis"]);
      return { data: cached.lastAnalysis || null };
    }

    case "AUTH_LOGIN": {
      const { email, password } = message.payload;
      try {
        const result = await callAPI("/auth/login", "POST", { email, password });
        await setToken(result.access_token);
        await chrome.storage.local.set({ cc_user: { email: result.email, name: result.name, plan: result.plan } });
        return { success: true, user: result };
      } catch (err) {
        return { error: err.message };
      }
    }

    case "AUTH_CHECK": {
      const token = await getToken();
      const user = await chrome.storage.local.get(["cc_user"]);
      return { authenticated: !!token, user: user.cc_user || null };
    }

    case "AUTH_LOGOUT": {
      await clearToken();
      return { success: true };
    }

    default:
      return { error: `Unknown message type: ${message.type}` };
  }
}

// ── Install handler ───────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.tabs.create({ url: "http://localhost:3000/register" });
  }
});
