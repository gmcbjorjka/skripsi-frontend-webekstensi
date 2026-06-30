# 🛡️ Dokumentasi Use Case - Phishing Guard Web Extension

Dokumen ini berisi spesifikasi use case untuk **Phishing Guard Chrome Extension** yang dirancang sebagai bagian dari sistem deteksi phishing berbasis *Machine Learning* dan *Rule-based Analysis*.

---

## 👥 Aktor Sistem (System Actors)

| Aktor | Deskripsi |
|---|---|
| **Pengguna (User)** | Aktor utama yang menjelajahi web, berinteraksi dengan popup ekstensi, melakukan pemindaian manual, melaporkan URL, dan mengelola bypass pemblokiran. |
| **Backend API (Flask Server)** | Aktor sistem eksternal (supporting actor) yang memproses klasifikasi URL dengan model Machine Learning dan memproses dekoding teks Cyrillic. |

---

## 📊 Use Case Diagram

Berikut adalah visualisasi hubungan antara aktor dengan fungsionalitas yang ada pada sistem ekstensi:

```mermaid
usecaseDiagram
    actor User as "Pengguna (User)"
    actor Backend as "Flask Backend API\n(System Actor)"

    usecase UC01 as "UC-01: Mengaktifkan/Nonaktifkan Deteksi (Toggle)"
    usecase UC02 as "UC-02: Memindai URL Secara Manual"
    usecase UC03 as "UC-03: Mendeteksi & Memblokir URL Real-time"
    usecase UC04 as "UC-04: Mengabaikan Pemblokiran (Bypass)"
    usecase UC05 as "UC-05: Melaporkan Link Phishing"
    usecase UC06 as "UC-06: Menganalisa Cyrillic (Cyrillic Decoder)"

    User --> UC01
    User --> UC02
    User --> UC03
    User --> UC04
    User --> UC05
    User --> UC06

    UC02 ..> Backend : "<<includes>> (Scan URL API)"
    UC03 ..> Backend : "<<includes>> (Scan URL API)"
    UC06 ..> Backend : "<<includes>> (Analyze Cyrillic API)"
```

---

## 📝 Deskripsi Skenario Use Case

Berikut adalah detail skenario untuk masing-masing use case yang didefinisikan:

### 1. UC-01: Mengaktifkan/Nonaktifkan Deteksi (Toggle State)
* **ID Use Case**: UC-01
* **Nama Use Case**: Mengaktifkan/Nonaktifkan Deteksi Phishing (Toggle State)
* **Aktor Utama**: Pengguna (User)
* **Deskripsi**: Pengguna menghidupkan atau mematikan fitur deteksi otomatis ekstensi melalui tombol power di halaman utama popup.
* **Kondisi Awal (Pre-conditions)**: Ekstensi telah terpasang pada Google Chrome.
* **Alur Utama (Main Flow)**:
  1. Pengguna mengeklik ikon Phishing Guard pada toolbar browser.
  2. Sistem menampilkan UI Popup Utama.
  3. Pengguna mengeklik tombol Power Toggle.
  4. Sistem mengubah status keaktifan (`isEnabled`) dan menyimpannya ke penyimpanan lokal (`chrome.storage.local`).
  5. Sistem memperbarui antarmuka pengguna:
     - Jika status **Aktif**: Indikator lampu menyala hijau ("Deteksi Aktif"), tombol scan diaktifkan.
     - Jika status **Nonaktif**: Indikator lampu redup/abu-abu ("Deteksi Nonaktif"), tombol scan dinonaktifkan, dan semua hasil scan yang sedang tampil akan dihapus dari UI.
* **Kondisi Akhir (Post-conditions)**: Status perlindungan diperbarui secara global di memori ekstensi dan memengaruhi proses pencegahan di semua tab browser aktif.

---

### 2. UC-02: Memindai URL Secara Manual (Manual URL Scan)
* **ID Use Case**: UC-02
* **Nama Use Case**: Memindai URL Tab Aktif Secara Manual
* **Aktor Utama**: Pengguna (User)
* **Aktor Pendukung**: Backend API (Flask Server)
* **Deskripsi**: Pengguna melakukan pemindaian mandiri terhadap URL halaman web yang sedang aktif dibuka di tab saat itu untuk melihat rincian skor tingkat risiko.
* **Kondisi Awal (Pre-conditions)**:
  - Ekstensi dalam status Aktif (`isEnabled = true`).
  - Pengguna berada di tab website tertentu yang ingin dianalisis.
* **Alur Utama (Main Flow)**:
  1. Pengguna mengeklik ikon ekstensi Phishing Guard untuk membuka popup.
  2. Pengguna mengeklik tombol **"Scan URL Saat Ini"**.
  3. Sistem memperluas (expand) ukuran popup dan memutar animasi loading.
  4. Sistem mengambil URL dari tab Chrome yang sedang aktif.
  5. Sistem menjalankan deteksi multi-faktor (`PhishingDetectionUtils.detectPhishing`):
     - Memeriksa protokol HTTPS, panjang URL, jumlah subdomain, dan penggunaan IP address.
     - Memeriksa adanya kata kunci mencurigakan (suspicious keywords) dan indikasi serangan homograph.
     - Memeriksa keberadaan karakter Cyrillic tersembunyi (homoglyph) dan Punycode (`xn--`).
  6. Sistem mengirimkan request ke Backend API (`POST /report/scan`) untuk melakukan klasifikasi dengan model Machine Learning.
  7. Sistem menerima hasil klasifikasi ML dan menggabungkannya ke dalam skor risiko total (skala 0 - 10).
  8. Sistem menampilkan hasil analisis di popup:
     - Label status (`AMAN`, `HATI-HATI`, `PERINGATAN`, `PHISHING TERDETEKSI`).
     - Level risiko (`SAFE`, `LOW`, `MEDIUM`, `HIGH`) beserta warna indikatornya.
     - Rincian parameter aturan yang terlanggar (misal: "URL tidak menggunakan HTTPS").
     - Tabel karakter homoglyph Cyrillic yang ditemukan (jika ada).
* **Alur Alternatif (Alternative Flow) - Backend API Offline**:
  - Pada langkah 6, jika koneksi ke Flask server gagal, sistem menangkap error tersebut.
  - Sistem menampilkan detail: *"AI Scanner tidak dapat diakses"*.
  - Sistem tetap menampilkan hasil kalkulasi risiko berdasarkan pemeriksaan aturan lokal (Offline Fallback Analysis) agar perlindungan dasar tetap berjalan.
* **Kondisi Akhir (Post-conditions)**: Pengguna mendapatkan informasi rincian analisis keamanan URL tersebut secara detail.

---

### 3. UC-03: Mendeteksi & Memblokir URL Phishing Real-time (Real-time Protection)
* **ID Use Case**: UC-03
* **Nama Use Case**: Mendeteksi dan Memblokir URL Phishing Secara Real-time
* **Aktor Utama**: Sistem (Ekstensi)
* **Aktor Pendukung**: Backend API (Flask Server)
* **Deskripsi**: Ekstensi memantau lalu lintas navigasi secara otomatis. Jika halaman yang dimuat terdeteksi dalam daftar cekkal (blacklist) atau terdeteksi berbahaya oleh aturan filter & model ML, akses langsung diblokir dan dialihkan ke halaman warning.
* **Kondisi Awal (Pre-conditions)**:
  - Ekstensi dalam status Aktif (`isEnabled = true`).
  - Pengguna memasukkan alamat website baru atau mengeklik suatu link.
* **Alur Utama (Main Flow)**:
  1. Pengguna memicu navigasi ke suatu URL web.
  2. Content Script (`content.js`) mendeteksi muatan awal halaman (pada event `DOMContentLoaded` atau `popstate`).
  3. Sistem memeriksa apakah status bypass untuk hostname tersebut aktif. Jika ya, akses langsung diizinkan dan alur selesai.
  4. Sistem memeriksa apakah domain URL terdaftar di blacklist lokal (`BLOCKED_URLS`):
     - Jika terdaftar, sistem langsung menghentikan muatan halaman (`window.stop()`) dan mengalihkan halaman ke `blocked.html` dengan alasan *"Domain terdaftar di blacklist lokal"* (loncat ke langkah 7).
  5. Sistem menjalankan pemeriksaan heuristik dan mengirim request klasifikasi URL ke ML Backend.
  6. Jika hasil analisa menyimpulkan tingkat risiko berbahaya (`danger` atau `warning`):
     - Sistem menghentikan pemuatan halaman (`window.stop()`).
     - Sistem mengalihkan tab ke halaman pemblokiran internal (`src/html/blocked.html`) dengan mengirimkan parameter URL target, hostname, dan alasan pemblokiran.
  7. Halaman peringatan (`blocked.html`) dimuat penuh, menampilkan pesan peringatan visual merah cerah bahwa situs tersebut berbahaya.
* **Kondisi Akhir (Post-conditions)**: Pengguna terhindar dari pemuatan kode phishing di browser mereka, halaman berbahaya berhasil dicegah.

---

### 4. UC-04: Mengabaikan Pemblokiran URL (Bypass Page Blocking)
* **ID Use Case**: UC-04
* **Nama Use Case**: Mengabaikan Pemblokiran URL (Bypass Page)
* **Aktor Utama**: Pengguna (User)
* **Deskripsi**: Pengguna tingkat lanjut memutuskan untuk mengabaikan peringatan Phishing Guard dan tetap melanjutkan navigasi ke situs web terkait.
* **Kondisi Awal (Pre-conditions)**: Pengguna sedang tertahan di halaman peringatan (`blocked.html`).
* **Alur Utama (Main Flow)**:
  1. Pengguna membaca pesan peringatan di halaman `blocked.html`.
  2. Pengguna mengeklik tautan/tombol **"Lanjutkan ke Halaman" (Bypass)**.
  3. Sistem memproses permintaan bypass:
     - Membuat kunci bypass khusus: `phishing-guard-bypass-[hostname]`.
     - Menyimpan flag tersebut dengan nilai `true` ke penyimpanan Chrome Local Storage.
  4. Sistem mengalihkan kembali tab browser ke URL asli website yang diblokir sebelumnya.
  5. Halaman web dimuat kembali, content script memeriksa keberadaan flag bypass, menemukan nilai `true`, dan mengizinkan pemuatan situs tanpa intervensi.
* **Kondisi Akhir (Post-conditions)**: Pengguna dapat mengakses situs web tersebut secara bebas. Flag bypass disimpan secara permanen di storage lokal pengguna kecuali jika data dibersihkan.

---

### 5. UC-05: Melaporkan Link Phishing (Report Phishing Link)
* **ID Use Case**: UC-05
* **Nama Use Case**: Melaporkan Link Phishing
* **Aktor Utama**: Pengguna (User)
* **Deskripsi**: Pengguna melaporkan situs mencurigakan secara manual melalui formulir laporan di popup ekstensi untuk dicatat ke database.
* **Kondisi Awal (Pre-conditions)**: Pengguna membuka UI Popup Utama.
* **Alur Utama (Main Flow)**:
  1. Pengguna mengeklik ikon Lapor (ikon clipboard `📋`) pada header popup.
  2. Sistem membuka modal formulir pelaporan (`reportModal`) dan otomatis mengisi kolom input URL dengan URL tab yang aktif saat ini.
  3. Pengguna mengisi data pelaporan:
     - URL target (dapat diubah jika diperlukan).
     - Memilih alasan pelaporan dari dropdown (Phishing, Malware, Scam, Spam, Fake Product, Other).
     - Menulis keterangan tambahan pada textarea deskripsi (opsional, maks 300 karakter).
     - Memasukkan email pelapor (opsional).
  4. Pengguna mencentang persetujuan privasi penggunaan data.
  5. Pengguna mengeklik tombol **"Kirim Laporan"**.
  6. Sistem memvalidasi data form:
     - Memastikan URL terisi dengan format protokol web valid (`http://` atau `https://`).
     - Memastikan alasan pelaporan sudah dipilih.
     - Memastikan checkbox persetujuan telah dicentang.
  7. Sistem memproses penyimpanan:
     - Data laporan (URL, alasan, deskripsi, email pelapor, timestamp, user agent) dimasukkan ke array `phishingReports` di `chrome.storage.local`.
  8. Sistem menampilkan pesan sukses di modal: *"Laporan Berhasil Dikirim"*.
  9. Sistem mengosongkan isi formulir dan otomatis menutup modal laporan setelah 2 detik untuk kembali ke halaman utama popup.
* **Alur Alternatif (Alternative Flow) - Validasi Gagal**:
  - Jika salah satu input tidak valid pada langkah 6, sistem menampilkan pesan error berwarna merah di bagian bawah formulir (misal: *"URL tidak valid. Silakan masukkan URL yang benar"*).
  - Tombol kirim diaktifkan kembali agar pengguna dapat memperbaiki data input.
* **Kondisi Akhir (Post-conditions)**: Laporan disimpan ke penyimpanan lokal ekstensi dan siap disinkronisasikan ke database pusat.

---

### 6. UC-06: Menganalisa Cyrillic (Cyrillic Decoder)
* **ID Use Case**: UC-06
* **Nama Use Case**: Menganalisa Cyrillic (Cyrillic Decoder)
* **Aktor Utama**: Pengguna (User)
* **Aktor Pendukung**: Backend API (Flask Server)
* **Deskripsi**: Pengguna memeriksa secara mendalam suatu teks atau URL untuk mendeteksi karakter homoglyph Cyrillic yang menyamar sebagai huruf Latin (misal huruf "о" Rusia dengan "o" Inggris).
* **Kondisi Awal (Pre-conditions)**: Pengguna membuka UI Popup Utama.
* **Alur Utama (Main Flow)**:
  1. Pengguna mengeklik tombol Cyrillic Decoder (ikon huruf `🔤`) di header popup.
  2. Sistem memuat view decoder (`src/html/cyrillic.html`).
  3. Pengguna memasukkan teks/URL yang dicurigai ke textarea input.
     * *Alternatif:* Pengguna dapat mengeklik tombol **"📋 URL Tab Ini"** untuk menyalin otomatis URL aktif saat ini ke kolom input.
  4. Sistem mengirimkan data input ke Backend Flask Server (`POST /cyrillic/analyze`).
  5. Backend memproses pencocokan karakter Unicode dan mengembalikan hasil analisis detail.
  6. Sistem memproses respons dari Backend dan merendernya ke UI:
     - Menampilkan teks yang sudah terkonversi (karakter homoglyph Cyrillic diganti ke Latin asli) di textarea output.
     - Menampilkan representasi Punycode (IDN) dari teks/URL jika terdeteksi.
     - Menampilkan indikator status bahaya/aman (Status Badge).
     - Menampilkan tabel detail karakter Cyrillic yang ditemukan (posisi, karakter Cyrillic, Latin ekuivalen, kode Unicode Hex, dan nama standar Unicode).
     - Menampilkan daftar visualisasi pill karakter (`a` -> `a`).
  7. Pengguna dapat mengeklik ikon salin (`📄`) untuk menyalin hasil teks Latin bersih atau representasi Punycode ke clipboard.
  8. Pengguna mengeklik tombol kembali (`←`) untuk kembali ke menu utama popup ekstensi.
* **Alur Alternatif (Alternative Flow) - Backend API Offline**:
  - Jika backend Flask offline, sistem melakukan pemetaan lokal menggunakan modul JavaScript internal (`_localAnalyze`).
  - Hasil analisis lokal tetap dirender di layar dengan menampilkan pesan peringatan tambahan: *"Analisis dilakukan secara offline (backend tidak dapat dihubungi)"*.
* **Kondisi Akhir (Post-conditions)**: Pengguna mengetahui secara visual letak kebohongan visual (homoglyph attack) dari URL/teks yang diinputkan.
