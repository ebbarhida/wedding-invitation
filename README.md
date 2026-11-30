# Aplikasi Undangan Nikah Web (GitHub Pages + Supabase Ready)

Aplikasi undangan pernikahan digital bergaya **editorial dark charcoal, bronze gold, & sand cream** (mobile-first `440px` portrait frame) lengkap dengan **Halaman Admin**, **Generator Link Tamu**, dan **Koneksi Database Supabase**.

## Struktur File
- `index.html` — Halaman utama undangan pernikahan (`?kpd=...&pesan=...` atau `?id=...`)
- `admin.html` — Halaman Admin (dilindungi sandi **`Ebbar`**) untuk mengelola ucapan/kehadiran (Pin, Balas, Edit, Sembunyikan, Hapus, Export CSV), tamu & pesan web, serta koneksi database
- `generator.html` — Generator link tamu personal, teks pengantar WhatsApp, dan QR Code tamu
- `supabase-setup.sql` — Script SQL siap pakai untuk membuat tabel `wishes`, `guests`, Row Level Security (RLS), dan fungsi RPC Admin di Supabase
- `css/styles.css` — Tema warna, tipografi, dan layout responsif
- `js/config.js` — Pusat konfigurasi konten mempelai, acara, rekening, galeri, serta koneksi database
- `js/store.js` — Adapter penyimpanan data (mendukung `localStorage` lokal & `Supabase` REST API)
- `js/app.js` — Logika interaktif undangan
- `js/admin.js` — Logika dashboard admin
- `js/audio.js` — Pemutar musik latar (MP3 atau instrumen piano Web Audio bawaan)
- `js/qrcode.js` — Generator QR Code murni JavaScript
- `assets/images/` — Foto editorial template

## Cara Menghubungkan ke Database (Supabase — Gratis & Cocok untuk GitHub Pages)
Karena **GitHub Pages** hanya melayani file statis (HTML/CSS/JS), penggunaan **Supabase** membuat data form Kehadiran, Pin/Hapus/Balasan Admin, serta Link & Pesan Tamu tersimpan permanen di cloud:

1. Buat akun dan project baru gratis di [supabase.com](https://supabase.com).
2. Di dashboard Supabase, buka menu **SQL Editor -> New query**.
3. Salin seluruh isi file `supabase-setup.sql`, tempel ke editor, lalu klik **Run**.
4. Buka **Project Settings -> API**, salin **Project URL** dan **anon public key**.
5. Anda bisa langsung menguji koneksi lewat `admin.html` (masuk dengan sandi `Ebbar`, buka tab **Koneksi Database & GitHub**), lalu tempel blok `storage` ke `js/config.js`:
   ```js
   storage: {
     mode: "supabase",
     supabaseUrl: "https://PROJECT_ID.supabase.co",
     supabaseAnonKey: "ANON_PUBLIC_KEY_ANDA",
     storageKeyWishes: "undangan_nikah_wishes_v1",
     storageKeyGuests: "undangan_nikah_guests_v1",
     storageKeyDbOverride: "undangan_nikah_db_override_v1",
   }
   ```

## Cara Upload ke GitHub & Aktifkan GitHub Pages
1. Buat repositori baru di GitHub (misalnya `undangan-pernikahan`).
2. Upload seluruh isi folder proyek ini (`index.html`, `admin.html`, `generator.html`, `css/`, `js/`, `assets/`, `supabase-setup.sql`, `README.md`) ke branch `main`.
3. Masuk ke **Settings -> Pages** di repositori GitHub, pilih **Source: Deploy from a branch**, pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
4. Setelah aktif, undangan bisa diakses lewat `https://username.github.io/nama-repo/?kpd=Bapak%20Budi`, dan halaman admin di `https://username.github.io/nama-repo/admin.html`.
