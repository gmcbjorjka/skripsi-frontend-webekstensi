document.addEventListener('DOMContentLoaded', () => {
    // Ambil parameter dari URL
    const params = new URLSearchParams(window.location.search);
    const blockedHostname = params.get('hostname') || window.location.hostname;
    const blockedUrl = params.get('url') || '';
    
    console.log('📄 [Phishing Guard] Blocked page loaded');
    console.log('📄 [Phishing Guard] Hostname:', blockedHostname);
    console.log('📄 [Phishing Guard] Original URL:', blockedUrl);
    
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
            console.log('✅ [Phishing Guard] User melanjutkan ke halaman');
            
            const bypassKey = 'phishing-guard-bypass-' + blockedHostname;
            
            // Set sebagai string "true" untuk kompatibilitas
            const storageData = {};
            storageData[bypassKey] = "true";
            
            chrome.storage.local.set(storageData, () => {
                console.log('💾 [Phishing Guard] Bypass set:', bypassKey);
                
                // Beri jeda sangat singkat untuk memastikan storage sinkron
                setTimeout(() => {
                    const target = blockedUrl || ('https://' + blockedHostname);
                    console.log('🔄 [Phishing Guard] Redirecting to:', target);
                    window.location.replace(target);
                }, 100);
            });
        });
    }
});
