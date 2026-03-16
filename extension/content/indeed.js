/**
 * Indeed job page content script.
 */

const CC = window.CareerCopilot;

function extractIndeedJob() {
  const getText = (sel) => {
    const el = document.querySelector(sel);
    return CC.cleanText(el?.innerText || el?.textContent || "");
  };

  return {
    title:       getText('[data-testid="jobsearch-JobInfoHeader-title"], .jobsearch-JobInfoHeader-title'),
    company:     getText('[data-testid="inlineHeader-companyName"] span, .jobsearch-InlineCompanyRating-companyHeader'),
    location:    getText('[data-testid="job-location"], .jobsearch-JobInfoHeader-subtitle'),
    description: getText('#jobDescriptionText, .jobsearch-jobDescriptionText'),
    url:         window.location.href,
    source:      "indeed",
  };
}

async function injectBadge(result) {
  document.getElementById("cc-indeed-badge")?.remove();

  const score = result?.match_score || 0;
  const color = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";

  const badge = document.createElement("div");
  badge.id = "cc-indeed-badge";
  badge.style.cssText = `
    margin: 12px 0;
    padding: 12px 16px;
    background: #111827;
    border: 1px solid #374151;
    border-left: 3px solid ${color};
    border-radius: 8px;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    color: #f9fafb;
  `;

  badge.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between">
      <div>
        <div style="font-size:11px;color:#9ca3af;font-weight:600;text-transform:uppercase;margin-bottom:2px">Career Copilot AI</div>
        <div style="font-size:22px;font-weight:700;color:${color}">${score}% match</div>
        ${result?.missing_skills?.length
          ? `<div style="font-size:11px;color:#9ca3af;margin-top:2px">Missing: ${result.missing_skills.slice(0, 3).join(", ")}</div>`
          : `<div style="font-size:11px;color:#10b981;margin-top:2px">Strong match ✓</div>`
        }
      </div>
      <div style="text-align:right">
        <div style="font-size:11px;color:#6366f1">Click extension icon</div>
        <div style="font-size:11px;color:#6366f1">for full report →</div>
      </div>
    </div>
  `;

  // Insert above the job description
  const target = document.querySelector("#jobDescriptionText, .jobsearch-jobDescriptionText");
  if (target?.parentNode) {
    target.parentNode.insertBefore(badge, target);
  }
}

async function run() {
  try {
    await CC.waitForElement("#jobDescriptionText, .jobsearch-jobDescriptionText", 6000);

    const jobData = extractIndeedJob();
    if (!jobData.title || !jobData.description) return;

    CC.notifyJobDetected(jobData);

    const result = await CC.analyzeJob(jobData);
    if (result?.data) {
      injectBadge(result.data);
    }
  } catch (err) {
    console.debug("[CareerCopilot] Indeed extraction failed:", err.message);
  }
}

run();
