// Popup Controller
const BACKEND_URL = "https://api.atlass.my.id";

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
      // Auth views
      loginView: document.getElementById("loginView"),
      registerView: document.getElementById("registerView"),
      loginForm: document.getElementById("loginForm"),
      registerForm: document.getElementById("registerForm"),
      loginEmail: document.getElementById("loginEmail"),
      loginPassword: document.getElementById("loginPassword"),
      loginError: document.getElementById("loginError"),
      loginSubmitBtn: document.getElementById("loginSubmitBtn"),
      registerName: document.getElementById("registerName"),
      registerEmail: document.getElementById("registerEmail"),
      registerPassword: document.getElementById("registerPassword"),
      registerError: document.getElementById("registerError"),
      registerSuccess: document.getElementById("registerSuccess"),
      registerSubmitBtn: document.getElementById("registerSubmitBtn"),
      toRegisterLink: document.getElementById("toRegisterLink"),
      toLoginLink: document.getElementById("toLoginLink"),
      // Profile elements
      userInfoBar: document.getElementById("userInfoBar"),
      userName: document.getElementById("userName"),
      userEmail: document.getElementById("userEmail"),
      userAvatar: document.getElementById("userAvatar"),
      logoutBtn: document.getElementById("logoutBtn"),
      // Logs elements
      logsSection: document.getElementById("logsSection"),
      logsList: document.getElementById("logsList"),
      clearLogsBtn: document.getElementById("clearLogsBtn"),
      // Drawer elements
      menuToggleBtn: document.getElementById("menuToggleBtn"),
      sideDrawer: document.getElementById("sideDrawer"),
      sideDrawerOverlay: document.getElementById("sideDrawerOverlay"),
      drawerCloseBtn: document.getElementById("drawerCloseBtn"),
      menuHomeBtn: document.getElementById("menuHomeBtn"),
      menuCyrillicBtn: document.getElementById("menuCyrillicBtn"),
      menuReportBtn: document.getElementById("menuReportBtn"),
      // Auth back and Google login elements
      loginBackBtn: document.getElementById("loginBackBtn"),
      registerBackBtn: document.getElementById("registerBackBtn"),
      googleLoginBtn: document.getElementById("googleLoginBtn"),
      // Maintenance and announcement elements
      maintenanceView: document.getElementById("maintenanceView"),
      maintenanceMessage: document.getElementById("maintenanceMessage"),
      announcementBanner: document.getElementById("announcementBanner")
    };

    this.isExpanded = false;
    this.user = null;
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
    
    if (this.elements.reportOpenBtn) {
      this.elements.reportOpenBtn.addEventListener("click", () =>
        this.openReportModal(),
      );
    }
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

    // Drawer listeners
    if (this.elements.menuToggleBtn) {
      this.elements.menuToggleBtn.addEventListener("click", () => this.openDrawer());
    }
    if (this.elements.drawerCloseBtn) {
      this.elements.drawerCloseBtn.addEventListener("click", () => this.closeDrawer());
    }
    if (this.elements.sideDrawerOverlay) {
      this.elements.sideDrawerOverlay.addEventListener("click", () => this.closeDrawer());
    }
    if (this.elements.menuHomeBtn) {
      this.elements.menuHomeBtn.addEventListener("click", () => this.closeDrawer());
    }
    if (this.elements.menuCyrillicBtn) {
      this.elements.menuCyrillicBtn.addEventListener("click", (e) => {
        e.preventDefault();
        this.closeDrawer();
        const url = chrome.runtime.getURL("src/html/cyrillic.html");
        window.location.href = url;
      });
    }
    if (this.elements.menuReportBtn) {
      this.elements.menuReportBtn.addEventListener("click", () => {
        this.closeDrawer();
        this.openReportModal();
      });
    }

    // Auth back and Google login listeners
    if (this.elements.loginBackBtn) {
      this.elements.loginBackBtn.addEventListener("click", () => {
        this.showView("main");
      });
    }
    if (this.elements.registerBackBtn) {
      this.elements.registerBackBtn.addEventListener("click", () => {
        this.showView("main");
      });
    }
    if (this.elements.googleLoginBtn) {
      this.elements.googleLoginBtn.addEventListener("click", () => {
        chrome.tabs.create({ url: `${BACKEND_URL}/login/google?source=extension` });
      });
    }

    // Auth toggle links listeners
    if (this.elements.toRegisterLink) {
      this.elements.toRegisterLink.addEventListener("click", (e) => {
        e.preventDefault();
        this.showView("register");
      });
    }
    if (this.elements.toLoginLink) {
      this.elements.toLoginLink.addEventListener("click", (e) => {
        e.preventDefault();
        this.showView("login");
      });
    }

    // Auth forms submit listeners
    if (this.elements.loginForm) {
      this.elements.loginForm.addEventListener("submit", (e) => this.handleLogin(e));
    }
    if (this.elements.registerForm) {
      this.elements.registerForm.addEventListener("submit", (e) => this.handleRegister(e));
    }
    if (this.elements.logoutBtn) {
      this.elements.logoutBtn.addEventListener("click", () => this.handleLogout());
    }

    // Logs listener
    if (this.elements.clearLogsBtn) {
      this.elements.clearLogsBtn.addEventListener("click", () => this.clearLogs());
    }

    // Initial UI update
    this.updateUI(stateManager.getState());

    // Load dynamic extension configs
    this.loadExtensionConfig();

    // Check user auth session
    this.checkAuth();
  }

  async getChromeProfile() {
    return new Promise((resolve) => {
      try {
        chrome.identity.getProfileUserInfo({ accountStatus: "ANY" }, (userInfo) => {
          if (chrome.runtime.lastError || !userInfo || !userInfo.email) {
            // fallback
            try {
              chrome.identity.getProfileUserInfo((userInfoFallback) => {
                if (chrome.runtime.lastError || !userInfoFallback || !userInfoFallback.email) {
                  resolve(null);
                } else {
                  resolve(userInfoFallback);
                }
              });
            } catch (err) {
              resolve(null);
            }
          } else {
            resolve(userInfo);
          }
        });
      } catch (e) {
        try {
          chrome.identity.getProfileUserInfo((userInfoFallback) => {
            if (chrome.runtime.lastError || !userInfoFallback || !userInfoFallback.email) {
              resolve(null);
            } else {
              resolve(userInfoFallback);
            }
          });
        } catch (err) {
          resolve(null);
        }
      }
    });
  }

  async checkAuth() {
    try {
      const profile = await this.getChromeProfile();
      if (profile && profile.email) {
        // User logged into Chrome
        const email = profile.email;
        const name = email.split('@')[0];

        // Check if token already exists for this email
        const localData = await new Promise((resolve) => {
          chrome.storage.local.get(["userToken", "userName", "userEmail"], (res) => resolve(res));
        });

        if (localData.userToken && localData.userEmail === email) {
          this.user = {
            token: localData.userToken,
            name: localData.userName,
            email: localData.userEmail
          };
          this.renderUserBar();
          this.showView("main");
          this.migrateGuestLogs(email);
          this.loadLogs();
        } else {
          // Perform background authentication with production backend
          const response = await fetch(`${BACKEND_URL}/user/chrome-auth`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: email, nama: name })
          });

          const result = await response.json();
          if (response.ok && result.success && result.data) {
            const userData = result.data;
            await new Promise((resolve) => {
              chrome.storage.local.set({
                userToken: userData.token,
                userName: userData.nama,
                userEmail: userData.email,
                userRole: userData.role
              }, resolve);
            });

            this.user = {
              token: userData.token,
              name: userData.nama,
              email: userData.email
            };
            this.renderUserBar();
            this.showView("main");
            this.migrateGuestLogs(email);
            this.loadLogs();
          } else {
            console.error("Chrome automatic auth failed:", result.message);
            this.useGuestMode();
          }
        }
      } else {
        // Chrome not logged in (Guest mode)
        this.useGuestMode();
      }
    } catch (error) {
      console.error("Authentication check error:", error);
      this.useGuestMode();
    }
  }

  useGuestMode() {
    this.user = null;
    if (this.elements.userInfoBar) {
      this.elements.userInfoBar.style.display = "none";
    }
    this.renderUserBar();
    this.showView("main");
    this.loadLogs();
  }

  showView(viewName) {
    // Hide all views first
    this.elements.loginView.style.display = "none";
    this.elements.registerView.style.display = "none";
    this.elements.mainPopup.style.display = "none";
    if (this.elements.maintenanceView) {
      this.elements.maintenanceView.style.display = "none";
    }

    if (viewName === "login") {
      this.elements.loginView.style.display = "block";
      document.body.classList.remove("expanded");
    } else if (viewName === "register") {
      this.elements.registerView.style.display = "block";
      document.body.classList.remove("expanded");
    } else if (viewName === "main") {
      this.elements.mainPopup.style.display = "block";
      if (this.isExpanded) {
        document.body.classList.add("expanded");
      }
    } else if (viewName === "maintenance") {
      if (this.elements.maintenanceView) {
        this.elements.maintenanceView.style.display = "block";
      }
      document.body.classList.remove("expanded");
    }
  }

  renderUserBar() {
    const userSection = document.getElementById("drawerUserSection");
    const avatarChar = this.user ? this.user.name.charAt(0).toUpperCase() : "U";

    if (userSection) {
      if (this.user) {
        userSection.innerHTML = `
          <div class="drawer-user-info">
            <div class="drawer-user-avatar">${avatarChar}</div>
            <div class="drawer-user-details">
              <span class="drawer-user-name">${this.user.name}</span>
              <span class="drawer-user-email">${this.user.email}</span>
            </div>
            <span class="chrome-badge" style="font-size: 10px; color: #38bdf8; background: rgba(56, 189, 248, 0.15); padding: 2px 6px; border-radius: 4px; font-weight: 500; align-self: center;">Chrome</span>
          </div>
        `;
      } else {
        userSection.innerHTML = `
          <div class="drawer-login-prompt" style="cursor: default; opacity: 0.85;">
            <span>👤 Mode Tamu (Guest)</span>
          </div>
        `;
      }
    }

    if (this.user && this.elements.userInfoBar) {
      this.elements.userName.textContent = this.user.name;
      this.elements.userEmail.textContent = this.user.email;
      this.elements.userAvatar.textContent = avatarChar;
      this.elements.userInfoBar.style.display = "flex";
      if (this.elements.logoutBtn) {
        this.elements.logoutBtn.style.display = "none";
      }
    } else {
      if (this.elements.userInfoBar) {
        this.elements.userInfoBar.style.display = "none";
      }
    }
  }

  async handleLogin(e) {
    e.preventDefault();
    const email = this.elements.loginEmail.value.trim();
    const password = this.elements.loginPassword.value;
    
    this.elements.loginError.style.display = "none";
    const btn = this.elements.loginSubmitBtn;
    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="loading"></span>';

    try {
      const response = await fetch(`${BACKEND_URL}/user/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: email,
          password: password,
          device_info: "Chrome Extension (Phishing Guard)"
        })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal masuk. Periksa kembali email dan password.");
      }

      const userData = result.data;
      
      // Save credentials in Chrome local storage
      chrome.storage.local.set({
        userToken: userData.token,
        userName: userData.nama,
        userEmail: userData.email,
        userRole: userData.role
      }, () => {
        this.user = {
          token: userData.token,
          name: userData.nama,
          email: userData.email
        };
        
        // Reset form inputs
        this.elements.loginForm.reset();
        
        // Redirect to main panel
        this.showView("main");
        this.renderUserBar();
        this.migrateGuestLogs(userData.email);
      });

    } catch (err) {
      console.error("Login error:", err);
      this.elements.loginError.textContent = err.message;
      this.elements.loginError.style.display = "block";
    } finally {
      btn.disabled = false;
      btn.innerHTML = origText;
    }
  }

  async handleRegister(e) {
    e.preventDefault();
    const nama = this.elements.registerName.value.trim();
    const email = this.elements.registerEmail.value.trim();
    const password = this.elements.registerPassword.value;
    
    this.elements.registerError.style.display = "none";
    this.elements.registerSuccess.style.display = "none";
    
    const btn = this.elements.registerSubmitBtn;
    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="loading"></span>';

    try {
      const formData = new FormData();
      formData.append("nama", nama);
      formData.append("email", email);
      formData.append("password", password);
      formData.append("role", "3");

      const response = await fetch(`${BACKEND_URL}/user/register`, {
        method: "POST",
        body: formData
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal registrasi. Coba lagi.");
      }

      this.elements.registerSuccess.textContent = "Registrasi Berhasil! Silakan cek email Anda untuk verifikasi.";
      this.elements.registerSuccess.style.display = "block";
      this.elements.registerForm.reset();

      // Switch to login view automatically after 3 seconds
      setTimeout(() => {
        this.showView("login");
      }, 3000);

    } catch (err) {
      console.error("Register error:", err);
      this.elements.registerError.textContent = err.message;
      this.elements.registerError.style.display = "block";
    } finally {
      btn.disabled = false;
      btn.innerHTML = origText;
    }
  }

  handleLogout() {
    if (confirm("Apakah Anda yakin ingin keluar dari akun?")) {
      chrome.storage.local.remove(["userToken", "userName", "userEmail", "userRole"], () => {
        this.user = null;
        this.showView("main");
        this.renderUserBar();
        this.loadLogs(); // Reload logs to show guest logs or clear user specific display
      });
    }
  }

  addLog(url, result) {
    const isPhishing = result.status === "danger" || result.status === "warning";
    const resultLabel = isPhishing ? "Phishing" : "Safe";

    const email = (this.user && this.user.email) ? this.user.email : "guest";
    const logKey = `phishingScanLogs_${email}`;

    const newLog = {
      url: url,
      status: result.status || "safe",
      riskLevel: result.riskLevel || "LOW",
      riskScore: result.riskScore || 0,
      timestamp: new Date().toISOString()
    };

    // Save to server if authenticated
    if (this.user && this.user.token) {
      fetch(`${BACKEND_URL}/history`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.user.token}`
        },
        body: JSON.stringify({
          url: newLog.url,
          result: resultLabel,
          status: newLog.status,
          riskScore: newLog.riskScore
        })
      })
      .then(res => res.json())
      .then(resData => {
        if (!resData.success) {
          console.warn("Backend history save warning:", resData.message);
        }
        // Refresh history from server
        this.loadLogs();
      })
      .catch(err => {
        console.error("Failed to sync history with server:", err);
      });
    }

    // Backup/save locally
    chrome.storage.local.get([logKey], (data) => {
      let logs = data[logKey] || [];
      logs.unshift(newLog);
      
      if (logs.length > 10) {
        logs = logs.slice(0, 10);
      }
      
      const storageObj = {};
      storageObj[logKey] = logs;
      
      chrome.storage.local.set(storageObj, () => {
        if (!this.user || !this.user.token) {
          this.loadLogs();
        }
      });
    });
  }

  loadLogs() {
    const email = (this.user && this.user.email) ? this.user.email : "guest";
    const logKey = `phishingScanLogs_${email}`;

    // If authenticated, load from backend DB 'riwayat' table
    if (this.user && this.user.token) {
      fetch(`${BACKEND_URL}/history`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${this.user.token}`
        }
      })
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          this.renderLogs(result.data || []);
        } else {
          this.loadLogsLocally(logKey);
        }
      })
      .catch(err => {
        console.error("Failed to fetch history from server:", err);
        this.loadLogsLocally(logKey);
      });
    } else {
      this.loadLogsLocally(logKey);
    }
  }

  loadLogsLocally(logKey) {
    chrome.storage.local.get([logKey], (data) => {
      let logs = data[logKey];
      
      // Jika data belum pernah diset sama sekali (undefined), inisialisasi dengan data simulasi default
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
        
        const storageObj = {};
        storageObj[logKey] = logs;
        chrome.storage.local.set(storageObj);
      }
      this.renderLogs(logs);
    });
  }

  renderLogs(logs) {
    const logsList = this.elements.logsList;
    const logsSection = this.elements.logsSection;
    
    if (!logsList) return;
    
    if (logsSection) {
      logsSection.style.display = "block";
    }
    
    if (logs.length === 0) {
      logsList.innerHTML = '<div class="no-logs">Belum ada riwayat scan.</div>';
      return;
    }
    
    let html = "";
    logs.forEach((log) => {
      let statusClass = "safe";
      let statusText = "Aman";
      
      const score = typeof log.riskScore === 'number' ? log.riskScore : parseFloat(log.riskScore) || 0;
      const status = log.status || (score >= 5 ? "danger" : (score >= 3 ? "warning" : (score >= 1 ? "caution" : "success")));
      
      if (status === "danger" || status === "phishing") {
        statusClass = "phishing";
        statusText = "Phishing";
      } else if (status === "warning") {
        statusClass = "warning";
        statusText = "Peringatan";
      } else if (status === "caution") {
        statusClass = "caution";
        statusText = "Hati-hati";
      }
      
      const dateObj = new Date(log.timestamp);
      const dateStr = dateObj.toLocaleString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        day: "numeric",
        month: "short"
      });
      
      html += `
        <div class="log-item ${statusClass}">
          <div class="log-info">
            <div class="log-url" title="${log.url}">${log.url}</div>
            <div class="log-meta">${dateStr} • Skor: ${log.riskScore.toFixed(1)}</div>
          </div>
          <div class="log-status ${statusClass}">${statusText}</div>
        </div>
      `;
    });
    
    logsList.innerHTML = html;
  }

  clearLogs() {
    if (confirm("Apakah Anda yakin ingin menghapus semua riwayat scan?")) {
      const email = (this.user && this.user.email) ? this.user.email : "guest";
      const logKey = `phishingScanLogs_${email}`;
      
      if (this.user && this.user.token) {
        fetch(`${BACKEND_URL}/history`, {
          method: "DELETE",
          headers: {
            "Authorization": `Bearer ${this.user.token}`
          }
        })
        .then(() => {
          this.loadLogs();
        })
        .catch(err => {
          console.error("Failed to delete history on server:", err);
          chrome.storage.local.remove([logKey], () => {
            this.loadLogs();
          });
        });
      } else {
        chrome.storage.local.remove([logKey], () => {
          this.loadLogs();
        });
      }
    }
  }

  migrateGuestLogs(userEmail) {
    const guestKey = "phishingScanLogs_guest";
    const userKey = `phishingScanLogs_${userEmail}`;

    chrome.storage.local.get([guestKey, userKey], (data) => {
      const guestLogs = data[guestKey] || [];
      const userLogs = data[userKey] || [];

      if (guestLogs.length > 0) {
        // Merge logs (filter out duplicates based on url and timestamp)
        const mergedLogs = [...guestLogs, ...userLogs];
        
        // Remove duplicates
        const uniqueLogs = [];
        const seen = new Set();
        for (const log of mergedLogs) {
          const identifier = `${log.url}_${log.timestamp}`;
          if (!seen.has(identifier)) {
            seen.add(identifier);
            uniqueLogs.push(log);
          }
        }

        // Limit to 10 entries
        const finalLogs = uniqueLogs.slice(0, 10);

        const storageObj = {};
        storageObj[userKey] = finalLogs;
        
        // Save to user partition and clear guest partition
        chrome.storage.local.set(storageObj, () => {
          chrome.storage.local.remove([guestKey], () => {
            this.loadLogs();
          });
        });
      } else {
        this.loadLogs();
      }
    });
  }


  openReportModal() {
    this.elements.mainPopup.style.display = "none";
    this.elements.reportModal.style.display = "flex";
  }

  closeReportModal() {
    this.elements.reportModal.style.display = "none";
    this.elements.mainPopup.style.display = "block";
  }

  openDrawer() {
    if (this.elements.sideDrawer) {
      this.elements.sideDrawer.classList.add("open");
    }
  }

  closeDrawer() {
    if (this.elements.sideDrawer) {
      this.elements.sideDrawer.classList.remove("open");
    }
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

      // Restore last scanned results if they exist in state
      if (state.detectionResult && state.lastScannedUrl) {
        this.displayResult(state.detectionResult, state.lastScannedUrl);
        document.body.classList.add("expanded");
        this.isExpanded = true;
      }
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
      this.displayResult(result, url);
      
      // Save log entry to scan history
      this.addLog(url, result);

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

  async loadExtensionConfig() {
    try {
      const res = await fetch(`${BACKEND_URL}/extension/config`);
      const result = await res.json();
      
      if (result.success && result.data) {
        const config = result.data;
        
        // Simpan ke storage local agar dibaca oleh utils/background
        chrome.storage.local.set({ extensionConfig: config });
        
        // Cek maintenance mode
        if (config.maintenance_mode) {
          if (this.elements.maintenanceMessage) {
            this.elements.maintenanceMessage.textContent = config.maintenance_message || "Sistem sedang dalam pemeliharaan.";
          }
          this.showView("maintenance");
          return;
        }
        
        // Cek nama aplikasi dinamis
        if (config.app_name) {
          // Update popup header
          const mainTitle = document.querySelector(".header-content h1");
          if (mainTitle) mainTitle.textContent = config.app_name;
          
          const loginTitle = document.querySelector("#loginView .auth-logo h2");
          if (loginTitle) loginTitle.textContent = config.app_name;
          
          const regTitle = document.querySelector("#registerView .auth-logo h2");
          if (regTitle) regTitle.textContent = config.app_name;

          // Update sidebar (drawer) title
          const drawerTitle = document.querySelector(".drawer-title-group h3");
          if (drawerTitle) drawerTitle.textContent = config.app_name;
        }
        
        // Cek kustom logo dinamis
        if (config.app_logo_url) {
          const logos = document.querySelectorAll(".logo-img, .drawer-logo");
          logos.forEach(img => {
            img.src = config.app_logo_url;
          });
        }
        
        // Cek pengumuman banner
        if (config.announcement && this.elements.announcementBanner) {
          this.elements.announcementBanner.textContent = "📢 " + config.announcement;
          this.elements.announcementBanner.style.display = "block";
        } else if (this.elements.announcementBanner) {
          this.elements.announcementBanner.style.display = "none";
        }
      }
    } catch (err) {
      console.warn("Gagal memuat konfigurasi ekstensi dari backend:", err);
      // Fallback: baca dari local storage jika offline
      chrome.storage.local.get(["extensionConfig"], (resData) => {
        const config = resData.extensionConfig;
        if (config && config.maintenance_mode) {
          if (this.elements.maintenanceMessage) {
            this.elements.maintenanceMessage.textContent = config.maintenance_message || "Sistem sedang dalam pemeliharaan (Offline).";
          }
          this.showView("maintenance");
        }
      });
    }
  }
}

// Initialize popup when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  window.popupController = new PopupController();
});
