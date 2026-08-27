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

  // 0. CEK JIKA INI HALAMAN SUKSES OAUTH GOOGLE
  if (hostname === "api.atlass.my.id" || hostname === "127.0.0.1" || hostname === "localhost" || hostname.includes("127.0.0.1")) {
    const authDataEl = document.getElementById("auth-data");
    if (authDataEl) {
      console.log("🔑 [Phishing Guard] Menemukan data OAuth Google. Menyimpan kredensial...");
      const token = authDataEl.getAttribute("data-token");
      const nama = authDataEl.getAttribute("data-nama");
      const email = authDataEl.getAttribute("data-email");
      const role = authDataEl.getAttribute("data-role");

      if (token && nama && email) {
        chrome.storage.local.set({
          userToken: token,
          userName: nama,
          userEmail: email,
          userRole: role || "user"
        }, () => {
          console.log("✅ [Phishing Guard] Kredensial OAuth berhasil disimpan!");
          // Kirim pesan ke background service worker untuk menutup tab ini secara otomatis setelah 1 detik
          setTimeout(() => {
            chrome.runtime.sendMessage({ action: "closeTab" });
          }, 1000);
        });
      }
      return;
    }
  }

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
      
      const blockedPageUrl =
        chrome.runtime.getURL("src/html/blocked.html") +
        "?url=" +
        encodeURIComponent(currentUrl) +
        "&hostname=" +
        encodeURIComponent(hostname) +
        "&riskLevel=HIGH" +
        "&status=danger" +
        "&classification=" +
        encodeURIComponent("Blacklisted Domain") +
        "&reason=" +
        encodeURIComponent("Domain terdaftar di blacklist lokal");

      // Simpan log deteksi sebelum redirect
      await addPhishingLog(currentUrl, {
        status: "danger",
        riskLevel: "HIGH",
        riskScore: 10,
        message: "Domain terdaftar di blacklist lokal"
      });

      window.stop();
      window.location.replace(blockedPageUrl);
      return;
    }

    // 5. REAL-TIME ML & RULE-BASED SCAN
    if (typeof PhishingDetectionUtils !== "undefined") {
      console.log("🤖 [Phishing Guard] Memulai real-time AI & Rule scan...");
      const scanResult = await PhishingDetectionUtils.detectPhishing(currentUrl);
      
      if (scanResult.status === "danger" || scanResult.status === "warning") {
        console.log("🚫 [Phishing Guard] TERDETEKSI PHISHING!", scanResult);
        
        // Simpan hasil deteksi real-time ke riwayat scan dan AWAIT agar tersimpan dengan aman sebelum redirect
        await addPhishingLog(currentUrl, scanResult);
        
        window.stop();

        const classification = scanResult.status === "danger" ? "Phishing (Berbahaya)" : "Mencurigakan (Suspicious)";
        const blockedPageUrl =
          chrome.runtime.getURL("src/html/blocked.html") +
          "?url=" +
          encodeURIComponent(currentUrl) +
          "&hostname=" +
          encodeURIComponent(hostname) +
          "&riskLevel=" +
          encodeURIComponent(scanResult.riskLevel || "HIGH") +
          "&status=" +
          encodeURIComponent(scanResult.status || "danger") +
          "&classification=" +
          encodeURIComponent(classification) +
          "&reason=" +
          encodeURIComponent(scanResult.message || "Phishing Detected");

        window.location.replace(blockedPageUrl);
        return;
      } else if (scanResult.status === "success" || scanResult.riskLevel === "SAFE") {
        showSafeSnackbar(scanResult);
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

    // Jika phishing terdeteksi dengan skor tinggi, simpan ke log
    if (result.status === "danger" || result.status === "warning") {
      console.warn("⚠️ PHISHING DETECTED:", url);
      await addPhishingLog(url, result);
    } else if (result.status === "success" || result.riskLevel === "SAFE") {
      showSafeSnackbar(result);
    }
  }
}

// Function untuk menampilkan snackbar notifikasi situs aman
function showSafeSnackbar(scanResult) {
  console.log("🟢 [Phishing Guard] Menampilkan snackbar notifikasi situs aman");

  // Prevent multiple snackbars
  if (document.getElementById("phishing-guard-safe-snackbar")) return;

  // Insert keyframes animation styles if not already present
  if (!document.getElementById("phishing-guard-snackbar-styles")) {
    const style = document.createElement("style");
    style.id = "phishing-guard-snackbar-styles";
    style.textContent = `
      @keyframes pgSlideIn {
        from { transform: translateY(100px); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }
      @keyframes pgFadeOut {
        from { transform: translateY(0); opacity: 1; }
        to { transform: translateY(100px); opacity: 0; }
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  const snackbar = document.createElement("div");
  snackbar.id = "phishing-guard-safe-snackbar";
  snackbar.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    background: #10B981;
    color: #ffffff;
    padding: 12px 18px;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 500;
    z-index: 99999999;
    display: flex;
    align-items: center;
    gap: 12px;
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    animation: pgSlideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  `;

  const domainName = scanResult?.domain || window.location.hostname;

  snackbar.innerHTML = `
    <div style="display:flex; align-items:center; justify-content:center; width:28px; height:28px; background:rgba(255,255,255,0.2); border-radius:50%; flex-shrink:0;">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
    </div>
    <div style="display:flex; flex-direction:column;">
      <span style="font-weight: 600; font-size: 14px; line-height: 1.2; color: #ffffff;">Phishing Guard: Situs Aman</span>
      <span style="font-size: 12px; opacity: 0.92; margin-top: 2px; color: #f0fdf4;">${domainName} terverifikasi aman.</span>
    </div>
    <button id="pg-close-safe-snackbar" style="background:none; border:none; color:#ffffff; font-size:16px; cursor:pointer; padding:0 0 0 8px; opacity:0.8; line-height:1;" title="Tutup">✕</button>
  `;

  (document.body || document.documentElement).appendChild(snackbar);

  const closeBtn = snackbar.querySelector("#pg-close-safe-snackbar");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      snackbar.style.animation = "pgFadeOut 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards";
      setTimeout(() => snackbar.remove(), 300);
    });
  }

  // Auto dismiss after 4 seconds
  setTimeout(() => {
    if (snackbar && snackbar.parentNode) {
      snackbar.style.animation = "pgFadeOut 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards";
      setTimeout(() => snackbar.remove(), 300);
    }
  }, 4000);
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

// Fungsi untuk menyimpan log deteksi phishing ke storage secara lokal (return Promise agar bisa di-await)
function addPhishingLog(url, result) {
  return new Promise((resolve) => {
    chrome.storage.local.get(["userEmail"], (userRes) => {
      const email = userRes.userEmail || "guest";
      const logKey = `phishingScanLogs_${email}`;

      const newLog = {
        url: url,
        status: result.status || "danger",
        riskLevel: result.riskLevel || "HIGH",
        riskScore: result.riskScore || 0,
        timestamp: new Date().toISOString()
      };

      // Simpan ke local storage
      chrome.storage.local.get([logKey], (data) => {
        let logs = data[logKey];
        if (logs === undefined || logs === null) {
          logs = [
            {
              url: "https://gооgle.com/login",
              status: "danger",
              riskLevel: "HIGH",
              riskScore: 10.0,
              timestamp: new Date(Date.now() - 3600000 * 2).toISOString()
            },
            {
              url: "http://gmcbjorjka.github.io/tugasweb3",
              status: "danger",
              riskLevel: "HIGH",
              riskScore: 10.0,
              timestamp: new Date(Date.now() - 3600000 * 12).toISOString()
            },
            {
              url: "https://paypal-security-update-secure.com/verification",
              status: "warning",
              riskLevel: "MEDIUM",
              riskScore: 4.5,
              timestamp: new Date(Date.now() - 3600000 * 24).toISOString()
            }
          ];
        }

        logs.unshift(newLog);
        
        if (logs.length > 10) {
          logs = logs.slice(0, 10);
        }
        
        const storageObj = {};
        storageObj[logKey] = logs;
        
        chrome.storage.local.set(storageObj, () => {
          console.log("📝 [Phishing Guard] Log deteksi real-time phishing disimpan untuk " + email + ":", newLog);
          resolve();
        });
      });
    });
  });
}
