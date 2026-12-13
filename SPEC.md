# Booth Rush — Cloud9 × JetBrains, Kategori 3 (Event Mini Game)

Dipilih Eaglee 19 Nov 2026 ~21:53 WIB. Build setelah Kiroween (deadline 5 Des 2026).
Deadline submit Cloud9: 13 Jan 2027 02:00 WIB. Hadiah Kategori 3: juara $6.000 + $100 gift card + JetBrains All Products Pack 1 thn + tiket GDC + trip GDC; runner-up $2.000.

## Konsep (1 kalimat)
Minigame arcade web 60 detik buat booth Cloud9: klik target secepat-cepatnya, hindari jebakan, skor akhir + leaderboard lokal.

## Kenapa ide ini
- Paling gampang dieksekusi, paling umum di Kategori 3, dan paling cocok buat booth: 1 ronde < 1 menit, tanpa login, tanpa data eksternal.
- Pola build sama kayak MintGuard / MintDesk: Vite static, deploy gratis, video demo < 3 menit.
- Tanpa aset Riot: nama, artwork, dan presentasi orisinal semua (rules wajibkan ini untuk game).

## Gameplay (locked)
- Durasi: 60 detik, tombol Start besar (booth-friendly).
- Target muncul acak di grid/arena: target biasa +10, target emas +25 (jarang, cepat hilang), jebakan -15 (jangan diklik).
- Combo: klik benar beruntun x2, x3...; klik kosong / jebakan reset combo.
- Kesulitan naik: spawn makin cepat tiap 15 detik.
- Akhir: skor, akurasi, best combo, rank (Bronze/Silver/Gold/Cloud9). Leaderboard lokal (localStorage, top 10 + nama/inisial).
- Layar attract: judul + "Tap to Play" buat booth idle.

## Tech
- Vite + vanilla JS/TS, static site (tanpa backend, tanpa wallet, tanpa login).
- JetBrains: WebStorm + Junie (AI Coding Agent) — Rider direkomendasikan rules untuk Kategori 3 tapi WebStorm tetap tool JetBrains yang valid; commit folder `.idea` sebagai bukti pemakaian tool.
- Bonus $1.000: tulis `AI_SHOWCASE.md` di repo — cerita workflow pakai Junie/WebStorm.
- Repo publik GitHub + lisensi Apache-2.0 (pola sama kayak MintGuard), README + instruksi jalanin.
- Deploy: hosting statis gratis. Video demo < 3 menit, YouTube publik, narasi Inggris (pola video MintGuard).

## Kriteria juri yang dikejar
1. Technological Implementation — pemakaian JetBrains nyata (Junie + .idea ter-commit).
2. Design — UI booth: besar, kontras, gampang dibaca dari jauh.
3. Potential Impact — game booth yang beneran bisa dimainin pengunjung, bukan demo klik-klik.
4. Quality of the Idea — scoring combo + target emas + leaderboard lokal.
5. Presentation — video nunjukin 1 ronde penuh end-to-end.

## Rencana build (setelah Kiroween)
1. Scaffold Vite + game core (spawn, skor, combo, timer).
2. UI booth + leaderboard lokal + layar attract.
3. Polish: suara (opsional, toggle), animasi, responsif mobile/desktop.
4. Test: build exit 0, main 1 ronde penuh, cek di browser.
5. Repo publik + deploy + video demo < 3 menit + submit Devpost (hanya setelah Eaglee bilang ya di chat ini).

## Yang TIDAK dilakukan
- Tanpa daftar/submit sebelum Eaglee bilang ya.
- Tanpa aset/logo/nama VALORANT atau LoL, tanpa data GRID (opsional, tidak dipakai).
- Tanpa seed/private key, tanpa wallet, tanpa transaksi.
