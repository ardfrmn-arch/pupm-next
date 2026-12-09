/* engine.js - Modul perhitungan sizing PLTS dan simulasi 24 jam (Browser & Node.js) */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SolarEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DOD_MAP = { lifepo4: 0.80, vrla: 0.50 };
  const INV_EFF = 0.90;

  function roundToStep(val, step) {
    return Math.ceil(val / step) * step;
  }

  function calcSizing(input, hargaRef) {
    const beban = Array.isArray(input.beban) ? input.beban : [];
    const psh = Math.max(1, Number(input.psh) || 4.5);
    const effSys = Math.min(0.95, Math.max(0.50, (Number(input.effPct) || 78) / 100));
    const mode = input.mode === "ongrid" ? "ongrid" : "offgrid";
    const vsys = [12, 24, 48].includes(Number(input.vsys)) ? Number(input.vsys) : 24;
    const wpModul = Math.max(50, Number(input.wpModul) || 550);
    const batType = input.batType === "vrla" ? "vrla" : "lifepo4";
    const dod = DOD_MAP[batType];
    const autonomy = Math.max(0.5, Number(input.autonomy) || 1);
    const safety = Math.max(1.0, (Number(input.safetyPct) || 125) / 100);
    const tarif = Math.max(0, Number(input.tarif) || 1445);

    const hRef = hargaRef || {
      panelPerWp: 5500,
      lifepo4PerWh: 2600,
      vrlaPerWh: 1500,
      inverterPerW: 1200,
      mpptPerA: 25000,
      bosRatio: 0.18
    };

    let totalWh = 0;
    let peakW = 0;
    for (const b of beban) {
      const daya = Math.max(0, Number(b.daya) || 0);
      const qty = Math.max(0, Number(b.qty) || 0);
      const jam = Math.min(24, Math.max(0, Number(b.jam) || 0));
      totalWh += daya * qty * jam;
      peakW += daya * qty;
    }

    const pvIdealWp = totalWh > 0 ? totalWh / (psh * effSys) : 0;
    const jumlahPanel = pvIdealWp > 0 ? Math.ceil(pvIdealWp / wpModul) : 0;
    const pvAktualWp = jumlahPanel * wpModul;
    const prodHarianWh = pvAktualWp * psh * effSys;

    let batAh = 0;
    let batWh = 0;
    let batRekAh = 0;
    if (mode === "offgrid" && totalWh > 0) {
      batAh = (totalWh * autonomy) / (vsys * dod * INV_EFF);
      batRekAh = roundToStep(batAh, 50);
      batWh = batRekAh * vsys;
    }

    const invMinW = peakW > 0 ? Math.ceil(peakW * safety) : 0;
    const invRekW = invMinW > 0 ? roundToStep(invMinW, 500) : 0;

    const mpptMinA = pvAktualWp > 0 ? Math.ceil((pvAktualWp / vsys) * safety) : 0;
    const mpptRekA = mpptMinA > 0 ? roundToStep(mpptMinA, 20) : 0;

    const biayaPanel = pvAktualWp * hRef.panelPerWp;
    const biayaBat = mode === "offgrid"
      ? batWh * (batType === "lifepo4" ? hRef.lifepo4PerWh : hRef.vrlaPerWh)
      : 0;
    const biayaInv = invRekW * hRef.inverterPerW;
    const biayaMppt = mode === "offgrid" ? mpptRekA * hRef.mpptPerA : 0;
    const capex = Math.round((biayaPanel + biayaBat + biayaInv + biayaMppt) * (1 + hRef.bosRatio));

    const hematHarianKwh = Math.min(totalWh, prodHarianWh) / 1000;
    const hematBulanRp = Math.round(hematHarianKwh * 30 * tarif);
    const roiTahun = hematBulanRp > 0 ? capex / (hematBulanRp * 12) : null;

    const pshBulanan = Array.isArray(input.pshBulanan) && input.pshBulanan.length === 12
      ? input.pshBulanan
      : Array(12).fill(psh);
    const produksiBulananKwh = pshBulanan.map((p) => Number(((pvAktualWp * p * effSys) / 1000).toFixed(2)));

    return {
      totalWh,
      totalKwh: Number((totalWh / 1000).toFixed(2)),
      peakW,
      pvIdealWp: Math.round(pvIdealWp),
      jumlahPanel,
      wpModul,
      pvAktualWp,
      prodHarianKwh: Number((prodHarianWh / 1000).toFixed(2)),
      mode,
      vsys,
      batType,
      dod,
      batAh: Math.round(batAh),
      batRekAh,
      batKwh: Number((batWh / 1000).toFixed(2)),
      invMinW,
      invRekW,
      mpptMinA,
      mpptRekA,
      capex,
      hematBulanRp,
      roiTahun: roiTahun ? Number(roiTahun.toFixed(1)) : null,
      produksiBulananKwh
    };
  }

  function simulate24h(res) {
    const jam = [];
    const totalWh = res.totalWh;
    const prodWh = res.prodHarianKwh * 1000;

    const loadWeights = [];
    for (let h = 0; h < 24; h++) {
      loadWeights.push(h >= 6 && h < 18 ? 0.35 / 12 : 0.65 / 12);
    }

    const pvRaw = [];
    let pvSum = 0;
    for (let h = 0; h < 24; h++) {
      const val = h >= 6 && h <= 17 ? Math.sin(((h - 5.5) / 12) * Math.PI) : 0;
      pvRaw.push(Math.max(0, val));
      pvSum += Math.max(0, val);
    }

    const batCapWh = res.batKwh * 1000;
    const minSoc = (1 - res.dod) * 100;
    let soc = res.mode === "offgrid" && batCapWh > 0 ? 70 : 0;
    let minReached = soc;

    for (let h = 0; h < 24; h++) {
      const pvW = pvSum > 0 ? (pvRaw[h] / pvSum) * prodWh : 0;
      const loadW = loadWeights[h] * totalWh;
      const netWh = pvW - loadW;

      if (res.mode === "offgrid" && batCapWh > 0) {
        const deltaSoc = (netWh / batCapWh) * 100;
        soc = Math.max(0, Math.min(100, soc + deltaSoc));
        if (soc < minReached) minReached = soc;
      }

      jam.push({
        jam: h,
        pvW: Math.round(pvW),
        loadW: Math.round(loadW),
        soc: Number(soc.toFixed(1))
      });
    }

    return {
      jam,
      minSocFloor: Math.round(minSoc),
      minSocReached: Number(minReached.toFixed(1)),
      aman: res.mode === "ongrid" || minReached >= minSoc
    };
  }

  return { calcSizing, simulate24h };
});
