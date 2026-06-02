// Content Script - Berjalan di setiap website
// List URL yang akan di-block
const BLOCKED_URLS = ["gmcbjorjka.github.io/tugasweb3"];

// Check dan block halaman
async function checkPageOnLoad() {
  const currentUrl = window.location.href;
  const hostname = window.location.hostname;
  const bypassKey = "phishing-guard-bypass-" + hostname;

  console.log("🔍 [Phishing Guard] Starting check...");
  console.log("🔍 [Phishing Guard] Current URL:", currentUrl);

  // Ambil state extension DAN bypass flag sekaligus
  chrome.storage.local.get(null, async (result) => {
    const state = result.phishingDetectorState || { isEnabled: true };
    const isExtensionActive = state.isEnabled === true;
    const isBypassed = result[bypassKey] === "true" || result[bypassKey] === true;

    console.log("🔧 [Phishing Guard] Extension active:", isExtensionActive);
    console.log("🔧 [Phishing Guard] Bypass key:", bypassKey);
    console.log("🔧 [Phishing Guard] Bypass status:", isBypassed);

    // 1. CEK BYPASS TERLEBIH DAHULU
    if (isBypassed) {
      console.log("✅ [Phishing Guard] BYPASS AKTIF - Mengijinkan akses ke " + hostname);
      return;
    }

    // 2. CEK APAKAH URL ADA DI BLOCKLIST
    let isBlockedUrl = false;
    for (let blockedUrl of BLOCKED_URLS) {
      if (currentUrl.includes(blockedUrl)) {
        isBlockedUrl = true;
        break;
      }
    }

    // 3. CEK EXTENSION STATE
    if (!isExtensionActive) {
      console.log("❌ [Phishing Guard] Extension tidak aktif, bypass pemblokiran");
      return;
    }

    // 4. JIKA ADA DI BLOCKLIST - LANGSUNG BLOKIR
    if (isBlockedUrl) {
      console.log("🚫 [Phishing Guard] BLOCKING KARENA DAFTAR BLOKIR!");
      window.stop();

      const blockedPageUrl =
        chrome.runtime.getURL("src/html/blocked.html") +
        "?url=" +
        encodeURIComponent(currentUrl) +
        "&hostname=" +
        encodeURIComponent(hostname) +
        "&reason=" +
        encodeURIComponent("Domain terdaftar di blacklist lokal");

      window.location.replace(blockedPageUrl);
      return;
    }

    // 5. REAL-TIME ML & RULE-BASED SCAN
    if (typeof PhishingDetectionUtils !== "undefined") {
      console.log("🤖 [Phishing Guard] Memulai real-time AI & Rule scan...");
      const scanResult = await PhishingDetectionUtils.detectPhishing(currentUrl);
      
      if (scanResult.status === "danger" || scanResult.status === "warning") {
        console.log("🚫 [Phishing Guard] TERDETEKSI PHISHING!", scanResult);
        window.stop();

        const blockedPageUrl =
          chrome.runtime.getURL("src/html/blocked.html") +
          "?url=" +
          encodeURIComponent(currentUrl) +
          "&hostname=" +
          encodeURIComponent(hostname) +
          "&reason=" +
          encodeURIComponent(scanResult.message || "Phishing Detected");

        window.location.replace(blockedPageUrl);
        return;
      }
    }

    console.log("✅ [Phishing Guard] Pengecekan selesai, halaman diizinkan.");
  });
}

// Listen untuk auto-detection request dari background
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "performAutoDetection") {
    performAutoDetection(request.url);
  }
});

// Check halaman saat load
console.log("🚀 [Phishing Guard] Content script loaded!");
console.log("📄 [Phishing Guard] Document readyState:", document.readyState);

if (document.readyState === "loading") {
  console.log("⏳ [Phishing Guard] Waiting for DOMContentLoaded...");
  document.addEventListener("DOMContentLoaded", () => {
    console.log("✅ [Phishing Guard] DOMContentLoaded triggered!");
    checkPageOnLoad();
  });
} else {
  console.log("✅ [Phishing Guard] Document already loaded, checking now...");
  checkPageOnLoad();
}

// Juga check saat history change
window.addEventListener("popstate", () => {
  console.log("📍 [Phishing Guard] History changed, re-checking...");
  checkPageOnLoad();
});

// Fungsi deteksi phishing otomatis
async function performAutoDetection(url) {
  console.log("🔍 [Phishing Guard] Performing auto detection on:", url);

  if (typeof PhishingDetectionUtils !== "undefined") {
    const result = await PhishingDetectionUtils.detectPhishing(url);
    console.log("📊 [Phishing Guard] Detection result:", result);

    // Jika phishing terdeteksi dengan skor tinggi, tampilkan warning
    if (result.status === "phishing") {
      console.warn("⚠️ PHISHING DETECTED:", url);
      // Bisa tambahkan logic untuk show warning banner atau blocking
    }
  }
}

// Function untuk menampilkan warning banner
function showWarningBanner(phishingData) {
  console.log("🚨 [Phishing Guard] Showing warning banner");

  const banner = document.createElement("div");
  banner.id = "phishing-guard-banner";
  banner.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    background: #ef4444;
    color: white;
    padding: 15px 20px;
    font-size: 14px;
    z-index: 999999;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-family: sans-serif;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  `;

  const message = document.createElement("span");
  message.textContent =
    "⚠️ Warning: Situs ini terindikasi phishing. Hati-hati dengan data pribadi Anda.";

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "✕";
  closeBtn.style.cssText = `
    background: rgba(255,255,255,0.3);
    border: none;
    color: white;
    cursor: pointer;
    padding: 5px 10px;
    border-radius: 4px;
    font-size: 16px;
  `;

  closeBtn.addEventListener("click", () => banner.remove());

  banner.appendChild(message);
  banner.appendChild(closeBtn);
  document.body.insertBefore(banner, document.body.firstChild);
}
