/**
 * LinkedIn job page content script.
 * Extracts job data and triggers analysis.
 */

const CC = window.CareerCopilot;

function extractLinkedInJob() {
  const selectors = {
    title:       ".job-details-jobs-unified-top-card__job-title h1, .jobs-unified-top-card__job-title",
    company:     ".job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name",
    location:    ".job-details-jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet",
    description: ".jobs-description__content .jobs-box__html-content, .job-details-about-the-job-module__description",
  };

  const getText = (sel) => {
    const el = document.querySelector(sel);
    return CC.cleanText(el?.innerText || el?.textContent || "");
  };

  return {
    title:       getText(selectors.title),
    company:     getText(selectors.company),
    location:    getText(selectors.location),
    description: getText(selectors.description),
    url:         window.location.href,
    source:      "linkedin",
  };
}

async function injectAnalysisBadge(result) {
  // Remove existing badge
  document.getElementById("cc-analysis-badge")?.remove();

  const score = result?.match_score || 0;
  const color = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";

  const badge = document.createElement("div");
  badge.id = "cc-analysis-badge";
  badge.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    background: #111827;
    border: 1px solid #374151;
    border-left: 3px solid ${color};
    border-radius: 12px;
    padding: 12px 16px;
    z-index: 9999;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    color: #f9fafb;
    box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    cursor: pointer;
    transition: transform 0.2s;
    max-width: 240px;
  `;

  badge.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
      <span style="font-size:11px;font-weight:600;color:#9ca3af;text-transform:uppercase;letter-spacing:0.05em">Career Copilot</span>
    </div>
    <div style="display:flex;align-items:baseline;gap:4px;margin-bottom:4px">
      <span style="font-size:28px;font-weight:700;color:${color}">${score}%</span>
      <span style="font-size:12px;color:#9ca3af">match</span>
    </div>
    ${result?.missing_skills?.length
      ? `<div style="font-size:11px;color:#9ca3af">Missing: ${result.missing_skills.slice(0, 3).join(", ")}</div>`
      : '<div style="font-size:11px;color:#10b981">Strong match ✓</div>'
    }
    <div style="font-size:11px;color:#6366f1;margin-top:6px">Click extension for details →</div>
  `;

  badge.addEventListener("click", () => chrome.runtime.sendMessage({ type: "OPEN_POPUP" }));
  badge.addEventListener("mouseenter", () => badge.style.transform = "translateY(-2px)");
  badge.addEventListener("mouseleave", () => badge.style.transform = "translateY(0)");

  document.body.appendChild(badge);
}

async function run() {
  try {
    // Wait for the job description to load
    await CC.waitForElement(".jobs-description__content, .job-details-about-the-job-module__description", 8000);

    const jobData = extractLinkedInJob();
    if (!jobData.title || !jobData.description) return;

    CC.notifyJobDetected(jobData);

    // Trigger analysis in background
    const result = await CC.analyzeJob(jobData);
    if (result?.data) {
      injectAnalysisBadge(result.data);
    }
  } catch (err) {
    // Page structure may have changed — fail silently
    console.debug("[CareerCopilot] LinkedIn extraction failed:", err.message);
  }
}

// Run on initial load and on LinkedIn SPA navigation
run();

// Re-run when LinkedIn navigates to a new job (SPA)
let lastUrl = location.href;
new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    if (location.href.includes("/jobs/")) {
      setTimeout(run, 1500);  // wait for SPA render
    }
  }
}).observe(document, { subtree: true, childList: true });
