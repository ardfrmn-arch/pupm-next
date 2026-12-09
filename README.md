# SolarPlan

Aplikasi PWA dan Android (TWA) untuk menghitung kapasitas komponen PLTS (panel surya, baterai, inverter, MPPT) serta menyimulasikan neraca energi bulanan dan 24 jam berbasis data radiasi matahari NASA POWER.

## Fitur Utama
- Integrasi NASA POWER Climatology API dan Open-Meteo Geocoding, lengkap dengan cache Cloudflare Workers KV (30 hari) serta preset kota offline.
- Perhitungan sizing Off-Grid dan On-Grid (12V, 24V, 48V; baterai LiFePO4 dan VRLA) beserta estimasi biaya dan balik modal (ROI).
- Grafik SVG native (offline-ready) untuk perbandingan produksi bulanan terhadap beban serta simulasi State of Charge (SoC) baterai 24 jam.
- Penyimpanan proyek lokal (`localStorage`), ekspor JSON, dan cetak laporan PDF.

## Deploy ke Cloudflare Pages
1. Pastikan seluruh isi folder ini berada langsung di root repositori GitHub.
2. Buka Cloudflare Dashboard, pilih **Workers & Pages -> Create -> Pages -> Import an existing Git repository**.
3. Biarkan **Build command** kosong dan **Build output directory** `/` (kosong), lalu klik **Save and Deploy**.
4. (Opsional) Buat KV Namespace `solarplan-cache` dan tambahkan binding bernama `SOLAR_CACHE` di **Settings -> Bindings**.

## Kemas ke APK Android (PWABuilder)
1. Buka https://www.pwabuilder.com dan masukkan URL situs live Anda.
2. Pilih **Package for Stores -> Android (TWA)** lalu unduh paket APK.
3. Salin isi `assetlinks.json` hasil unduhan ke `.well-known/assetlinks.json`, lalu push ulang ke GitHub.
