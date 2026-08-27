/**
 * cyrillic.js
 * Controller halaman Cyrillic Decoder – Browser Extension
 * Berkomunikasi dengan backend Flask di /cyrillic/analyze
 */

var BACKEND_URL = (typeof window !== "undefined" && window.BACKEND_URL) ? window.BACKEND_URL : "https://api.atlass.my.id";

class CyrillicDecoder {
  constructor() {
    // Elemen DOM
    this.inputTA          = document.getElementById('cyrillicInput');
    this.outputTA         = document.getElementById('cyrillicOutput');
    this.analyzeBtn       = document.getElementById('analyzeBtn');
    this.analyzeBtnText   = document.getElementById('analyzeBtnText');
    this.analyzeBtnLoader = document.getElementById('analyzeBtnLoader');
    this.clearInputBtn    = document.getElementById('clearInputBtn');
    this.copyOutputBtn    = document.getElementById('copyOutputBtn');
    this.punycodeOutput   = document.getElementById('punycodeOutput');
    this.copyPunycodeBtn  = document.getElementById('copyPunycodeBtn');
    this.pasteUrlBtn      = document.getElementById('pasteUrlBtn');
    this.backBtn          = document.getElementById('cyrillicBackBtn') || document.getElementById('backBtn');
    this.outputHint       = document.getElementById('outputHint');
    this.resultPanel      = document.getElementById('cyrillicResultPanel') || document.getElementById('resultPanel');
    this.statusBadge      = document.getElementById('cyrillicStatusBadge') || document.getElementById('statusBadge');
    this.charTableWrap    = document.getElementById('charTableWrap');
    this.charTableBody    = document.getElementById('charTableBody');
    this.cyrillicCount    = document.getElementById('cyrillicCount');
    this.allCharsDetails  = document.getElementById('allCharsDetails');
    this.charPills        = document.getElementById('charPills');
    this.totalCount       = document.getElementById('totalCount');
    this.errorPanel       = document.getElementById('cyrillicErrorPanel') || document.getElementById('errorPanel');
    this.errorText        = document.getElementById('cyrillicErrorText') || document.getElementById('errorText');
    this.punycodeWrap     = document.getElementById('punycodeWrap');
    this.punycodeDecoded  = document.getElementById('punycodeDecoded');
    this.laporBtn         = document.getElementById('laporCyrillicBtn');

    // Pastikan semua elemen kritikal ada
    if (!this.inputTA || !this.analyzeBtn) {
      console.error('CyrillicDecoder: Missing critical DOM elements');
      return;
    }

    this._bindEvents();
    this._loadConfig();
  }

  _bindEvents() {
    if (this.analyzeBtn) this.analyzeBtn.addEventListener('click', () => this._analyze());
    if (this.clearInputBtn) this.clearInputBtn.addEventListener('click', () => this._clearInput());
    if (this.copyOutputBtn)    this.copyOutputBtn.addEventListener('click', () => this._copyOutput());
    if (this.copyPunycodeBtn) {
      this.copyPunycodeBtn.addEventListener('click', () => this._copyToClipboard(this.punycodeOutput.value, this.copyPunycodeBtn));
    }
    if (this.pasteUrlBtn) this.pasteUrlBtn.addEventListener('click', () => this._pasteActiveTab());
    if (this.backBtn) this.backBtn.addEventListener('click', () => this._goBack());

    // Analisis otomatis saat user berhenti mengetik (debounce 600ms)
    let debounceTimer;
    if (this.inputTA) {
      this.inputTA.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          if (this.inputTA.value.trim().length > 0) {
            this._analyze();
          } else {
            this._reset();
          }
        }, 600);
      });

      // Enter di textarea tidak analisis (biar multiline tetap bisa)
      this.inputTA.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.ctrlKey) {
          e.preventDefault();
          this._analyze();
        }
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Navigasi                                                             */
  /* ------------------------------------------------------------------ */

  _goBack() {
    if (window.popupController && typeof window.popupController.showView === 'function') {
      window.popupController.showView("main");
    } else {
      window.location.href = chrome.runtime.getURL("src/html/popup.html");
    }
  }

  /* ------------------------------------------------------------------ */
  /* Helper UI                                                            */
  /* ------------------------------------------------------------------ */

  _setLoading(on) {
    this.analyzeBtn.disabled = on;
    this.analyzeBtnText.style.display  = on ? 'none' : 'inline';
    this.analyzeBtnLoader.style.display = on ? 'inline-block' : 'none';
  }

  _reset() {
    this.outputTA.value = '';
    if (this.punycodeOutput) this.punycodeOutput.value = '';
    this.outputHint.textContent = '—';
    this.resultPanel.style.display = 'none';
    this.errorPanel.style.display = 'none';
    this.statusBadge.innerHTML = '';
    this.statusBadge.className = 'status-badge';
    this.charTableWrap.style.display = 'none';
    this.charTableBody.innerHTML = '';
    this.allCharsDetails.style.display = 'none';
    this.charPills.innerHTML = '';
    if (this.punycodeWrap) this.punycodeWrap.style.display = 'none';
    if (this.laporBtn) this.laporBtn.style.display = 'none';
  }

  _showError(msg) {
    this.errorPanel.style.display = 'block';
    this.errorText.textContent = msg;
    this.resultPanel.style.display = 'none';
  }

  _clearInput() {
    this.inputTA.value = '';
    this._reset();
    this.inputTA.focus();
  }

  async _copyOutput() {
    const text = this.outputTA.value;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const orig = this.copyOutputBtn.textContent;
      this.copyOutputBtn.textContent = '✓';
      setTimeout(() => { this.copyOutputBtn.textContent = orig; }, 1500);
    } catch {
      // fallback
      this.outputTA.select();
      document.execCommand('copy');
    }
  }

  _pasteActiveTab() {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0]) {
          this.inputTA.value = tabs[0].url;
          this._analyze();
        }
      });
    } else {
      this._showError('Fitur ini hanya berjalan sebagai browser extension.');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Analisis utama                                                       */
  /* ------------------------------------------------------------------ */

  async _analyze() {
    const text = this.inputTA.value.trim();
    if (!text) { this._reset(); return; }

    this._setLoading(true);
    this._reset();
    this.errorPanel.style.display = 'none';

    try {
      const response = await fetch(`${BACKEND_URL}/cyrillic/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        this._showError(data.message || 'Terjadi kesalahan pada server.');
        return;
      }

      console.log('Backend Analysis Result:', data);
      this._renderResult(data);

    } catch (err) {
      // Jika backend tidak bisa diakses, lakukan analisis lokal (offline)
      const localResult = this._localAnalyze(text);
      this._renderResult(localResult);
    } finally {
      this._setLoading(false);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Analisis lokal (fallback jika backend offline)                       */
  /* ------------------------------------------------------------------ */
  _localAnalyze(text) {
    const CYRILLIC_TO_LATIN = {
      // Huruf kecil
      'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'і': 'i',
      'ѕ': 's', 'ј': 'j', 'ԁ': 'd', 'ԛ': 'q', 'ԝ': 'w', 'у': 'y', 'ь': 'b',
      'п': 'n', 'г': 'r',
      // Huruf besar
      'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O',
      'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', 'І': 'I', 'Ѕ': 'S', 'Ј': 'J',
      'Ԁ': 'D'
    };

    const isCyrillic = (c) => {
      const cp = c.charCodeAt(0);
      return (cp >= 0x0400 && cp <= 0x04FF) || (cp >= 0x0500 && cp <= 0x052F);
    };

    const allCharacters = Array.from(text).map((c) => ({
      character: c,
      unicode_code: c.charCodeAt(0),
      unicode_hex: `U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')}`,
      name: 'N/A (offline)',
      category: '',
      is_cyrillic: isCyrillic(c),
      latin_equivalent: CYRILLIC_TO_LATIN[c] || null,
    }));

    const cyrillicOnly = allCharacters.filter(c => c.is_cyrillic);
    const convertedText = Array.from(text).map(c => CYRILLIC_TO_LATIN[c] || c).join('');

    return {
      success: true,
      input_text: text,
      converted_text: convertedText,
      has_homoglyphs: convertedText !== text,
      total_characters: allCharacters.length,
      cyrillic_count: cyrillicOnly.length,
      all_characters: allCharacters,
      cyrillic_only: cyrillicOnly,
      message: 'Analisis lokal (backend offline)',
      _offline: true,
      punycode_info: {
        is_punycode: text.toLowerCase().includes('xn--'),
        decoded_text: null,
        encoded_punycode: text // Local fallback
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /* Render hasil                                                         */
  /* ------------------------------------------------------------------ */

  _renderResult(data) {
    // ---- Output textarea ----
    this.outputTA.value = data.converted_text || data.input_text;
    
    // ---- Punycode Output ----
    if (this.punycodeOutput && data.punycode_info) {
      this.punycodeOutput.value = data.punycode_info.encoded_punycode || '';
    }

    // ---- Punycode ----
    if (data.punycode_info && data.punycode_info.is_punycode) {
      if (this.punycodeWrap) {
        this.punycodeWrap.style.display = 'block';
        this.punycodeDecoded.textContent = data.punycode_info.decoded_text;
      }
    } else if (this.punycodeWrap) {
      this.punycodeWrap.style.display = 'none';
    }

    const cyrCount = data.cyrillic_count ?? (data.cyrillic_only ? data.cyrillic_only.length : 0);

    if (data._offline) {
      this.outputHint.textContent = '⚠️ Analisis dilakukan secara offline (backend tidak dapat dihubungi)';
    } else if (data.has_homoglyphs) {
      this.outputHint.textContent =
        `Ditemukan ${cyrCount} karakter Cyrillic yang disamarkan sebagai Latin.`;
    } else {
      this.outputHint.textContent = 'Tidak ada karakter Cyrillic homoglyph yang ditemukan.';
    }

    // ---- Status badge ----
    this.resultPanel.style.display = 'flex';

    if (data.has_homoglyphs) {
      this.statusBadge.className = 'status-badge danger';
      this.statusBadge.innerHTML = `
        <span class="status-badge-icon">🚨</span>
        <span class="status-badge-text">
          <span class="status-badge-title">Homoglyph Cyrillic Terdeteksi!</span>
          <span class="status-badge-sub">
            ${cyrCount} karakter Cyrillic menyamar sebagai huruf Latin —
            potensi serangan phishing. Silakan laporkan jika diperlukan.
          </span>
        </span>`;
      
      if (this.laporBtn) {
        this.laporBtn.style.display = 'flex';
        this.laporBtn.onclick = () => {
          if (window.popupController && typeof window.popupController.openReportModal === 'function') {
            window.popupController.openReportModal(data.input_text);
          } else {
            window.location.href = "report.html?url=" + encodeURIComponent(data.input_text);
          }
        };
      }
    } else {
      this.statusBadge.className = 'status-badge safe';
      this.statusBadge.innerHTML = `
        <span class="status-badge-icon">✅</span>
        <span class="status-badge-text">
          <span class="status-badge-title">Tidak Ada Homoglyph Ditemukan</span>
          <span class="status-badge-sub">Semua karakter tampaknya Latin asli.</span>
        </span>`;
    }

    // ---- Character Table ----
    const cyrillicOnly = data.cyrillic_only || [];
    if (cyrillicOnly.length > 0) {
      this.charTableWrap.style.display = 'block';
      this.cyrillicCount.textContent = cyrillicOnly.length;
      this.charTableBody.innerHTML = '';

      cyrillicOnly.forEach((ci, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td style="color:#64748b;">${idx + 1}</td>
          <td><span class="char-cyrillic">${this._esc(ci.character)}</span></td>
          <td><span class="char-latin">${ci.latin_equivalent ? this._esc(ci.latin_equivalent) : '—'}</span></td>
          <td><span class="char-unicode">${this._esc(ci.unicode_hex)}</span></td>
          <td><span class="char-name">${this._esc(ci.name)}</span></td>
        `;
        this.charTableBody.appendChild(tr);
      });
    }

    // ---- All Characters pills ----
    const allChars = data.all_characters || [];
    if (allChars.length > 0) {
      this.allCharsDetails.style.display = 'block';
      this.totalCount.textContent = allChars.length;
      this.charPills.innerHTML = '';

      allChars.forEach((ci) => {
        const pill = document.createElement('span');
        pill.title = `${ci.unicode_hex} – ${ci.name}`;

        if (ci.is_cyrillic && ci.latin_equivalent) {
          pill.className = 'char-pill is-cyrillic';
          pill.innerHTML = `${this._esc(ci.character)}<span class="pill-arrow">→</span>${this._esc(ci.latin_equivalent)}`;
        } else {
          pill.className = 'char-pill is-latin';
          pill.textContent = ci.character;
        }

        this.charPills.appendChild(pill);
      });
    }
  }

  /** Generic copy to clipboard */
  async _copyToClipboard(text, btn) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const orig = btn.textContent;
      btn.textContent = '✓';
      setTimeout(() => { btn.textContent = orig; }, 1500);
    } catch {
      // fallback
      const dummy = document.createElement('textarea');
      document.body.appendChild(dummy);
      dummy.value = text;
      dummy.select();
      document.execCommand('copy');
      document.body.removeChild(dummy);
    }
  }

  /** Escape HTML entities */
  _esc(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  _loadConfig() {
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
          document.title = `Cyrillic Decoder – ${config.app_name}`;
        }
      }
    });
  }
}

// Inisialisasi saat DOM siap
document.addEventListener('DOMContentLoaded', () => {
  window.cyrillicDecoder = new CyrillicDecoder();
});
