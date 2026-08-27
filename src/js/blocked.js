var BACKEND_URL = (typeof window !== "undefined" && window.BACKEND_URL) ? window.BACKEND_URL : "https://api.atlass.my.id";

document.addEventListener('DOMContentLoaded', () => {
    // Ambil parameter dari URL
    const params = new URLSearchParams(window.location.search);
    const blockedHostname = params.get('hostname') || window.location.hostname;
    const blockedUrl = params.get('url') || '';
    const riskLevel = (params.get('riskLevel') || 'HIGH').toUpperCase();
    const status = params.get('status') || 'danger';
    const classification = params.get('classification') || (status === 'danger' ? 'Phishing (Berbahaya)' : 'Mencurigakan (Suspicious)');
    const blockedReason = params.get('reason') || 'Terindikasi Phishing oleh Model XGBoost';
    
    console.log('📄 [Phishing Guard] Blocked page loaded');
    console.log('📄 [Phishing Guard] Hostname:', blockedHostname);
    console.log('📄 [Phishing Guard] Original URL:', blockedUrl);
    console.log('📄 [Phishing Guard] Risk Level:', riskLevel);
    console.log('📄 [Phishing Guard] Classification:', classification);
    console.log('📄 [Phishing Guard] Reason:', blockedReason);

    // 1. Render Target URL
    const blockedUrlDisplay = document.getElementById('blockedUrlDisplay');
    if (blockedUrlDisplay) {
        blockedUrlDisplay.textContent = blockedUrl || ('https://' + blockedHostname);
    }

    // 2. Render Alasan Deteksi
    const blockedReasonDisplay = document.getElementById('blockedReasonDisplay');
    if (blockedReasonDisplay) {
        blockedReasonDisplay.textContent = blockedReason;
    }

    // 3. Render Klasifikasi Hasil Prediksi
    const classificationTag = document.getElementById('classificationTag');
    const modelClassificationStatus = document.getElementById('modelClassificationStatus');
    if (classificationTag) {
        classificationTag.textContent = classification;
    }
    if (modelClassificationStatus) {
        modelClassificationStatus.textContent = classification;
    }

    // 4. Render Tingkat Bahaya (Threat Severity / Risk Level)
    const riskLevelTag = document.getElementById('riskLevelTag');
    const headerRiskText = document.getElementById('headerRiskText');
    const threatSeverityStatus = document.getElementById('threatSeverityStatus');
    const headerRiskBadge = document.getElementById('headerRiskBadge');

    let severityText = 'Tinggi (High)';
    let severityColor = '#ef4444';
    let badgeText = 'Phishing Terdeteksi';

    if (riskLevel === 'HIGH' || status === 'danger') {
        severityText = 'Tinggi (High)';
        severityColor = '#ef4444';
        badgeText = 'Phishing Terdeteksi';
    } else if (riskLevel === 'MEDIUM' || status === 'warning') {
        severityText = 'Sedang (Medium)';
        severityColor = '#f59e0b';
        badgeText = 'Ancaman Sedang';
        if (headerRiskBadge) {
            headerRiskBadge.style.background = 'rgba(245, 158, 11, 0.15)';
            headerRiskBadge.style.borderColor = 'rgba(245, 158, 11, 0.4)';
            headerRiskBadge.style.color = '#fde68a';
        }
    } else {
        severityText = 'Rendah (Low)';
        severityColor = '#eab308';
        badgeText = 'Risiko Rendah';
        if (headerRiskBadge) {
            headerRiskBadge.style.background = 'rgba(234, 179, 8, 0.15)';
            headerRiskBadge.style.borderColor = 'rgba(234, 179, 8, 0.4)';
            headerRiskBadge.style.color = '#fef08a';
        }
    }

    if (riskLevelTag) {
        riskLevelTag.textContent = `Tingkat Bahaya: ${riskLevel}`;
        riskLevelTag.style.color = severityColor;
    }

    if (headerRiskText) {
        headerRiskText.textContent = badgeText;
    }

    if (threatSeverityStatus) {
        threatSeverityStatus.textContent = severityText;
        threatSeverityStatus.style.color = severityColor;
    }

    // 5. Muat Versi Model Aktif secara Dinamis
    loadActiveModelVersion();

    // 6. Event Handlers Tombol Aksi
    const btnBack = document.getElementById('btnBack');
    const btnContinue = document.getElementById('btnContinue');
    
    if (btnBack) {
        btnBack.addEventListener('click', () => {
            console.log('🔙 [Phishing Guard] User clicked back');
            if (window.history.length > 1) {
                window.history.back();
            } else {
                window.close();
            }
        });
    }
    
    if (btnContinue) {
        btnContinue.addEventListener('click', () => {
            console.log('⚠️ [Phishing Guard] User melanjutkan ke halaman (bypass)');
            
            const bypassKey = 'phishing-guard-bypass-' + blockedHostname;
            
            // Set sebagai string "true" untuk kompatibilitas
            const storageData = {};
            storageData[bypassKey] = "true";
            
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.set(storageData, () => {
                    console.log('💾 [Phishing Guard] Bypass set:', bypassKey);
                    
                    // Beri jeda sangat singkat untuk memastikan storage sinkron
                    setTimeout(() => {
                        const target = blockedUrl || ('https://' + blockedHostname);
                        console.log('🔄 [Phishing Guard] Redirecting to:', target);
                        window.location.replace(target);
                    }, 100);
                });
            } else {
                const target = blockedUrl || ('https://' + blockedHostname);
                window.location.replace(target);
            }
        });
    }
});

/**
 * Memuat versi model ML yang sedang aktif dari cache/storage atau backend API
 */
async function loadActiveModelVersion() {
    const activeModelVersionTag = document.getElementById('activeModelVersionTag');
    const footerModelVersion = document.getElementById('footerModelVersion');

    function applyVersion(versionStr) {
        if (!versionStr) return;
        let cleanVersion = versionStr.trim();
        if (!cleanVersion.startsWith('v') && !cleanVersion.startsWith('V')) {
            cleanVersion = 'v' + cleanVersion;
        }

        if (activeModelVersionTag) {
            activeModelVersionTag.textContent = `XGBoost ${cleanVersion}`;
        }
        if (footerModelVersion) {
            footerModelVersion.innerHTML = `Machine Learning Security &bull; ${cleanVersion}`;
        }
    }

    // 1. Baca dari cache storage terlebih dahulu untuk render instan
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(['activeModelVersion', 'activeModelMetadata'], (result) => {
            if (result.activeModelVersion) {
                applyVersion(result.activeModelVersion);
            } else if (result.activeModelMetadata && result.activeModelMetadata.version) {
                applyVersion(result.activeModelMetadata.version);
            }
        });
    }

    // 2. Fetch data versi aktif terbaru dari backend secara asynchronous
    try {
        const response = await fetch(`${BACKEND_URL}/model/status`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });
        const json = await response.json();
        
        if (json && json.success && json.data && json.data.active_model) {
            const version = json.data.active_model.version || 'v1.0.0';
            applyVersion(version);

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.set({
                    activeModelVersion: version,
                    activeModelMetadata: json.data.active_model
                });
            }
            return;
        }
    } catch (err) {
        console.warn('ℹ️ [Phishing Guard] Menggunakan fallback versi model aktif:', err);
    }

    // 3. Fallback kedua: coba dari /extension/active-version jika /model/status tidak tersedia
    try {
        const resExt = await fetch(`${BACKEND_URL}/extension/active-version`);
        const jsonExt = await resExt.json();
        if (jsonExt && jsonExt.success && jsonExt.data && jsonExt.data.version) {
            const version = jsonExt.data.version || 'v1.0.0';
            applyVersion(version);

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.set({ activeModelVersion: version });
            }
        }
    } catch (e) {
        // Fallback default
        applyVersion('v1.0.0');
    }
}
