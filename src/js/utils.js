if (typeof window !== "undefined") {
  window.BACKEND_URL = window.BACKEND_URL || "https://api.atlass.my.id";
}

// Utils untuk phishing detection
class PhishingDetectionUtils {
  // Database keyword mencurigakan
  static SUSPICIOUS_KEYWORDS = [
    "login",
    "verify",
    "confirm",
    "update",
    "urgent",
    "account",
    "security",
    "suspended",
    "expire",
    "action",
    "authenticate",
    "authorization",
    "payment",
    "paypal",
    "amazon",
    "ebay",
    "apple",
    "google",
    "microsoft",
    "facebook",
    "instagram",
    "twitter",
    "whatsapp",
    "reset",
    "password",
    "credential",
    "validate",
  ];

  // List domain trusted
  static TRUSTED_DOMAINS = [
    "google.com",
    "google.co.id",
    "gmail.com",
    "microsoft.com",
    "github.com",
    "stackoverflow.com",
    "wikipedia.org",
    "mozilla.org",
    "chrome.google.com",
    "localhost",
    "127.0.0.1",
    "api.atlass.my.id",
    "bing.com",
    "yahoo.com",
    "duckduckgo.com",
    "baidu.com",
    "yandex.com"
  ];

  /**
   * Deteksi phishing dari URL
   * @param {string} url - URL untuk dianalisa
   * @returns {object} - Hasil deteksi { status, message, details, riskLevel }
   */
  static async detectPhishing(url) {
    try {
      // Check maintenance mode from local storage cache
      const config = await new Promise((resolve) => {
        chrome.storage.local.get(["extensionConfig"], (result) => {
          resolve(result.extensionConfig);
        });
      });
      
      if (config && config.maintenance_mode) {
        return {
          status: "success",
          message: "⚙️ PEMELIHARAAN SISTEM",
          riskLevel: "MAINTENANCE",
          riskScore: 0,
          details: ["Server sedang dalam pemeliharaan berkala. Pemindaian otomatis dinonaktifkan sementara."],
          url: this.truncateUrl(url),
          domain: new URL(url).hostname,
          protocol: new URL(url).protocol.replace(":", ""),
          cyrillicChars: []
        };
      }

      const urlObj = new URL(url);
      const host = urlObj.hostname.toLowerCase();
      const pathname = urlObj.pathname.toLowerCase();
      const search = urlObj.search.toLowerCase();
      const protocol = urlObj.protocol;

      // 0. Cek jika domain terdaftar dalam TRUSTED_DOMAINS
      const isTrusted = this.TRUSTED_DOMAINS.some(domain => 
        host === domain || host.endsWith("." + domain)
      );

      if (isTrusted) {
        return {
          status: "success",
          message: "✅ AMAN",
          riskLevel: "SAFE",
          riskScore: 0,
          details: ["Domain ini terdaftar dalam daftar terpercaya (Trusted Domain)"],
          url: this.truncateUrl(url),
          domain: host,
          protocol: protocol.replace(":", ""),
          cyrillicChars: []
        };
      }


      let riskScore = 0;
      const risks = [];
      const cyrillicChars = this.checkCyrillic(url);

      // 1. Check HTTPS
      if (protocol !== "https:") {
        riskScore += 2;
        risks.push("URL tidak menggunakan HTTPS (tidak aman)");
      }

      // 2. Check suspicious keywords
      const fullUrl = url.toLowerCase();
      const foundKeywords = this.SUSPICIOUS_KEYWORDS.filter((keyword) =>
        fullUrl.includes(keyword),
      );

      if (foundKeywords.length > 0) {
        riskScore += foundKeywords.length * 1.5;
        risks.push(
          `Ditemukan ${foundKeywords.length} keyword mencurigakan: ${foundKeywords.join(", ")}`,
        );
      }

      // 3. Check homograph attack (similar domain)
      if (this.isHomographAttack(host)) {
        riskScore += 3;
        risks.push(
          "Domain terlihat mirip dengan situs populer (kemungkinan homograph attack)",
        );
      }

      // 4. Check Cyrillic (Homoglyph)
      if (cyrillicChars.length > 0) {
        riskScore += 10; // Langsung berikan skor maksimal untuk memicu status Phishing
        risks.push(
          `🚨 PHISHING TERDETEKSI: Ditemukan ${cyrillicChars.length} karakter Cyrillic menyamar sebagai Latin (Serangan Homoglyph)!`,
        );
      }

      // 5. Check Punycode (IDN)
      if (host.includes("xn--")) {
        riskScore += 10; // Beri skor maksimal karena browser mengubah Cyrillic menjadi Punycode secara otomatis
        risks.push(
          "🚨 PHISHING TERDETEKSI: URL menggunakan Punycode (IDN). Ini adalah hasil konversi otomatis browser dari karakter asing (seperti Cyrillic) yang mencoba menyamarkan domain palsu!",
        );
      }

      // 6. Check IP address
      if (this.isIPAddress(host)) {
        riskScore += 2;
        risks.push("URL menggunakan IP address alih-alih domain name");
      }

      // 6. Check URL length
      if (url.length > 100) {
        riskScore += 1;
        risks.push("URL sangat panjang (karakteristik phishing)");
      }

      // 7. Check subdomain
      const subdomainCount = host.split(".").length;
      if (subdomainCount > 4) {
        riskScore += 1;
        risks.push("URL memiliki banyak subdomain (mencurigakan)");
      }
      
      // 8. ML Model Prediction via Backend API (via background.js to bypass CORS/Mixed Content)
      try {
        const apiResult = await new Promise((resolve, reject) => {
          chrome.runtime.sendMessage({ action: "scanUrl", url: url }, (response) => {
            if (chrome.runtime.lastError) {
              reject(chrome.runtime.lastError);
            } else {
              resolve(response);
            }
          });
        });

        if (apiResult && apiResult.success && apiResult.data) {
          const mlResult = apiResult.data.result;
          const mlConfidence = apiResult.data.confidence;
          
          if (mlResult === "Phishing") {
            riskScore += 5; // Tinggi karena ML mendeteksi phishing
            risks.push(`🤖 AI Scanner mendeteksi URL ini sebagai Phishing (Confidence: ${(mlConfidence*100).toFixed(1)}%)`);
          } else {
            // Jika ML bilang Safe tapi rules bilang berbahaya, kita biarkan riskScore dari rules.
            // Jika ML bilang Safe dan rules tidak masalah, maka aman.
            risks.push(`🤖 AI Scanner menganggap URL ini aman (Confidence: ${(mlConfidence*100).toFixed(1)}%)`);
          }
        }
      } catch (apiError) {
        console.warn("⚠️ Gagal menghubungi ML Backend API via Background:", apiError);
        risks.push("⚠️ Backend AI Scanner tidak dapat diakses.");
      }

      // Determine risk level
      let status, message, riskLevel;

      if (riskScore >= 5) {
        status = "danger";
        message = "🚨 PHISHING TERDETEKSI";
        riskLevel = "HIGH";
      } else if (riskScore >= 3) {
        status = "warning";
        message = "⚠️ PERINGATAN";
        riskLevel = "MEDIUM";
      } else if (riskScore >= 1) {
        status = "caution";
        message = "⚠️ HATI-HATI";
        riskLevel = "LOW";
      } else {
        status = "success";
        message = "✅ AMAN";
        riskLevel = "SAFE";
      }

      return {
        status,
        message,
        riskLevel,
        riskScore,
        details: risks.length > 0 ? risks : ["URL terlihat aman"],
        url: this.truncateUrl(url),
        domain: host,
        protocol: protocol.replace(":", ""),
        cyrillicChars: cyrillicChars, // Include detected cyrillic chars
      };
    } catch (error) {
      return {
        status: "error",
        message: "❌ ERROR",
        riskLevel: "UNKNOWN",
        riskScore: 0,
        details: ["Gagal menganalisa URL"],
        error: error.message,
      };
    }
  }

  /**
   * Check for Cyrillic characters in string
   */
  static checkCyrillic(text) {
    const results = [];
    const CYRILLIC_MAP = {
      // Huruf kecil
      'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'і': 'i',
      'ѕ': 's', 'ј': 'j', 'ԁ': 'd', 'ԛ': 'q', 'ԝ': 'w', 'у': 'y', 'ь': 'b',
      'п': 'n', 'г': 'r',
      // Huruf besar
      'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O',
      'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', 'І': 'I', 'Ѕ': 'S', 'Ј': 'J',
      'Ԁ': 'D'
    };

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const code = char.charCodeAt(0);
      // Cyrillic range: 0x0400–0x04FF and 0x0500–0x052F
      if ((code >= 0x0400 && code <= 0x04FF) || (code >= 0x0500 && code <= 0x052F)) {
        results.push({
          char: char,
          index: i,
          code: `U+${code.toString(16).toUpperCase().padStart(4, '0')}`,
          latin: CYRILLIC_MAP[char] || "?"
        });
      }
    }
    return results;
  }

  /**
   * Check homograph attack (similar domain)
   */
  static isHomographAttack(domain) {
    // List popular domain yang sering di-spoof
    const popularDomains = [
      "google",
      "facebook",
      "amazon",
      "apple",
      "microsoft",
      "paypal",
      "ebay",
      "instagram",
      "twitter",
      "whatsapp",
      "github",
      "netflix",
      "spotify",
    ];

    for (let popular of popularDomains) {
      // Check jika domain mengandung tapi bukan domain resmi
      if (domain.includes(popular)) {
        const mainDomain = domain.split(".")[0];
        if (mainDomain !== popular && !domain.endsWith(`${popular}.com`)) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Check jika URL adalah IP address
   */
  static isIPAddress(host) {
    const ipPattern = /^(\d{1,3}\.){3}\d{1,3}$/;
    return ipPattern.test(host);
  }

  /**
   * Truncate URL untuk display
   */
  static truncateUrl(url, length = 50) {
    if (url.length <= length) return url;
    return url.substring(0, length) + "...";
  }

  /**
   * Get risk color untuk UI
   */
  static getRiskColor(status) {
    const colors = {
      danger: "#ef4444", // Red
      warning: "#f97316", // Orange
      caution: "#eab308", // Yellow
      success: "#10b981", // Green
      error: "#6b7280", // Gray
    };
    return colors[status] || colors["error"];
  }

  /**
   * Get risk description
   */
  static getRiskDescription(riskLevel) {
    const descriptions = {
      HIGH: "SEGERA HENTIKAN! Website ini sangat mencurigakan",
      MEDIUM: "Berhati-hatilah, ada beberapa tanda phishing",
      LOW: "Ada beberapa hal yang perlu diperhatikan",
      SAFE: "Website terlihat aman untuk dikunjungi",
      UNKNOWN: "Tidak dapat menganalisa URL",
    };
    return descriptions[riskLevel] || descriptions["UNKNOWN"];
  }
}

// Theme Manager untuk Extension (Persist via chrome.storage.local & localStorage)
function initThemeManager() {
  // Bind all theme-btn buttons (main, report, cyrillic)
  const themeBtns = document.querySelectorAll(".theme-btn");

  const applyTheme = (theme) => {
    if (theme === "light") {
      document.body.classList.add("light-theme");
      themeBtns.forEach(btn => {
        btn.innerHTML = "<span>🌙</span>";
        btn.title = "Ubah ke Mode Gelap";
      });
    } else {
      document.body.classList.remove("light-theme");
      themeBtns.forEach(btn => {
        btn.innerHTML = "<span>☀️</span>";
        btn.title = "Ubah ke Mode Terang";
      });
    }
  };

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(["extensionTheme"], (result) => {
      applyTheme(result.extensionTheme || "dark");
    });
  } else {
    applyTheme(localStorage.getItem("extensionTheme") || "dark");
  }

  themeBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const isLight = document.body.classList.contains("light-theme");
      const newTheme = isLight ? "dark" : "light";
      applyTheme(newTheme);

      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ extensionTheme: newTheme });
      } else {
        localStorage.setItem("extensionTheme", newTheme);
      }
    });
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initThemeManager);
  } else {
    initThemeManager();
  }
}

// Export untuk digunakan di komponen lain
if (typeof module !== "undefined" && module.exports) {
  module.exports = PhishingDetectionUtils;
}
