# PRD: PCS-ERP Sync REST API (Hostinger PHP + MySQL)

## 1. Tujuan & Ruang Lingkup
Dokumen ini khusus mendefinisikan spesifikasi **Backend REST API** standalone untuk kebutuhan sinkronisasi asinkron (*Outbox → Cloud Queue → Inbox*) dokumen **PCS-ERP** antara divisi Gudang (`ORDER`, `DELIVERY_NOTE`) dan Finance (`INVOICE`).

API ini berjalan terpisah di **subdomain khusus** pada **Hostinger Shared Hosting** (bukan VPS), menggunakan **MySQL (phpMyAdmin)**, dan dikelola melalui **GitHub + `git pull` via SSH**.

---

## 2. Environment, Tech Stack & Deployment

### A. Tech Stack
- **Runtime**: **Native PHP 8.1+ (atau 8.2/8.3)** bawaan Hostinger.
- **Database**: **MySQL / MariaDB** diakses via **PDO** (*Prepared Statements*).
- **Web Server Routing**: Apache/LiteSpeed `.htaccess` mengarahkan seluruh request `/api/*` ke `public/index.php`.
- **Alasan memilih Native PHP + PDO (tanpa framework berat)**:
  - *Zero external dependencies*: Tidak perlu `composer install` atau folder `vendor/` besar di server saat `git pull` via SSH.
  - Tetap modular dan bersih (`Database`, `Auth`, `Response`, `DocumentController`, `AuthController`).
  - Sangat ringan dan stabil untuk 7 endpoint JSON di Shared Hosting.

### B. Alur Deployment (GitHub + SSH Hostinger)
1. **Lokal**: Coding & push ke repo GitHub (mis. `pcs-erp-sync-api`).
2. **Server (Hostinger SSH)**:
   - Pertama kali: `git clone` repo ke folder subdomain (atau arahkan Document Root subdomain ke folder `public/`).
   - Update berikutnya: masuk via SSH → `cd` ke folder project → `git pull origin main`.
3. **Konfigurasi Sensitif**:
   - File `config.php` (isi host/nama DB, user/pass MySQL) dimasukkan ke `.gitignore`.
   - Repo hanya menyimpan `config.example.php` sebagai template; di server cukup `cp config.example.php config.php` sekali saja.
4. **Database (phpMyAdmin)**:
   - Repo menyertakan `database/schema.sql` yang tinggal di-**Import** langsung lewat tab *Import* / *SQL* di **phpMyAdmin**.

---

## 3. Struktur Direktori Project API

```text
pcs-erp-sync-api/
├── .gitignore                 # ignore config.php
├── config.example.php         # template koneksi DB & pengaturan token
├── database/
│   └── schema.sql             # skema 3 tabel MySQL siap import di phpMyAdmin
├── public/
│   ├── .htaccess              # rewrite semua request ke index.php + pass Authorization header
│   └── index.php              # entry point & router
└── src/
    ├── Database.php           # singleton koneksi PDO MySQL
    ├── Response.php           # helper JSON response & HTTP status code
    ├── AuthMiddleware.php     # validasi Bearer Token & expiry
    ├── AuthController.php     # login, me, logout
    └── DocumentController.php # upload, list, pull, delete
```

> **Catatan `.htaccess`**: Pada Apache/LiteSpeed shared hosting, sertakan `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]` agar header `Authorization: Bearer ...` tidak terpotong sebelum dibaca PHP.

---

## 4. Desain Database MySQL (`database/schema.sql`)

### 1. `api_users`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `INT AUTO_INCREMENT PRIMARY KEY` | ID internal user |
| `username` | `VARCHAR(64) UNIQUE NOT NULL` | Username login |
| `password_hash` | `VARCHAR(255) NOT NULL` | Hash bcrypt (`password_hash`) |
| `display_name` | `VARCHAR(120) NOT NULL` | Nama tampilan user/divisi |
| `division` | `ENUM('gudang','finance','all') NOT NULL DEFAULT 'all'` | Hak akses divisi |
| `is_active` | `TINYINT(1) NOT NULL DEFAULT 1` | `1` aktif, `0` nonaktif |
| `created_at` | `DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP` | Waktu dibuat |

### 2. `api_tokens`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `INT AUTO_INCREMENT PRIMARY KEY` | ID token |
| `user_id` | `INT NOT NULL` | FK → `api_users(id) ON DELETE CASCADE` |
| `token_hash` | `CHAR(64) UNIQUE NOT NULL` | SHA-256 dari Bearer token asli |
| `device_name` | `VARCHAR(120) NULL` | Nama PC/perangkat (opsional) |
| `expires_at` | `DATETIME NOT NULL` | Masa berlaku token (default +30 hari) |
| `last_used_at` | `DATETIME NULL` | Terakhir dipakai request |
| `created_at` | `DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP` | Waktu login |

### 3. `sync_documents`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `INT AUTO_INCREMENT PRIMARY KEY` | ID antrean |
| `doc_kind` | `ENUM('ORDER','DELIVERY_NOTE') NOT NULL` | Jenis dokumen sumber |
| `doc_no` | `VARCHAR(100) NOT NULL` | Nomor dokumen (mis. `001/PCS-SJ/XII/2026`) |
| `doc_tgl` | `DATE NOT NULL` | Tanggal dokumen (`YYYY-MM-DD`) |
| `doc_type` | `ENUM('in','out') NOT NULL` | Arah transaksi (`in` = beli/masuk, `out` = jual/keluar) |
| `partner_nama` | `VARCHAR(200) NULL` | Nama Customer/Supplier untuk filter cepat |
| `payload_json` | `LONGTEXT NOT NULL` | JSON utuh `TransferDocumentPayload` |
| `status` | `ENUM('pending','pulled') NOT NULL DEFAULT 'pending'` | Status antrean |
| `uploaded_by` | `VARCHAR(64) NOT NULL` | Username pengirim |
| `uploaded_at` | `DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP` | Waktu upload/update terakhir |
| `pulled_by` | `VARCHAR(64) NULL` | Username penarik |
| `pulled_at` | `DATETIME NULL` | Waktu ditarik |

- **Constraints & Indexes**:
  - `UNIQUE KEY uniq_doc (doc_kind, doc_no)` → upload ulang dokumen yang sama melakukan `ON DUPLICATE KEY UPDATE` (memperbarui `payload_json` & mereset `status = 'pending'` jika direvisi).
  - `INDEX idx_status_tgl (status, doc_tgl)` → mempercepat query daftar antrean di Mode 2.

---

## 5. Kontrak Endpoint REST API

Format respons standar:
- **Sukses**: `{ "ok": true, "data": { ... } }`
- **Gagal**: `{ "ok": false, "error": "Pesan error yang jelas" }`

### 1. `GET /api/health` *(Publik)*
- **Tujuan**: Memastikan API & koneksi DB aktif.
- **Response `200`**: `{ "ok": true, "data": { "service": "pcs-erp-sync-api", "status": "up" } }`

### 2. `POST /api/auth/login` *(Publik)*
- **Body**: `{ "username": "...", "password": "...", "device_name": "PC-GUDANG-01" }`
- **Logika**: Validasi `username` aktif & `password_verify()`, buat random token (`bin2hex(random_bytes(32))`), simpan `hash('sha256', $token)` ke `api_tokens` dengan `expires_at = +30 hari`.
- **Response `200`**: `{ "ok": true, "data": { "token": "<plain_token>", "expires_at": "YYYY-MM-DD HH:MM:SS", "user": { "username": "...", "display_name": "...", "division": "..." } } }`
- **Response `401`**: `{ "ok": false, "error": "Username atau password salah." }`

### 3. `GET /api/auth/me` *(Protected)*
- **Header**: `Authorization: Bearer <token>`
- **Response `200`**: `{ "ok": true, "data": { "user": { "username": "...", "display_name": "...", "division": "..." } } }`

### 4. `POST /api/auth/logout` *(Protected)*
- **Header**: `Authorization: Bearer <token>`
- **Logika**: Hapus baris token saat ini dari `api_tokens`.
- **Response `200`**: `{ "ok": true, "data": { "logged_out": true } }`

### 5. `POST /api/documents/upload` *(Protected)*
- **Header**: `Authorization: Bearer <token>`
- **Body**:
  ```json
  {
    "doc_kind": "DELIVERY_NOTE",
    "doc_no": "001/PCS-SJ/XII/2026",
    "doc_tgl": "2026-12-08",
    "doc_type": "out",
    "partner_nama": "PT Contoh",
    "payload": { "...": "TransferDocumentPayload" }
  }
  ```
- **Validasi**: `doc_kind` valid, `doc_no` & `doc_tgl` tidak kosong, `payload` valid JSON object/array `items`.
- **Logika**: `INSERT ... ON DUPLICATE KEY UPDATE` ke `sync_documents` dengan `status = 'pending'`, `uploaded_by = $authUser['username']`, `uploaded_at = NOW()`.
- **Response `200`**: `{ "ok": true, "data": { "id": 12, "doc_no": "001/PCS-SJ/XII/2026", "status": "pending" } }`

### 6. `GET /api/documents` *(Protected)*
- **Header**: `Authorization: Bearer <token>`
- **Query Params (opsional)**:
  - `status`: `pending` | `pulled` | `all` (default `pending`)
  - `doc_kind`: `ORDER` | `DELIVERY_NOTE`
  - `start_date`, `end_date`: `YYYY-MM-DD`
  - `search`: cocokkan ke `doc_no` atau `partner_nama`
- **Response `200`**: Daftar metadata dokumen (tanpa `payload_json` agar respons ringan & cepat):
  `{ "ok": true, "data": { "items": [ { "id": 12, "doc_kind": "...", "doc_no": "...", "doc_tgl": "...", "doc_type": "...", "partner_nama": "...", "status": "pending", "uploaded_by": "...", "uploaded_at": "...", "pulled_by": null, "pulled_at": null } ] } }`

### 7. `POST /api/documents/{id}/pull` *(Protected)*
- **Header**: `Authorization: Bearer <token>`
- **Logika**: Ambil baris `sync_documents` berdasarkan `id`, update `status = 'pulled'`, `pulled_by = $authUser['username']`, `pulled_at = NOW()`, lalu kembalikan `payload` lengkap hasil `json_decode(payload_json)`.
- **Response `200`**: `{ "ok": true, "data": { "id": 12, "doc_kind": "...", "doc_no": "...", "status": "pulled", "payload": { ... } } }`
- **Response `404`**: `{ "ok": false, "error": "Dokumen tidak ditemukan." }`

---

## 6. Kriteria Selesai (Acceptance Criteria)
1. `database/schema.sql` dapat di-import mulus di **phpMyAdmin** tanpa error.
2. Repo dapat di-`git pull` via SSH di Hostinger dan langsung berjalan tanpa perlu instalasi dependency tambahan.
3. Request ke endpoint `/api/documents*` tanpa Bearer Token yang valid mengembalikan `401 Unauthorized`.
4. Alur end-to-end dapat diuji mandiri menggunakan `curl` / Postman: `login` → `upload` dokumen → `list` (`status=pending`) → `pull` (mengembalikan `payload` utuh & status berubah menjadi `pulled`) → `logout`.
