// GET /api/solar?lat=-6.99&lon=110.42
// Proxy ke NASA POWER Climatology API (ALLSKY_SFC_SW_DWN) dengan cache Cloudflare KV 30 hari.
import { json, bad, fetchWithTimeout, roundCoord } from "../_lib.js";

const MONTH_KEYS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return bad("Latitude tidak valid (-90 sampai 90).", 400);
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) return bad("Longitude tidak valid (-180 sampai 180).", 400);

  const rLat = roundCoord(lat);
  const rLon = roundCoord(lon);
  const cacheKey = `nasa:${rLat},${rLon}`;

  if (env?.SOLAR_CACHE) {
    try {
      const cached = await env.SOLAR_CACHE.get(cacheKey, "json");
      if (cached && cached.psh) {
        return json({ ok: true, ...cached, cached: true });
      }
    } catch { /* lanjut fetch live jika cache gagal */ }
  }

  try {
    const apiUrl = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN&community=RE&longitude=${rLon}&latitude=${rLat}&format=JSON`;
    const r = await fetchWithTimeout(apiUrl, 18000);
    if (!r.ok) return bad("NASA POWER gagal merespons (HTTP " + r.status + ").", 502);

    const raw = await r.json();
    const param = raw?.properties?.parameter?.ALLSKY_SFC_SW_DWN;
    if (!param) return bad("Data iradiasi tidak tersedia untuk koordinat ini.", 502);

    const bulanan = MONTH_KEYS.map((k) => {
      const v = Number(param[k]);
      return Number.isFinite(v) && v > 0 ? Number(v.toFixed(2)) : 4.5;
    });
    const ann = Number(param.ANN);
    const psh = Number.isFinite(ann) && ann > 0
      ? Number(ann.toFixed(2))
      : Number((bulanan.reduce((a, b) => a + b, 0) / 12).toFixed(2));

    const payload = { lat: rLat, lon: rLon, psh, bulanan, source: "NASA POWER", ts: Date.now() };

    if (env?.SOLAR_CACHE) {
      await env.SOLAR_CACHE.put(cacheKey, JSON.stringify(payload), {
        expirationTtl: 60 * 60 * 24 * 30
      }).catch(() => {});
    }

    return json({ ok: true, ...payload, cached: false });
  } catch (e) {
    if (e?.name === "AbortError") return bad("NASA POWER belum merespons dalam 18 detik.", 504);
    return bad("Gagal mengambil data iradiasi NASA POWER.", 502);
  }
}
