// GET /api/geocode?q=Semarang
// Proxy ke Open-Meteo Geocoding API untuk mengambil koordinat kota.
import { json, bad, fetchWithTimeout } from "../_lib.js";

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim();
  if (!q) return bad("Parameter q wajib diisi.", 400);
  if (q.length > 100) return bad("Nama lokasi terlalu panjang.", 400);

  try {
    const target = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=id&format=json`;
    const r = await fetchWithTimeout(target, 10000);
    if (!r.ok) return bad("Layanan geocoding gagal merespons (HTTP " + r.status + ").", 502);

    const data = await r.json();
    const first = data?.results?.[0];
    if (!first) return bad("Lokasi '" + q + "' tidak ditemukan.", 404);

    return json({
      ok: true,
      nama: [first.name, first.admin1, first.country].filter(Boolean).join(", "),
      lat: first.latitude,
      lon: first.longitude
    });
  } catch (e) {
    if (e?.name === "AbortError") return bad("Waktu tunggu layanan geocoding habis.", 504);
    return bad("Gagal menghubungi layanan geocoding.", 502);
  }
}
