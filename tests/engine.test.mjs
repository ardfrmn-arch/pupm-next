import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { calcSizing, simulate24h } = require("../js/engine.js");

const res1 = calcSizing({
  beban: [
    { nama: "Lampu LED", daya: 12, qty: 6, jam: 10 },
    { nama: "Kulkas", daya: 85, qty: 1, jam: 12 },
    { nama: "Router", daya: 12, qty: 1, jam: 24 }
  ],
  psh: 4.85,
  effPct: 78,
  mode: "offgrid",
  vsys: 24,
  wpModul: 550,
  batType: "lifepo4",
  autonomy: 1,
  safetyPct: 125,
  tarif: 1445
});

assert.equal(res1.totalWh, 2028);
assert.equal(res1.peakW, 169);
assert.equal(res1.jumlahPanel, 1);
assert.equal(res1.pvAktualWp, 550);
assert.equal(res1.batRekAh, 150);
assert.equal(res1.invRekW, 500);
assert.equal(res1.mpptRekA, 40);

const res2 = calcSizing({
  beban: [{ nama: "AC", daya: 400, qty: 1, jam: 6 }],
  psh: 5.0,
  mode: "ongrid"
});
assert.equal(res2.batAh, 0);
assert.equal(res2.batRekAh, 0);

const sim1 = simulate24h(res1);
assert.equal(sim1.jam.length, 24);
assert.equal(sim1.minSocFloor, 20);

console.log("SEMUA PENGUJIAN ENGINE SOLARPLAN LULUS (3/3).");
