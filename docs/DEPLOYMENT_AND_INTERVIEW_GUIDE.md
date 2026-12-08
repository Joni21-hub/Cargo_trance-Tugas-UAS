# Panduan Cloud Deployment, Skenario Demo 5 Menit & Code Ownership Interview (UAS CargoTrace)

Dokumen ini disiapkan khusus untuk memenuhi **Fase 5 (Slide 18–24)** dari rubrik penilaian UAS *Web Programming 2*.

---

## 1. Server Produksi Aktif — Oracle Cloud Infrastructure (OCI) + MySQL 8 + SSL HTTPS

Aplikasi dan database produksi berjalan aman menggunakan **HTTPS (Let's Encrypt Certbot)** di **`https://mymeridian.my.id`** (`www.mymeridian.my.id` $\rightarrow$ Oracle Cloud Compute `168.110.216.40`) dengan **MySQL 8 (`cargotrace`)**.

### Cara Sinkronisasi Pembaruan Terbaru ke Server Oracle Cloud (`mymeridian.my.id`)
Setelah Anda melakukan `git commit` dan `git push` dari laptop ke GitHub, masuk ke server Oracle Cloud via SSH lalu jalankan perintah aman berikut (menggunakan `migrate --force` **tanpa** `migrate:fresh` agar data produksi Anda tidak terhapus):

```bash
cd /var/www/cargotrace
git pull origin main
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan optimize:clear
sudo -u www-data php artisan config:cache
sudo -u www-data php artisan route:cache
sudo -u www-data php artisan view:cache
sudo systemctl status meridian-wa-gateway.service --no-pager
```

### Alternatif Menjalankan via Docker Compose (Lokal / Penguji)
```bash
git clone https://github.com/Joni21-hub/Cargo_trance-Tugas-UAS.git
cd Cargo_trance-Tugas-UAS
cp .env.example .env
docker compose up -d --build
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate --seed --force
docker compose exec app php artisan config:cache
docker compose exec app php artisan route:cache
docker compose exec app php artisan view:cache
```

### Opsi B — Deployment Standar VPS Ubuntu (Nginx + PHP 8.3-FPM + MySQL 8 + Certbot SSL)
1. Pastikan variabel `.env` di server produksi:
   ```env
   APP_NAME="Meridian CargoTrace"
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://domain-anda.com

   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=cargotrace
   DB_USERNAME=cargotrace_user
   DB_PASSWORD=strong_password_here

   CARGOTRACE_DELAY_THRESHOLD=12
   CARGOTRACE_ENABLE_DEMO_TOOLS=true
   ```
2. Jalankan instalasi & optimasi:
   ```bash
   composer install --no-dev --optimize-autoloader
   php artisan key:generate --force
   php artisan migrate --seed --force
   php artisan optimize
   sudo certbot --nginx -d domain-anda.com
   ```

---

## 2. Alur Presentasi Live Demo 5 Menit (Tanpa Hambatan)

1. **Menit 1 — Shipper 5 Pulau & Sistem ID Buyer Unik (`/shipper`):**
   - Masuk sebagai salah satu akun Shipper Pulau (misal Sumatra: `shipper.sumatra@cargotrace.com` / `MRD-SHP-0008`, atau Jawa/Kalimantan/Sulawesi/Papua — password: `password`).
   - Klik **`+ Buat Pengiriman Baru`**, ketik **`MRD-BYR-0013`** pada kolom ID Buyer $\rightarrow$ klik **`Cek ID`** (tunjukkan privasi & kartu identitas Buyer terverifikasi), lalu kirim panggilan ke Operator Cabang.
2. **Menit 2 — Operator Cek Fisik & Validasi ISO 6346 (`/operator`):**
   - Masuk sebagai `operator@cargotrace.com` (`MRD-OPR-0002`, password: `password`).
   - Klik **`Selesai Cek Fisik → Input Manifest Resmi`** (ID Pengirim `MRD-SHP-0008` & ID Buyer `MRD-BYR-0013` otomatis terisi, nomor kontainer **ISO 6346** tervalidasi *check-digit*, serta 5 ceklis fisik dicentang). Simpan manifest resmi, lalu Shipper menyetujui data.
3. **Menit 3 — Buyer Setor Transfer Bank, Kunci Rekening Jaminan & Unduh Surat Resmi Pelabuhan A4 (`/buyer`):**
   - Masuk sebagai `buyer@cargotrace.com` (`password`).
   - Klik **`+ Setor Dana`** untuk simulasi **Transfer Bank (Dalam Negeri IDR / Luar Negeri USD)** ke nomor rekening penampung khusus Meridian (`TRF-...`), lalu bayar tagihan **Rekening Jaminan (Escrow 100%)**.
   - Buka menu **`Surat Pengambilan Pelabuhan`** $\rightarrow$ klik **`Cetak / Simpan PDF (A4)`** atau **`Unduh File Surat (.HTML)`** untuk menampilkan *Delivery Order (D/O) & Telex Release e-B/L* resmi berstempel pelabuhan & QR Verifikasi ISO 18004.
4. **Menit 4 — Bola Dunia 3D, 7 Titik Transit, Lompat Hari & Kendala `CUSTOMS_HOLD`:**
   - Klik baris pengiriman untuk menampilkan garis rute neon *spline* 3D, ikon Kapal/Pesawat berotasi otomatis, dan 7 tahap transit. Gunakan panah **`← Kemarin / Besok →`**.
   - Di `/operator` tab **Perjalanan, Kendala & Besok**, laporkan kendala **`CUSTOMS_HOLD`** (`+24 Jam`) $\rightarrow$ tunjukkan status otomatis menjadi **Terlambat**, `calculated_eta` mundur 24 jam, dan dana Escrow otomatis dibekukan (`FROZEN_ON_EXCEPTION`).
5. **Menit 5 — Grafik Chart.js Admin, Resolusi Kendala & Pencairan Dana (`/admin`):**
   - Buka `/admin` untuk melihat metrik **`On-Time Rate`**, **`Delay Rate`**, **`Exception Rate`**, serta grafik **Chart.js** (*Shipment by Status* & *Shipment by Carrier*).
   - Selesaikan kendala $\rightarrow$ Buyer menekan **`Barang Diterima`** $\rightarrow$ status **`DELIVERED`** (terminal) dan dana Escrow otomatis cair ke dompet Shipper!

---

## 3. Panduan Jawab Cepat *Code Ownership Interview* (Slide 19–20)

### Pertanyaan 1: Jelaskan perbedaan relasi Eloquent `hasMany`, `belongsTo`, dan `hasOne` di proyek ini!
- **`belongsTo` (`N:1`):** Model menyimpan *foreign key* di tabelnya sendiri. Contoh: di `app/Models/Shipment.php`, `customer()` (`belongsTo(User::class, 'customer_id')`), `buyer()`, `carrier()`, dan `originLocation()`.
- **`hasMany` (`1:N`):** Satu parent memiliki banyak baris histori/anak. Contoh: `Shipment::trackingEvents()` (`hasMany(TrackingEvent::class)`) dan `Shipment::exceptions()`—dipilih `1:N` agar riwayat titik perjalanan dan kendala bersifat *append-only* (tidak menimpa data lama).
- **`hasOne` (`1:1`):** Satu pengiriman hanya boleh memiliki tepat satu kontrak jaminan (`Shipment::escrow()` $\rightarrow$ `hasOne(EscrowTransaction::class)` dengan constraint `UNIQUE(shipment_id)` di database) agar tidak pernah terjadi tagihan ganda.

### Pertanyaan 2: Apa dampaknya jika `StoreShipmentRequest` (FormRequest) atau `ShipmentLifecycleService` dihapus?
- Jika **`StoreShipmentRequest` & `Iso6346Rule`** dihapus: kontainer palsu dengan *check-digit* salah, tanggal tiba yang lebih awal dari tanggal berangkat (`expected_arrival < expected_departure`), atau berat negatif bisa masuk ke database dan merusak perhitungan ETA serta dokumen pelabuhan.
- Jika **`ShipmentLifecycleService`** dihapus: pengiriman berstatus `CREATED` bisa langsung melompat ke `DELIVERED` tanpa verifikasi fisik/pengiriman nyata, atau pengiriman yang sudah `DELIVERED` bisa diubah mundur kembali sehingga memicu pencairan dana Escrow berulang kali.

### Pertanyaan 3 (Live Modification Challenge): *"Ubah batas keterlambatan (delay threshold) dari 12 jam menjadi 24 jam sekarang!"*
1. Buka file [config/cargotrace.php](file:///c:/xampp/htdocs/Cargo_trance/config/cargotrace.php) atau `.env`:
   - Ubah `CARGOTRACE_DELAY_THRESHOLD=24` di `.env` (dibaca langsung oleh `EtaCalculationService.php` melalui `config('cargotrace.delay_threshold_hours', 12)`!).
2. Jalankan `php artisan config:clear`.
3. Dampaknya: kendala dengan `impact_hours = 18` kini tidak lagi menandai `is_delayed = true`, sedangkan `impact_hours >= 24` tetap ditandai terlambat!

### Pertanyaan 4 (Live Modification Challenge): *"Tambahkan validasi atau transisi status baru secara langsung!"*
- Untuk aturan transisi status: buka `app/Services/ShipmentLifecycleService.php` pada konstanta matriks `$allowedTransitions`, tambahkan/ubah daftar transisi yang diizinkan.
- Untuk urutan kronologis checkpoint: buka `app/Services/TrackingEventService.php` pada method `recordEvent()` baris pengecekan `$incomingTime->lt($lastEvent->event_time)`.
