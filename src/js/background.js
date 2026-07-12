// Background Service Worker

const BACKEND_URL = "https://api.atlass.my.id";

// Initialize state on extension install/update
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    phishingDetectorState: {
      isEnabled: false,
      detectionMode: "auto",
      lastScannedUrl: null,
      detectionResult: null,
      timestamp: null,
    },
  });
});

// Handle messages from content scripts and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getCurrentUrl") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      sendResponse({ url: tabs[0].url });
    });
    return true;
  }

  if (request.action === "getState") {
    chrome.storage.local.get(["phishingDetectorState"], (result) => {
      sendResponse(result.phishingDetectorState);
    });
    return true;
  }

  if (request.action === "setState") {
    chrome.storage.local.set({ phishingDetectorState: request.state });
    sendResponse({ success: true });
    return true;
  }

  if (request.action === "scanUrl") {
    fetch(`${BACKEND_URL}/report/scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url: request.url })
    })
      .then(response => response.json())
      .then(data => sendResponse(data))
      .catch(error => {
        console.error("Error scanning URL in background:", error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep message channel open for async sendResponse
  }

  if (request.action === "saveHistory") {
    chrome.storage.local.get(["userToken"], (result) => {
      const token = result.userToken;
      if (!token) {
        sendResponse({ success: false, error: "User not authenticated" });
        return;
      }
      
      fetch(`${BACKEND_URL}/history`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          url: request.url,
          result: request.result || "Phishing",
          status: request.status || "danger",
          riskScore: request.riskScore || 0
        })
      })
      .then(response => response.json())
      .then(data => sendResponse(data))
      .catch(error => {
        console.error("Error saving history in background:", error);
        sendResponse({ success: false, error: error.message });
      });
    });
    return true; // Keep message channel open
  }

  if (request.action === "closeTab") {
    if (sender.tab && sender.tab.id) {
      chrome.tabs.remove(sender.tab.id);
    }
    return true;
  }
});

// Listen for tab updates to perform auto-detection
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url) {
    chrome.storage.local.get(["phishingDetectorState"], (result) => {
      const state = result.phishingDetectorState;
      if (state && state.isEnabled && state.detectionMode === "auto") {
        // Auto-detection logic can be added here
        chrome.tabs
          .sendMessage(tabId, {
            action: "performAutoDetection",
            url: tab.url,
          })
          .catch(() => {
            // Silently fail if content script not available
          });
      }
    });
  }
});
