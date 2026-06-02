# 🛡️ Phishing Guard - Chrome Extension

Deteksi URL phishing secara real-time dengan analisis cerdas untuk melindungi pengguna dari serangan phishing dan malware.

## 📁 Struktur Project

```
phishing-guard/
├── src/                          # Source code
│   ├── popup.html               # Popup UI
│   ├── popup.css                # Popup styling
│   ├── popup.js                 # Popup controller
│   ├── content.js               # Content script (blocking logic)
│   ├── background.js            # Background service worker
│   ├── stateManager.js          # State management
│   ├── utils.js                 # Phishing detection utils
│   └── blocked.html             # Blocking page
│
├── assets/
│   ├── icons/                   # Extension icons
│   │   ├── icon.png            # Extension icon
│   │   └── power.png           # Power button icon
│   └── images/                  # Images
│       ├── Group 63.png        # Popup background
│       └── OBJECTS.png         # Blocking page hero image
│
├── docs/                         # Documentation
│   ├── BLOCKING_PAGE_DOCS.md    # Blocking feature documentation
│   ├── TROUBLESHOOTING_BLOCKING.md
│   ├── TESTING_GUIDE.txt
│   ├── QUICK_TEST.txt
│   └── ...
│
├── manifest.json                # Extension manifest
├── README.md                    # This file
└── 00_START_HERE.txt           # Quick start guide
```

## 🚀 Quick Start

### Installation

1. Clone atau download project ini
2. Buka `chrome://extensions/`
3. Aktifkan "Developer mode" (toggle di kanan atas)
4. Klik "Load unpacked"
5. Pilih folder project ini

### Testing

Lihat `docs/TESTING_GUIDE.txt` untuk panduan testing lengkap.

## ✨ Features

- ✅ **Real-time Detection** - Deteksi phishing secara otomatis saat halaman dimuat
- ✅ **Smart Analysis** - Analisis multi-faktor (keyword, HTTPS, homograph, IP, URL length)
- ✅ **Visual Indicator** - Lampu hijau/merah menunjukkan status extension
- ✅ **Blocking Page** - Halaman warning dengan opsi bypass (untuk pengguna advanced)
- ✅ **Toggle Control** - Tombol power untuk ON/OFF extension
- ✅ **State Persistence** - Bypass flag disimpan di localStorage

## 🔧 File Descriptions

### `/src` - Source Code

- **popup.html** - UI popup dengan status indicator
- **popup.js** - Logic popup (toggle, scan, state update)
- **popup.css** - Styling dengan dark theme blue navy
- **content.js** - Script yang berjalan di setiap website (blocking logic)
- **background.js** - Background service worker (message handler)
- **stateManager.js** - Centralized state management dengan localStorage
- **utils.js** - Phishing detection algorithm dan utilities
- **blocked.html** - Warning page saat URL di-block

### `/assets` - Static Resources

- **icons/** - Extension icons (icon.png, power.png)
- **images/** - UI images (Group 63.png background, OBJECTS.png hero)

### `/docs` - Documentation

- Testing guides, troubleshooting, feature documentation

## 🎯 How It Works

### Detection Flow

```
1. User visits URL
   ↓
2. Content script checks:
   a) Is bypass active? → ALLOW
   b) Is URL in blocklist? → Continue to step 3
   c) Is extension ON? → Block | OFF → Allow
   ↓
3. Show blocking page with warning
```

### Bypass Feature

```
1. User clicks "Lanjutkan ke Halaman"
2. Set localStorage flag: phishing-guard-bypass-[hostname]
3. Navigate to original URL
4. Content script reads flag → Allow
```

## 📋 Blocked URLs

Currently blocked URLs:

- `gmcbjorjka.github.io/tugasweb3`

Edit `src/content.js` line 3 untuk menambah URL baru:

```javascript
const BLOCKED_URLS = ["url1", "url2", "url3"];
```

## 🧪 Development

### Debug Console

Buka DevTools (F12) → Console untuk melihat logs:

- `🔍` - URL checking logs
- `✅` - Success logs
- `❌` - Error logs
- `🔧` - Configuration logs

### Testing Checklist

Lihat `docs/TESTING_GUIDE.txt` untuk detailed testing steps.

## 📝 Version Info

- **Version**: 1.0
- **Manifest Version**: 3
- **Supported Browsers**: Chrome 88+

## 🤝 Support

Untuk troubleshooting, lihat:

- `docs/TROUBLESHOOTING_BLOCKING.md`
- `docs/BLOCKING_PAGE_DOCS.md`
- DevTools Console logs

---

**Dibuat untuk keamanan browsing yang lebih baik!** 🛡️
