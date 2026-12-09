// _lib.js - Helper Cloudflare Pages Functions untuk SolarPlan
// Binding opsional (Cloudflare Pages -> Settings -> Bindings):
//   KV namespace : SOLAR_CACHE (cache data iradiasi NASA POWER 30 hari)

export const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extra
    }
  });

export const bad = (pesan, status = 400) => json({ ok: false, pesan }, status);

export async function fetchWithTimeout(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: { "User-Agent": "SolarPlan-PWA/1.0 (Teknik Elektro UNDIP)" },
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

export function roundCoord(val) {
  return Math.round(Number(val) * 100) / 100;
}
