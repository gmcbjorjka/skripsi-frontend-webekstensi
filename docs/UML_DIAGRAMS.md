# 📊 Dokumentasi Lengkap Diagram UML per Use Case (Dengan 2 Swimlane)

Dokumen ini berisi pemodelan UML lengkap untuk **Phishing Guard Chrome Extension** yang disesuaikan berdasarkan jumlah Use Case yang tersedia (total 6 Use Case). Masing-masing Use Case dilengkapi dengan **Sequence Diagram** dan **Activity Diagram dengan 2 Swimlane** (terbagi atas **Pengguna** dan **Sistem**).

---

## 📌 Daftar Use Case
1. **UC-01**: Mengaktifkan/Nonaktifkan Deteksi (Toggle State)
2. **UC-02**: Memindai URL Secara Manual (Manual URL Scan)
3. **UC-03**: Mendeteksi & Memblokir URL Phishing Real-time (Real-time Protection)
4. **UC-04**: Mengabaikan Pemblokiran URL (Bypass Page Blocking)
5. **UC-05**: Melaporkan Link Phishing (Report Phishing Link)
6. **UC-06**: Menganalisa Cyrillic (Cyrillic Decoder)

---

## 1. UC-01: Mengaktifkan/Nonaktifkan Deteksi (Toggle State)

### A. Sequence Diagram (UC-01)
```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna
    participant Popup as Popup UI (popup.js)
    participant State as StateManager (stateManager.js)
    participant Storage as Chrome Local Storage

    User->>Popup: Klik Tombol Power Toggle
    activate Popup
    Popup->>State: Panggil toggleEnabled()
    activate State
    State->>State: Balik nilai isEnabled (true <-> false)
    State->>State: Panggil setState({isEnabled})
    State->>Storage: Simpan state baru (phishingDetectorState)
    activate Storage
    Storage-->>State: Konfirmasi penyimpanan berhasil
    deactivate Storage
    State->>State: Panggil notifyListeners()
    State-->>Popup: Kembalikan status baru (Boolean)
    deactivate State

    Popup->>Popup: Panggil updateUI(state)
    alt isEnabled == false
        Popup->>Popup: Matikan tombol scan & bersihkan hasil analisa sebelumnya
        Popup->>User: Perbarui UI: Indikator abu-abu ("Deteksi Nonaktif")
    else isEnabled == true
        Popup->>Popup: Aktifkan tombol scan
        Popup->>User: Perbarui UI: Indikator hijau ("Deteksi Aktif")
    end
    deactivate Popup
```

### B. Activity Diagram dengan 2 Swimlane (UC-01)
```mermaid
flowchart TD
    subgraph Pengguna
        A[Klik Tombol Toggle Power]
        L1[Melihat Lampu Indikator Abu-Abu\nDeteksi Nonaktif]
        L2[Melihat Lampu Indikator Hijau\nDeteksi Aktif]
    end

    subgraph Sistem
        B[Terima Event Klik]
        C[Ubah Status isEnabled]
        D[Simpan State Baru ke Storage]
        E[Panggil updateUI]
        F{Apakah isEnabled?}
        G[Matikan tombol scan & hapus riwayat UI]
        H[Aktifkan tombol scan]
    end

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F -- False --> G
    F -- True --> H
    G --> L1
    H --> L2
```

---

## 2. UC-02: Memindai URL Secara Manual (Manual URL Scan)

### A. Sequence Diagram (UC-02)
```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna
    participant Popup as Popup UI (popup.js)
    participant State as StateManager (stateManager.js)
    participant Utils as PhishingDetectionUtils
    participant BG as Background Script (background.js)
    participant Server as Flask Backend API

    User->>Popup: Klik Tombol "Scan URL Saat Ini"
    activate Popup
    Popup->>State: Panggil getState()
    activate State
    State-->>Popup: Return state (isEnabled)
    deactivate State

    alt isEnabled == false
        Popup->>User: Tampilkan alert ("Silakan aktifkan deteksi terlebih dahulu!")
    else isEnabled == true
        Popup->>Popup: Tampilkan animasi loading & perlebar popup (.expanded)
        Popup->>Popup: Ambil URL aktif (chrome.tabs.query)
        Popup->>Popup: Panggil detectPhishing(url)
        Popup->>Utils: Panggil PhishingDetectionUtils.detectPhishing(url)
        activate Utils
        
        Utils->>Utils: Analisis aturan lokal (HTTPS, keyword, homograph, IP, subdomain)
        Utils->>BG: Kirim pesan "scanUrl" (chrome.runtime.sendMessage)
        activate BG
        BG->>Server: HTTP POST /report/scan {url}
        activate Server
        Server-->>BG: Return Klasifikasi ML & Confidence
        deactivate Server
        BG-->>Utils: Return Respons Klasifikasi
        deactivate BG

        Utils-->>Popup: Return Hasil Analisis Gabungan
        deactivate Utils

        Popup->>State: Panggil setDetectionResult(result, url)
        activate State
        State->>State: Simpan hasil scan ke storage
        State->>Popup: Pemicu listener (notifyListeners)
        deactivate State

        Popup->>Popup: Panggil displayResult(result, url)
        Popup->>User: Render hasil pemindaian rinci ke layar
    end
    deactivate Popup
```

### B. Activity Diagram dengan 2 Swimlane (UC-02)
```mermaid
flowchart TD
    subgraph Pengguna
        A[Klik Tombol Scan URL Saat Ini]
        Alert[Melihat Alert Peringatan]
        View[Melihat Hasil Analisa Lengkap]
    end

    subgraph Sistem
        B[Ambil State Ekstensi]
        C{Apakah isEnabled?}
        D[Tampilkan Loading & Perlebar Popup]
        E[Dapatkan URL Tab Aktif]
        F[Jalankan Analisis Aturan Lokal]
        G[Kirim Request ke ML Backend API]
        H{Apakah Backend Respon?}
        I[Gabungkan Skor Heuristik + ML]
        J[Gunakan Skor Heuristik Lokal saja]
        K[Simpan Hasil Scan & Render ke UI]
    end

    A --> B
    B --> C
    C -- False --> Alert
    C -- True --> D
    D --> E
    E --> F
    F --> G
    G --> H
    H -- Sukses --> I
    H -- Gagal --> J
    I --> K
    J --> K
    K --> View
```

---

## 3. UC-03: Mendeteksi & Memblokir URL Phishing Real-time (Real-time Protection)

### A. Sequence Diagram (UC-03)
```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna (Browser)
    participant CS as Content Script (content.js)
    participant Storage as Chrome Storage
    participant Utils as PhishingDetectionUtils
    participant BG as Background Script (background.js)
    participant Server as Flask Backend API

    User->>User: Navigasi ke URL Web Baru
    activate CS
    CS->>CS: Event DOMContentLoaded dipicu (checkPageOnLoad)
    CS->>Storage: Request state & bypass flag (chrome.storage.local.get)
    activate Storage
    Storage-->>CS: Return state & bypass status
    deactivate Storage

    alt isBypassed == true
        CS->>User: Izinkan Akses Halaman (Lewati Pengecekan)
    else isEnabled == false
        CS->>User: Izinkan Akses Halaman (Ekstensi Mati)
    else isEnabled == true dan isBypassed == false
        CS->>CS: Cek daftar blacklist lokal (BLOCKED_URLS)
        alt URL Terdaftar di Blacklist Lokal
            CS->>CS: Hentikan muatan halaman (window.stop)
            CS->>User: Alihkan (window.location.replace) ke blocked.html
        else URL Tidak Terdaftar
            CS->>Utils: Panggil detectPhishing(currentUrl)
            activate Utils
            Utils->>Utils: Analisa aturan lokal (HTTPS, Cyrillic, dll)
            Utils->>BG: Kirim pesan "scanUrl" (chrome.runtime.sendMessage)
            activate BG
            BG->>Server: HTTP POST /report/scan {url}
            activate Server
            Server-->>BG: Return Klasifikasi ML
            deactivate Server
            BG-->>Utils: Return Respons Klasifikasi
            deactivate BG
            Utils-->>CS: Return Hasil Pemindaian (status)
            deactivate Utils

            alt status == "danger" atau "warning" (Risiko Tinggi)
                CS->>CS: Hentikan muatan halaman (window.stop)
                CS->>User: Alihkan (window.location.replace) ke blocked.html
            else status == "safe" atau "caution"
                CS->>User: Izinkan Akses Halaman (Pengecekan Selesai)
            end
        end
    end
    deactivate CS
```

### B. Activity Diagram dengan 2 Swimlane (UC-03)
```mermaid
flowchart TD
    subgraph Pengguna
        A[Navigasi ke URL Baru]
        Allow[Halaman Terbuka Normal]
        Block[Melihat Halaman Peringatan blocked.html]
    end

    subgraph Sistem
        B[Baca Konfigurasi State & Bypass]
        C{Apakah Bypass Aktif?}
        D{Apakah Proteksi Aktif?}
        E{Ada di Blacklist Lokal?}
        F[Hentikan Muatan Halaman]
        G[Jalankan Scan Heuristik & ML Backend]
        H{Apakah Hasil danger / warning?}
        I[Hentikan Halaman & Redirect ke blocked.html]
    end

    A --> B
    B --> C
    C -- Yes --> Allow
    C -- No --> D
    D -- No --> Allow
    D -- Yes --> E
    E -- Yes --> F
    F --> I
    E -- No --> G
    G --> H
    H -- Yes --> I
    H -- No --> Allow
    I --> Block
```

---

## 4. UC-04: Mengabaikan Pemblokiran URL (Bypass Page Blocking)

### A. Sequence Diagram (UC-04)
```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna
    participant Blocked as Halaman Warning (blocked.html)
    participant JS as Script Blocked (blocked.js)
    participant Storage as Chrome Storage
    participant CS as Content Script (content.js)

    User->>Blocked: Klik link/tombol "Lanjutkan ke Halaman" (Bypass)
    activate Blocked
    Blocked->>JS: Trigger event listener klik
    activate JS
    JS->>JS: Dapatkan hostname dari URL parameter asli
    JS->>JS: Bentuk key "phishing-guard-bypass-[hostname]"
    JS->>Storage: Simpan key bypass dengan nilai true (chrome.storage.local.set)
    activate Storage
    Storage-->>JS: Konfirmasi penyimpanan berhasil
    deactivate Storage
    JS->>Blocked: Redirect tab browser ke URL asli website
    deactivate JS
    deactivate Blocked

    Note over User, CS: Halaman web dimuat ulang
    activate CS
    CS->>CS: Event DOMContentLoaded dipicu (checkPageOnLoad)
    CS->>Storage: Ambil status bypass untuk hostname terkait
    activate Storage
    Storage-->>CS: Return status bypass (true)
    deactivate Storage
    CS->>User: Lewati seluruh proteksi & muat halaman asli pengguna
    deactivate CS
```

### B. Activity Diagram dengan 2 Swimlane (UC-04)
```mermaid
flowchart TD
    subgraph Pengguna
        A[Klik Tombol Lanjutkan ke Halaman]
        E[Halaman Web Dimuat Ulang]
        H[Melihat Website Asli Berhasil Terbuka]
    end

    subgraph Sistem
        B[Dapatkan Hostname dari Parameter]
        C[Simpan Key Bypass = true ke Storage]
        D[Redirect Browser ke URL Asal]
        F[Periksa Bypass Key saat Load]
        G[Izinkan Pemuatan Halaman Tanpa Blokir]
    end

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
```

---

## 5. UC-05: Melaporkan Link Phishing (Report Phishing Link)

### A. Sequence Diagram (UC-05)
```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna
    participant Popup as Popup UI (popup.js)
    participant Report as ReportController (report.js)
    participant Storage as Chrome Storage

    User->>Popup: Klik Tombol Lapor (Ikon Clipboard 📋)
    activate Popup
    Popup->>Popup: Sembunyikan mainPopup, tampilkan reportModal
    Popup->>Report: Inisialisasi controller & isi URL aktif ke form
    activate Report
    Report->>Report: Isi nilai input suspiciousUrl dengan URL tab aktif
    deactivate Popup

    User->>Report: Mengisi data (Alasan, Deskripsi, Email) & Centang Persetujuan
    User->>Report: Klik tombol "Kirim Laporan"
    Report->>Report: Tangkap submit event (handleSubmit)
    Report->>Report: Panggil validateForm()

    alt Validasi Gagal (Misal: URL tidak valid / Checkbox belum dicentang)
        Report->>User: Tampilkan pesan error berwarna merah di modal
    else Validasi Sukses
        Report->>Report: Ubah tombol kirim ke status Loading & Disabled
        Report->>Report: Siapkan objek reportData
        Report->>Storage: Simpan laporan ke key "phishingReports"
        activate Storage
        Storage-->>Report: Konfirmasi data tersimpan
        deactivate Storage
        Report->>Report: Panggil showSuccessMessage()
        Report->>User: Tampilkan UI Sukses ("Laporan Berhasil Dikirim")
        Report->>Report: Reset isian form ke kosong
        
        Note over Report: Tunggu delay 2 detik
        Report->>Popup: Panggil closeReportModal()
        activate Popup
        Popup->>Popup: Sembunyikan reportModal, tampilkan kembali mainPopup
        deactivate Popup
    end
    deactivate Report
```

### B. Activity Diagram dengan 2 Swimlane (UC-05)
```mermaid
flowchart TD
    subgraph Pengguna
        A[Klik Ikon Lapor Link Phishing 📋]
        B[Isi Form & Centang Persetujuan Privasi]
        C[Klik Kirim Laporan]
        G[Melihat Pesan Kesalahan]
        J[Melihat Pesan Sukses Laporan Dikirim]
    end

    subgraph Sistem
        D[Buka Modal Laporan & Autofill URL Tab Aktif]
        F{Apakah Form Valid?}
        H[Simpan Laporan ke Array di Storage]
        K[Reset Form & Tunggu Delay 2 Detik]
        L[Tutup Modal & Tampilkan Popup Utama]
    end

    A --> D
    D --> B
    B --> C
    C --> F
    F -- No --> G
    G --> B
    F -- Yes --> H
    H --> J
    J --> K
    K --> L
```

---

## 6. UC-06: Menganalisa Cyrillic (Cyrillic Decoder)

### A. Sequence Diagram (UC-06)
```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna
    participant Decoder as Decoder UI (cyrillic.html)
    participant Controller as CyrillicDecoder (cyrillic.js)
    participant Server as Flask Backend API

    User->>Decoder: Klik Tombol Cyrillic Decoder (Ikon 🔤)
    activate Decoder
    Decoder->>Controller: Pemicu muat halaman
    activate Controller
    Controller->>Controller: Inisialisasi properti DOM & bind events
    deactivate Controller
    deactivate Decoder

    alt Pilihan Tempel URL Aktif
        User->>Controller: Klik Tombol "📋 URL Tab Ini"
        activate Controller
        Controller->>Controller: Dapatkan URL tab aktif (chrome.tabs.query)
        Controller->>Controller: Tempel URL ke textarea input (cyrillicInput)
        deactivate Controller
    end

    User->>Controller: Ketik input teks / klik tombol "Analisis Sekarang"
    activate Controller
    Controller->>Controller: Panggil fungsi _analyze()
    Controller->>Controller: Set status loading (tampilkan animasi loader)
    Controller->>Controller: Panggil _reset() (bersihkan UI panel sebelumnya)

    alt Pemanggilan API Backend (Kondisi Online)
        Controller->>Server: HTTP POST /cyrillic/analyze {text}
        activate Server
        Server-->>Controller: Return respons hasil analisa JSON (Cyrillic & Punycode details)
        deactivate Server
    else Koneksi Gagal / Server Offline (Kondisi Fallback)
        Controller->>Controller: Jalankan fungsi lokal _localAnalyze(text)
    end

    Controller->>Controller: Panggil _renderResult(data)
    Controller->>Controller: Render teks hasil konversi ke Latin asli (output)
    Controller->>Controller: Tampilkan status badge, tabel karakter Cyrillic, & representasi Punycode

    alt Pengguna Menyalin Hasil
        User->>Controller: Klik Tombol Salin (Ikon 📄)
        Controller->>User: Salin teks output ke clipboard
    end

    User->>Controller: Klik Tombol Kembali (←)
    Controller->>User: Alihkan kembali ke popup utama (popup.html)
    deactivate Controller
```

### B. Activity Diagram dengan 2 Swimlane (UC-06)
```mermaid
flowchart TD
    subgraph Pengguna
        A[Klik Tombol Cyrillic Decoder 🔤]
        B[Input Teks Manual / Tempel URL Tab]
        C[Memicu Tombol Analisis]
        View[Melihat Hasil & Tabel Unicode Cyrillic]
        Copy[Salin Hasil / Klik Kembali ←]
    end

    subgraph Sistem
        D[Buka cyrillic.html & Bind Events]
        E[Tampilkan Animasi Loader]
        F{Cek Koneksi Backend?}
        G[Kirim Request ke API Backend]
        H[Jalankan Analisis Heuristik Lokal]
        I[Render Hasil Teks Latin, Punycode, & Tabel Unicode]
    end

    A --> D
    D --> B
    B --> C
    C --> E
    E --> F
    F -- Online --> G
    F -- Offline --> H
    G --> I
    H --> I
    I --> View
    View --> Copy
```
