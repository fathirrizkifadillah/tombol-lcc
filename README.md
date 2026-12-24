# 🔔 Tombol LCC (Lomba Cerdas Cermat)

Aplikasi tombol buzzer real-time super ringan untuk Lomba Cerdas Cermat (1 Laptop Host + banyak HP Peserta).

## ✨ Fitur
- **Real-time & Anti-Rebutan (Atomic Lock)**: HP pertama yang menyentuh server langsung terkunci sebagai pemenang, semua HP lain otomatis terkunci (`TERKUNCI`) dan menampilkan siapa yang mencet duluan.
- **Efek Suara Bel / Buzzer di Laptop**: Tersedia pilihan *Bel LCC*, *Buzzer Game*, dan *Chime Modern* (100% offline pakai Web Audio API).
- **QR Code Otomatis**: Scan langsung dari HP peserta tanpa perlu mengetik alamat manual (mendukung 1 WiFi lokal maupun link Tunneling).
- **Selisih Waktu (Runner-up)**: Jika ada peserta lain yang mencet tipis setelah pemenang, layar Host menampilkan selisih waktunya (misal `+0.08 dtk`).
- **Shortcut Reset**: Tekan tombol **`Spasi`** atau **`R`** di keyboard laptop untuk reset ronde dengan cepat.

## 🚀 Cara Menjalankan

1. Install dependencies (cukup sekali):
   ```bash
   npm install
   ```

2. Jalankan server:
   ```bash
   npm start
   ```

3. Buka **Layar Laptop (Host)** di browser:
   ```
   http://localhost:3000
   ```
   *(Klik "Tes Suara" sekali agar browser mengizinkan suara bel otomatis).*

4. Hubungkan **HP Peserta**:
   - **Cara 1 — 1 WiFi / Hotspot yang sama (Paling cepat, tanpa internet pun jalan):**
     Scan QR Code di layar Laptop pakai kamera HP.
   - **Cara 2 — Beda jaringan pakai Tunneling:**
     Buka terminal baru, jalankan salah satu:
     ```bash
     npx cloudflared tunnel --url http://localhost:3000
     ```
     atau
     ```bash
     ngrok http 3000
     ```
     Lalu tempel link `https://...` di bagian **"Pakai Tunneling?"** pada layar Laptop supaya QR Code otomatis ikut berubah!
