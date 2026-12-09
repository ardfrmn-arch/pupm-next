/* data.js - Preset beban listrik, kota offline Indonesia, dan acuan biaya PLTS */

const PRESET_BEBAN = [
  { nama: "Lampu LED 12W", daya: 12, qty: 6, jam: 10 },
  { nama: "Kulkas 1 Pintu", daya: 85, qty: 1, jam: 12 },
  { nama: "Kipas Angin", daya: 45, qty: 2, jam: 8 },
  { nama: "TV LED 32 inch", daya: 55, qty: 1, jam: 5 },
  { nama: "Router Wi-Fi", daya: 12, qty: 1, jam: 24 },
  { nama: "Laptop + Charger HP", daya: 65, qty: 1, jam: 6 },
  { nama: "Pompa Air 125W", daya: 125, qty: 1, jam: 1.5 },
  { nama: "Rice Cooker", daya: 350, qty: 1, jam: 1 },
  { nama: "AC 1/2 PK Inverter", daya: 400, qty: 1, jam: 6 },
  { nama: "Mesin Cuci", daya: 250, qty: 1, jam: 1 },
  { nama: "Dispenser Air", daya: 190, qty: 1, jam: 2 },
  { nama: "PC Desktop", daya: 180, qty: 1, jam: 6 }
];

const DEFAULT_BEBAN_RUMAH = [
  { nama: "Lampu LED 12W", daya: 12, qty: 6, jam: 10 },
  { nama: "Kulkas 1 Pintu", daya: 85, qty: 1, jam: 12 },
  { nama: "Kipas Angin", daya: 45, qty: 2, jam: 8 },
  { nama: "Router Wi-Fi", daya: 12, qty: 1, jam: 24 },
  { nama: "Laptop + Charger HP", daya: 65, qty: 1, jam: 6 }
];

/* Nilai PSH bulanan (kWh/m2/hari) untuk fallback offline di beberapa kota Indonesia */
const PRESET_KOTA = [
  {
    nama: "Semarang, Jawa Tengah",
    lat: -6.9932, lon: 110.4203, psh: 4.85,
    bulanan: [4.35, 4.48, 4.78, 4.92, 4.98, 4.90, 5.10, 5.35, 5.42, 5.20, 4.55, 4.18]
  },
  {
    nama: "Jakarta, DKI Jakarta",
    lat: -6.2088, lon: 106.8456, psh: 4.72,
    bulanan: [4.20, 4.35, 4.68, 4.85, 4.88, 4.78, 4.95, 5.15, 5.20, 4.95, 4.48, 4.15]
  },
  {
    nama: "Surabaya, Jawa Timur",
    lat: -7.2575, lon: 112.7521, psh: 5.12,
    bulanan: [4.55, 4.70, 4.95, 5.12, 5.18, 5.10, 5.32, 5.65, 5.80, 5.62, 4.98, 4.48]
  },
  {
    nama: "Bandung, Jawa Barat",
    lat: -6.9175, lon: 107.6191, psh: 4.58,
    bulanan: [4.10, 4.25, 4.52, 4.70, 4.78, 4.72, 4.88, 5.05, 5.02, 4.75, 4.25, 3.95]
  },
  {
    nama: "Denpasar, Bali",
    lat: -8.6705, lon: 115.2126, psh: 5.28,
    bulanan: [4.75, 4.92, 5.15, 5.30, 5.28, 5.15, 5.30, 5.65, 5.88, 5.82, 5.32, 4.85]
  },
  {
    nama: "Kupang, NTT",
    lat: -10.1772, lon: 123.6070, psh: 5.75,
    bulanan: [5.10, 5.20, 5.55, 5.78, 5.72, 5.55, 5.75, 6.18, 6.45, 6.42, 5.92, 5.38]
  },
  {
    nama: "Makassar, Sulawesi Selatan",
    lat: -5.1477, lon: 119.4327, psh: 5.18,
    bulanan: [4.40, 4.65, 4.98, 5.22, 5.20, 5.05, 5.28, 5.72, 5.95, 5.85, 5.20, 4.62]
  },
  {
    nama: "Medan, Sumatera Utara",
    lat: 3.5952, lon: 98.6722, psh: 4.65,
    bulanan: [4.55, 4.88, 4.95, 4.82, 4.75, 4.70, 4.68, 4.62, 4.50, 4.45, 4.42, 4.48]
  }
];

const BULAN_LABEL = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const HARGA_REF = {
  panelPerWp: 5500,
  lifepo4PerWh: 2600,
  vrlaPerWh: 1500,
  inverterPerW: 1200,
  mpptPerA: 25000,
  bosRatio: 0.18
};
