// Report Controller
var BACKEND_URL = (typeof window !== "undefined" && window.BACKEND_URL) ? window.BACKEND_URL : "https://api.atlass.my.id";

class ReportController {
  constructor() {
    this.elements = {
      reportForm: document.getElementById("reportForm"),
      suspiciousUrl: document.getElementById("suspiciousUrl"),
      reason: document.getElementById("reason"),
      description: document.getElementById("description"),
      email: document.getElementById("email"),
      agreement: document.getElementById("agreement"),
      charCount: document.getElementById("charCount"),
      successMessage: document.getElementById("successMessage"),
      errorMessage: document.getElementById("errorMessage"),
      errorText: document.getElementById("errorText"),
      reportModal: document.getElementById("reportModal"),
      reportCloseBtn: document.getElementById("reportCloseBtn"),
    };

    this.init();
  }

  init() {
    // Form event listeners
    if (this.elements.reportForm) {
      this.elements.reportForm.addEventListener("submit", (e) =>
        this.handleSubmit(e),
      );
    }
    if (this.elements.description) {
      this.elements.description.addEventListener("input", (e) =>
        this.updateCharCount(e),
      );
    }
    if (this.elements.reportCloseBtn) {
      this.elements.reportCloseBtn.addEventListener("click", () =>
        this.closeModal(),
      );
    }
    const retryBtn = document.getElementById("retryBtn");
    if (retryBtn) {
      retryBtn.addEventListener("click", () => location.reload());
    }

    const backBtn = document.getElementById("backBtn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get("url")) {
          window.location.href = "cyrillic.html";
        } else {
          window.location.href = "popup.html";
        }
      });
    }

    // Listen for modal opening to pre-fill email dynamically if they log in after popup loads
    const reportOpenBtn = document.getElementById("reportOpenBtn");
    if (reportOpenBtn) {
      reportOpenBtn.addEventListener("click", () => this.prefillUserData());
    }
    const menuReportBtn = document.getElementById("menuReportBtn");
    if (menuReportBtn) {
      menuReportBtn.addEventListener("click", () => this.prefillUserData());
    }

    // Try to get current URL
    this.getCurrentUrl();

    // Initial pre-fill
    this.prefillUserData();

    // Load dynamic app configuration
    this.loadConfig();
  }

  prefillUserData() {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(["userEmail"], (result) => {
        if (result.userEmail && this.elements.email) {
          this.elements.email.value = result.userEmail;
          this.elements.email.disabled = true;
        }
      });
    }
  }

  getCurrentUrl() {
    // Check for url parameter in query string first (e.g. redirected from Cyrillic analysis)
    const urlParams = new URLSearchParams(window.location.search);
    const urlParam = urlParams.get('url');
    if (urlParam) {
      this.elements.suspiciousUrl.value = decodeURIComponent(urlParam);
      // Select the reason as phishing by default
      if (this.elements.reason) {
        this.elements.reason.value = "phishing";
      }
      return;
    }

    // Try to get from chrome.tabs API
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0] && tabs[0].url) {
          this.elements.suspiciousUrl.value = tabs[0].url;
        }
      });
    }
  }

  updateCharCount(e) {
    const count = e.target.value.length;
    this.elements.charCount.textContent = count;
  }

  async handleSubmit(e) {
    e.preventDefault();

    // Validate form
    if (!this.validateForm()) {
      return;
    }

    // Disable submit button
    const submitBtn = this.elements.reportForm.querySelector(
      "button[type='submit']",
    );
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="loading"></span>';

    try {
      // Prepare report data
      const reportData = {
        url: this.elements.suspiciousUrl.value.trim(),
        reason: this.elements.reason.value,
        description: this.elements.description.value.trim(),
        email: this.elements.email.value.trim(),
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
      };

      // Send report to backend
      try {
        const response = await fetch(`${BACKEND_URL}/report/submit`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(reportData),
        });
        const result = await response.json();
        if (!result.success) {
          throw new Error(result.message || "Server error");
        }
      } catch (apiError) {
        console.error("Failed to sync report with backend server:", apiError);
        // We will continue so that it is still saved locally
      }

      // Save report to local storage
      await this.saveReport(reportData);

      // Show success message
      this.showSuccessMessage();

      // Reset form
      this.elements.reportForm.reset();
      this.elements.charCount.textContent = "0";

      // Auto close modal after 2 seconds
      setTimeout(() => {
        this.closeModal();
      }, 2000);
    } catch (error) {
      console.error("Error submitting report:", error);
      this.showErrorMessage("Gagal mengirim laporan. Silakan coba lagi nanti.");
    } finally {
      // Re-enable submit button
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;
    }
  }

  validateForm() {
    const url = this.elements.suspiciousUrl.value.trim();
    const reason = this.elements.reason.value;
    const agreement = this.elements.agreement.checked;

    // Check URL
    if (!url) {
      this.showErrorMessage("Silakan masukkan URL yang ingin dilaporkan.");
      return false;
    }

    // Validate URL format
    try {
      new URL(url);
    } catch {
      this.showErrorMessage(
        "URL tidak valid. Silakan masukkan URL yang benar.",
      );
      return false;
    }

    // Check reason
    if (!reason) {
      this.showErrorMessage("Silakan pilih alasan pelaporan.");
      return false;
    }

    // Check agreement
    if (!agreement) {
      this.showErrorMessage("Silakan setujui penggunaan data Anda.");
      return false;
    }

    return true;
  }

  async saveReport(reportData) {
    // Get existing reports from storage
    return new Promise((resolve, reject) => {
      chrome.storage.local.get("phishingReports", (result) => {
        try {
          let reports = result.phishingReports || [];
          reports.push(reportData);

          // Keep only last 1000 reports
          if (reports.length > 1000) {
            reports = reports.slice(-1000);
          }

          // Save to storage
          chrome.storage.local.set({ phishingReports: reports }, () => {
            if (chrome.runtime.lastError) {
              reject(chrome.runtime.lastError);
            } else {
              resolve();
            }
          });
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  showSuccessMessage() {
    this.elements.reportForm.style.display = "none";
    this.elements.successMessage.style.display = "block";
  }

  closeModal() {
    // Reset success message
    this.elements.reportForm.style.display = "flex";
    this.elements.successMessage.style.display = "none";
    this.elements.errorMessage.style.display = "none";

    // Close modal (trigger popup controller)
    if (window.popupController && window.popupController.closeReportModal) {
      window.popupController.closeReportModal();
    }
  }

  showErrorMessage(message) {
    this.elements.errorText.textContent = message;
    this.elements.errorMessage.style.display = "block";
    setTimeout(() => {
      this.elements.errorMessage.style.display = "none";
    }, 5000);
  }

  loadConfig() {
    chrome.storage.local.get(["extensionConfig"], (result) => {
      if (result.extensionConfig) {
        const config = result.extensionConfig;
        if (config.app_logo_url) {
          const logos = document.querySelectorAll(".logo-img");
          logos.forEach(img => {
            img.src = config.app_logo_url;
          });
        }
        if (config.app_name) {
          document.title = `Lapor Link Phishing – ${config.app_name}`;
        }
      }
    });
  }
}

// Initialize report controller when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  new ReportController();
});
