// Report Controller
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
    this.elements.reportForm.addEventListener("submit", (e) =>
      this.handleSubmit(e),
    );
    this.elements.description.addEventListener("input", (e) =>
      this.updateCharCount(e),
    );
    this.elements.reportCloseBtn.addEventListener("click", () =>
      this.closeModal(),
    );
    const retryBtn = document.getElementById("retryBtn");
    if (retryBtn) {
      retryBtn.addEventListener("click", () => location.reload());
    }

    // Try to get current URL
    this.getCurrentUrl();
  }

  getCurrentUrl() {
    // Try to get from chrome.tabs API
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].url) {
        this.elements.suspiciousUrl.value = tabs[0].url;
      }
    });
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

      // Save report to storage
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
}

// Initialize report controller when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  new ReportController();
});
