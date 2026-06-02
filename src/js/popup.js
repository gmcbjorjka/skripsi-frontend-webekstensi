// Popup Controller
class PopupController {
  constructor() {
    this.elements = {
      lightIndicator: document.getElementById("lightIndicator"),
      statusText: document.getElementById("statusText"),
      statusSubtext: document.getElementById("statusSubtext"),
      toggleButton: document.getElementById("toggleButton"),
      scanButton: document.getElementById("scanButton"),
      resultContainer: document.getElementById("resultContainer"),
      reportOpenBtn: document.getElementById("reportOpenBtn"),
      reportCloseBtn: document.getElementById("reportCloseBtn"),
      mainPopup: document.getElementById("mainPopup"),
      reportModal: document.getElementById("reportModal"),
      cyrillicOpenBtn: document.getElementById("cyrillicOpenBtn"),
    };

    this.isExpanded = false;
    this.init();
  }

  init() {
    // Subscribe to state changes
    stateManager.subscribe((state) => this.updateUI(state));

    // Event listeners
    this.elements.toggleButton.addEventListener("click", () =>
      this.handleToggle(),
    );
    this.elements.scanButton.addEventListener("click", () => this.handleScan());
    this.elements.reportOpenBtn.addEventListener("click", () =>
      this.openReportModal(),
    );
    if (this.elements.reportCloseBtn) {
      this.elements.reportCloseBtn.addEventListener("click", () =>
        this.closeReportModal(),
      );
    }
    
    if (this.elements.cyrillicOpenBtn) {
      this.elements.cyrillicOpenBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const url = chrome.runtime.getURL("src/html/cyrillic.html");
        window.location.href = url;
      });
    }

    // Initial UI update
    this.updateUI(stateManager.getState());
  }

  openReportModal() {
    this.elements.mainPopup.style.display = "none";
    this.elements.reportModal.style.display = "flex";
  }

  closeReportModal() {
    this.elements.reportModal.style.display = "none";
    this.elements.mainPopup.style.display = "block";
  }

  updateUI(state) {
    // Update light indicator
    const lightIndicator = this.elements.lightIndicator;

    if (!state.isEnabled) {
      // When disabled - always hide and clear results
      lightIndicator.classList.remove("active");
      lightIndicator.classList.add("inactive");
      this.elements.statusText.textContent = "Deteksi Nonaktif";
      this.elements.statusSubtext.textContent =
        "Klik tombol untuk mengaktifkan";
      this.elements.scanButton.disabled = true;

      // Force hide and clear results
      this.elements.resultContainer.style.display = "none";
      this.elements.resultContainer.innerHTML = "";
      document.body.classList.remove("expanded");
      this.isExpanded = false;
      this.elements.scanButton.textContent = "Scan URL Saat Ini";
    } else {
      // When enabled
      lightIndicator.classList.remove("inactive");
      lightIndicator.classList.add("active");
      this.elements.statusText.textContent = "Deteksi Aktif";
      this.elements.statusSubtext.textContent =
        "Extension siap melindungi Anda";
      this.elements.scanButton.disabled = false;

      // Don't automatically show results - user must click Scan button
    }
  }

  handleToggle() {
    const newState = stateManager.toggleEnabled();

    // If turning OFF, clear results immediately
    if (!newState) {
      this.elements.resultContainer.style.display = "none";
      this.elements.resultContainer.innerHTML = "";
      document.body.classList.remove("expanded");
      this.isExpanded = false;
    }

    console.log("Extension", newState ? "activated" : "deactivated");
  }

  handleScan() {
    if (!stateManager.getState().isEnabled) {
      alert("Silakan aktifkan deteksi terlebih dahulu!");
      return;
    }

    // Toggle expanded state
    this.isExpanded = !this.isExpanded;
    const body = document.body;

    if (this.isExpanded) {
      body.classList.add("expanded");
      this.elements.scanButton.disabled = true;
      this.elements.scanButton.innerHTML = '<span class="loading"></span>';
    } else {
      body.classList.remove("expanded");
      this.elements.resultContainer.style.display = "none";
      this.elements.scanButton.disabled = false;
      this.elements.scanButton.textContent = "Scan URL Saat Ini";
      return;
    }

    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const url = tabs[0].url;
      const result = await this.detectPhishing(url);

      stateManager.setDetectionResult(result, url);

      setTimeout(() => {
        this.elements.scanButton.disabled = false;
        this.elements.scanButton.textContent = "Scan URL Saat Ini";
      }, 1500);
    });
  }

  async detectPhishing(url) {
    // Gunakan utility untuk deteksi yang lebih akurat
    return await PhishingDetectionUtils.detectPhishing(url);
  }

  displayResult(result, url) {
    const riskColor = PhishingDetectionUtils.getRiskColor(result.status);

    let html = `
      <h3>📊 Hasil Analisa</h3>
      <div class="result-item" style="border-left-color: ${riskColor};">
        <strong style="color: ${riskColor};">${result.message}</strong>
      </div>
      <div class="result-item">
        <strong>Risk Level:</strong> <span style="color: ${riskColor}; font-weight: bold;">${result.riskLevel}</span>
      </div>
      <div class="result-item">
        <strong>Score:</strong> ${result.riskScore.toFixed(1)}/10
      </div>
      <div class="result-item">
        <strong>Domain:</strong> ${result.domain || "N/A"}
      </div>
    `;

    // Cyrillic Detail Section
    if (result.cyrillicChars && result.cyrillicChars.length > 0) {
      html += `
        <div class="result-item" style="background: rgba(239, 68, 68, 0.1); border-left-color: #ef4444;">
          <strong>🚨 Homoglyph Terdeteksi:</strong>
          <div style="margin-top: 8px; font-size: 11px;">
            <table style="width: 100%; border-collapse: collapse;">
              <thead>
                <tr style="text-align: left; border-bottom: 1px solid rgba(239, 68, 68, 0.2);">
                  <th style="padding: 4px;">Cyrillic</th>
                  <th style="padding: 4px;">Latin</th>
                  <th style="padding: 4px;">Unicode</th>
                </tr>
              </thead>
              <tbody>
      `;
      
      result.cyrillicChars.forEach(c => {
        html += `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
            <td style="padding: 4px; font-family: monospace; color: #fca5a5; font-size: 14px;">${c.char}</td>
            <td style="padding: 4px; font-family: monospace; color: #6ee7b7; font-size: 14px;">${c.latin}</td>
            <td style="padding: 4px; font-size: 10px; color: #94a3b8;">${c.code}</td>
          </tr>
        `;
      });

      html += `
              </tbody>
            </table>
            <p style="margin-top: 8px; color: #fca5a5; font-style: italic;">
              Hati-hati! Karakter di atas terlihat seperti huruf Latin tapi sebenarnya Cyrillic.
            </p>
          </div>
        </div>
      `;
    }

    if (result.details && result.details.length > 0) {
      html +=
        '<div class="result-item"><strong>Detail:</strong><ul style="margin: 8px 0; padding-left: 20px;">';
      result.details.forEach((detail) => {
        html += `<li style="font-size: 12px; margin: 4px 0;">${detail}</li>`;
      });

      // Tambahkan info Punycode jika ada
      if (result.domain.includes("xn--")) {
        try {
          // Kita tidak punya library punycode di FE, tapi kita bisa beri hint
          // atau menyarankan user ke Cyrillic Decoder untuk detail lebih lanjut
          html += `<li style="font-size: 12px; margin: 4px 0; color: #38bdf8;">💡 Gunakan <strong>Cyrillic Decoder</strong> untuk melihat karakter asli dari Punycode ini.</li>`;
        } catch(e) {}
      }
      
      html += "</ul></div>";
    }

    html += `<div class="result-item" style="background: rgba(56, 189, 248, 0.1); border-left-color: #38bdf8;">
      <strong>URL:</strong> <span style="word-break: break-all; font-family: monospace; font-size: 11px;">${url}</span>
    </div>`;

    this.elements.resultContainer.innerHTML = html;
    this.elements.resultContainer.style.display = "block";
  }
}

// Initialize popup when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  window.popupController = new PopupController();
});
