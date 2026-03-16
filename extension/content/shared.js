/**
 * Shared utilities for content scripts.
 */

window.CareerCopilot = window.CareerCopilot || {};

/**
 * Send job data to background for analysis and notify popup.
 */
window.CareerCopilot.analyzeJob = async function (jobData) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(
      { type: "ANALYZE_JOB", payload: jobData },
      (response) => resolve(response)
    );
  });
};

/**
 * Wait for an element to appear in the DOM.
 */
window.CareerCopilot.waitForElement = function (selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const el = document.querySelector(selector);
    if (el) return resolve(el);

    const observer = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) {
        observer.disconnect();
        resolve(el);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Timeout waiting for: ${selector}`));
    }, timeout);
  });
};

/**
 * Clean extracted text — strip excessive whitespace.
 */
window.CareerCopilot.cleanText = function (text) {
  return text?.replace(/\s+/g, " ").trim() || "";
};

// Notify popup when a new job page is detected
window.CareerCopilot.notifyJobDetected = function (jobData) {
  chrome.storage.session.set({ detectedJob: jobData });
};
