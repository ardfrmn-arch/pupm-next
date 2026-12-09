/* app.js - Antarmuka SolarPlan PWA */
(function () {
  "use strict";

  const LS_PROYEK = "solarplan_proyek_v1";
  let beban = DEFAULT_BEBAN_RUMAH.map((b) => ({ ...b }));
  let pshBulanan = PRESET_KOTA[0].bulanan.slice();
  let sumberData = "Preset offline (Semarang)";
  let lastResult = null;

  const $ = (id) => document.getElementById(id);
  const rp = (n) => "Rp " + (Math.round(+n) || 0).toLocaleString("id-ID");
  const numId = (n, d = 2) => Number(n || 0).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t._t);
    t._t = setTimeout(() => (t.hidden = true), 2400);
  }

  function setStatus(msg, type) {
    const el = $("lokasi-status");
    el.hidden = false;
    el.className = "status-line" + (type ? " " + type : "");
    el.textContent = msg;
  }

  function getSaved() {
    try { return JSON.parse(localStorage.getItem(LS_PROYEK)) || []; }
    catch { return []; }
  }
  function setSaved(arr) { localStorage.setItem(LS_PROYEK, JSON.stringify(arr)); }

  function syncSegmented(targetId, val) {
    $(targetId).value = val;
    const box = document.querySelector(`.segmented[data-target="${targetId}"]`);
    if (!box) return;
    box.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.val === String(val));
    });
  }

  async function fetchJson(url, timeoutMs = 15000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error(data?.pesan || "HTTP " + r.status);
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function cariDanAmbilNasa() {
    const q = $("cari-kota").value.trim();
    if (!q) { toast("Isi nama kota dulu."); $("cari-kota").focus(); return; }

    const btn = $("btn-cari-lokasi");
    btn.disabled = true;
    setStatus("Mengambil koordinat " + q + " dan data NASA POWER...", "");

    try {
      let geo;
      try {
        geo = await fetchJson("/api/geocode?q=" + encodeURIComponent(q));
      } catch {
        const direct = await fetchJson("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(q) + "&count=1&language=id&format=json");
        const first = direct?.results?.[0];
        if (!first) throw new Error("Kota tidak ditemukan.");
        geo = { ok: true, nama: [first.name, first.admin1, first.country].filter(Boolean).join(", "), lat: first.latitude, lon: first.longitude };
      }

      if (!geo?.ok) throw new Error(geo?.pesan || "Kota tidak ditemukan.");
      $("in-lat").value = Number(geo.lat).toFixed(4);
      $("in-lon").value = Number(geo.lon).toFixed(4);
      await ambilNasaDariKoordinat(geo.lat, geo.lon, geo.nama);
    } catch (err) {
      setStatus("Gagal memuat data online (" + err.message + "). Pakai preset kota atau isi PSH manual.", "err");
      toast("Gagal menghubungi server data.");
    } finally {
      btn.disabled = false;
    }
  }

  async function ambilNasaDariKoordinat(lat, lon, labelLokasi) {
    setStatus("Memuat data radiasi NASA POWER untuk " + labelLokasi + "...", "");
    try {
      let solar;
      try {
        solar = await fetchJson(`/api/solar?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
      } catch {
        const url = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN&community=RE&longitude=${lon}&latitude=${lat}&format=JSON`;
        const raw = await fetchJson(url, 20000);
        const param = raw?.properties?.parameter?.ALLSKY_SFC_SW_DWN;
        if (!param) throw new Error("Data NASA tidak tersedia.");
        const keys = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
        const bulanan = keys.map((k) => Number(param[k]) || 4.5);
        solar = { ok: true, psh: Number(param.ANN) || 4.5, bulanan, source: "NASA POWER" };
      }

      if (!solar?.ok) throw new Error(solar?.pesan || "Gagal membaca data NASA.");
      $("in-psh").value = Number(solar.psh).toFixed(2);
      pshBulanan = solar.bulanan;
      sumberData = `${solar.source || "NASA POWER"} (${labelLokasi})`;
      const tag = solar.cached ? "cache KV" : "live";
      setStatus(`${labelLokasi}: rata-rata ${numId(solar.psh, 2)} jam/hari (${tag}).`, "ok");
      hitungDanRender();
      toast("Data NASA diperbarui.");
    } catch (err) {
      setStatus("Koneksi ke NASA POWER terputus (" + err.message + "). PSH manual tetap aktif.", "err");
    }
  }

  function renderBeban() {
    const body = $("body-beban");
    body.innerHTML = "";
    if (!beban.length) {
      body.innerHTML = '<tr><td colspan="6" class="empty">Belum ada beban. Tambah dari preset atau isi manual.</td></tr>';
    } else {
      beban.forEach((b, i) => {
        const wh = Math.round((+b.daya || 0) * (+b.qty || 0) * (+b.jam || 0));
        const tr = document.createElement("tr");
        tr.innerHTML =
          `<td><input class="cell-input name-in" type="text" data-i="${i}" data-f="nama" value="${esc(b.nama)}" /></td>` +
          `<td class="num"><input class="cell-input" type="number" min="0" data-i="${i}" data-f="daya" value="${+b.daya || 0}" /></td>` +
          `<td class="num"><input class="cell-input sm" type="number" min="1" data-i="${i}" data-f="qty" value="${+b.qty || 1}" /></td>` +
          `<td class="num"><input class="cell-input sm" type="number" min="0" max="24" step="0.5" data-i="${i}" data-f="jam" value="${+b.jam || 0}" /></td>` +
          `<td class="num sub-wh">${wh.toLocaleString("id-ID")}</td>` +
          `<td class="num"><button class="btn-del" data-del="${i}" aria-label="Hapus"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg></button></td>`;
        body.appendChild(tr);
      });
    }
    hitungDanRender();
  }

  function hitungDanRender() {
    const mode = $("p-mode").value;
    document.querySelectorAll(".offgrid-only").forEach((el) => (el.hidden = mode === "ongrid"));

    const pshVal = parseFloat($("in-psh").value) || 4.5;
    $("psh-pill").textContent = numId(pshVal, 2) + " jam/hari";

    const res = SolarEngine.calcSizing({
      beban,
      psh: pshVal,
      pshBulanan,
      effPct: parseFloat($("p-eff").value) || 78,
      mode,
      vsys: parseInt($("p-vsys").value) || 24,
      wpModul: parseInt($("p-wp-modul").value) || 550,
      batType: $("p-bat-type").value,
      autonomy: parseFloat($("p-autonomy").value) || 1,
      safetyPct: parseFloat($("p-safety").value) || 125,
      tarif: parseFloat($("p-tarif").value) || 1445
    }, HARGA_REF);

    lastResult = res;

    $("tot-wh").textContent = Math.round(res.totalWh).toLocaleString("id-ID") + " Wh";
    $("tot-peak").textContent = Math.round(res.peakW).toLocaleString("id-ID") + " W";

    $("k-pv-wp").textContent = res.pvAktualWp.toLocaleString("id-ID") + " Wp";
    $("k-pv-detail").textContent = `${res.jumlahPanel} x ${res.wpModul} Wp (min. ${res.pvIdealWp} Wp)`;

    if (mode === "offgrid") {
      $("k-bat-ah").textContent = `${res.batRekAh} Ah`;
      $("k-bat-detail").textContent = `${res.vsys}V, ${numId(res.batKwh, 2)} kWh (${res.batType.toUpperCase()})`;
      $("k-mppt-a").textContent = `${res.mpptRekA} A`;
      $("k-mppt-detail").textContent = `Min. ${res.mpptMinA} A pada ${res.vsys}V DC`;
    } else {
      $("k-bat-ah").textContent = "Tanpa baterai";
      $("k-bat-detail").textContent = "Terhubung jaringan PLN";
      $("k-mppt-a").textContent = "Internal";
      $("k-mppt-detail").textContent = "Mengikuti Grid-Tie Inverter";
    }

    $("k-inv-w").textContent = `${res.invRekW.toLocaleString("id-ID")} W`;
    $("k-inv-detail").textContent = `Min. ${res.invMinW.toLocaleString("id-ID")} W (Pure Sine Wave)`;

    $("r-eload").textContent = `${numId(res.totalKwh, 2)} kWh/hari`;
    $("r-eprod").textContent = `${numId(res.prodHarianKwh, 2)} kWh/hari`;
    $("r-capex").textContent = rp(res.capex);
    $("r-saving").textContent = rp(res.hematBulanRp);
    $("r-roi").textContent = res.roiTahun ? `${numId(res.roiTahun, 1)} tahun` : "-";

    renderSimulasi(res);
  }

  function renderSimulasi(res) {
    $("sim-sub-bulanan").textContent = `${sumberData}. Target beban: ${numId(res.totalKwh, 2)} kWh/hari.`;
    renderChartBulanan(res);
    renderChart24h(res);
  }

  function renderChartBulanan(res) {
    const W = 680, H = 240, padL = 42, padR = 14, padT = 22, padB = 30;
    const vals = res.produksiBulananKwh;
    const maxVal = Math.max(res.totalKwh * 1.25, ...vals, 1);
    const chartW = W - padL - padR;
    const chartH = H - padT - padB;
    const barW = (chartW / 12) * 0.56;

    let grid = "";
    for (let g = 0; g <= 4; g++) {
      const gy = padT + (chartH * g) / 4;
      const gv = (maxVal * (4 - g)) / 4;
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#e5e7eb" stroke-width="1" />`;
      grid += `<text x="${padL - 7}" y="${(gy + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#6b7280">${gv.toFixed(1)}</text>`;
    }

    let bars = "";
    for (let i = 0; i < 12; i++) {
      const v = vals[i];
      const x = padL + (i + 0.5) * (chartW / 12) - barW / 2;
      const h = (v / maxVal) * chartH;
      const y = padT + chartH - h;
      const col = v >= res.totalKwh ? "#16a34a" : "#dc2626";
      bars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${col}" opacity="0.88"><title>${BULAN_LABEL[i]}: ${v.toFixed(2)} kWh/hari</title></rect>`;
      bars += `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="600" fill="#374151">${v.toFixed(1)}</text>`;
      bars += `<text x="${(x + barW / 2).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#4b5563">${BULAN_LABEL[i]}</text>`;
    }

    const refY = padT + chartH - (res.totalKwh / maxVal) * chartH;
    const refLine = `<line x1="${padL}" y1="${refY.toFixed(1)}" x2="${W - padR}" y2="${refY.toFixed(1)}" stroke="#111827" stroke-width="1.8" stroke-dasharray="5,4" />`;

    $("chart-bulanan").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik Produksi Bulanan">${grid}${bars}${refLine}</svg>`;
  }

  function renderChart24h(res) {
    const sim = SolarEngine.simulate24h(res);
    const W = 680, H = 240, padL = 44, padR = 38, padT = 18, padB = 30;
    const chartW = W - padL - padR;
    const chartH = H - padT - padB;
    const maxW = Math.max(...sim.jam.map((j) => Math.max(j.pvW, j.loadW)), 100);

    const xOf = (h) => padL + (h / 23) * chartW;
    const yPower = (w) => padT + chartH - (w / maxW) * chartH;
    const ySoc = (s) => padT + chartH - (s / 100) * chartH;

    const pvPts = sim.jam.map((j) => `${xOf(j.jam).toFixed(1)},${yPower(j.pvW).toFixed(1)}`).join(" ");
    const pvArea = `${padL},${padT + chartH} ${pvPts} ${xOf(23).toFixed(1)},${padT + chartH}`;
    const loadPts = sim.jam.map((j) => `${xOf(j.jam).toFixed(1)},${yPower(j.loadW).toFixed(1)}`).join(" ");
    const socPts = sim.jam.map((j) => `${xOf(j.jam).toFixed(1)},${ySoc(j.soc).toFixed(1)}`).join(" ");

    let grid = "";
    for (let g = 0; g <= 4; g++) {
      const gy = padT + (chartH * g) / 4;
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#e5e7eb" stroke-width="1" />`;
      grid += `<text x="${padL - 7}" y="${(gy + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#6b7280">${Math.round((maxW * (4 - g)) / 4)}W</text>`;
      if (res.mode === "offgrid") {
        grid += `<text x="${W - padR + 6}" y="${(gy + 3).toFixed(1)}" text-anchor="start" font-size="9" fill="#16a34a">${(4 - g) * 25}%</text>`;
      }
    }

    let xTicks = "";
    for (let h = 0; h < 24; h += 3) {
      xTicks += `<text x="${xOf(h).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="9.5" fill="#4b5563">${String(h).padStart(2, "0")}:00</text>`;
    }

    const socLine = res.mode === "offgrid"
      ? `<polyline fill="none" stroke="#16a34a" stroke-width="2.2" points="${socPts}" />`
      : "";

    $("chart-24h").innerHTML =
      `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Simulasi 24 Jam">` +
      grid + xTicks +
      `<polygon fill="#ea580c" fill-opacity="0.12" points="${pvArea}" />` +
      `<polyline fill="none" stroke="#ea580c" stroke-width="2.2" points="${pvPts}" />` +
      `<polyline fill="none" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="4,3" points="${loadPts}" />` +
      socLine + `</svg>`;

    const badge = $("soc-badge");
    const ins = $("sim-insight");
    if (res.mode === "ongrid") {
      badge.className = "pill pill-neutral";
      badge.textContent = "On-Grid";
      ins.textContent = "Pada mode On-Grid, surplus daya siang masuk ke jaringan PLN dan kebutuhan malam dipasok PLN.";
    } else if (sim.aman) {
      badge.className = "pill pill-ok";
      badge.textContent = `Aman (min. ${sim.minSocReached}%)`;
      ins.textContent = `SoC terendah berada di ${sim.minSocReached}%, masih di atas batas aman DoD (${sim.minSocFloor}%).`;
    } else {
      badge.className = "pill pill-warn";
      badge.textContent = `Rendah (${sim.minSocReached}%)`;
      ins.textContent = `SoC sempat turun ke ${sim.minSocReached}% (batas aman ${sim.minSocFloor}%). Naikkan hari otonomi atau kapasitas baterai.`;
    }
  }

  function renderTersimpan() {
    const wrap = $("daftar-tersimpan");
    const list = getSaved();
    wrap.innerHTML = "";
    if (!list.length) {
      wrap.innerHTML = '<p class="empty">Belum ada proyek yang disimpan.</p>';
      return;
    }
    list.forEach((p, i) => {
      const div = document.createElement("div");
      div.className = "saved-item";
      div.innerHTML =
        `<div><strong>${esc(p.nama)}</strong><div class="muted tiny">${p.res.pvAktualWp} Wp, ${p.res.mode.toUpperCase()}, ${rp(p.res.capex)}</div></div>` +
        `<div class="saved-actions"><button class="btn-soft" data-load="${i}">Buka</button><button class="btn-soft" data-remove="${i}">Hapus</button></div>`;
      wrap.appendChild(div);
    });
  }

  function simpanProyek() {
    const nama = $("proyek-nama").value.trim() || "Proyek PLTS";
    const data = {
      nama,
      tanggal: new Date().toISOString(),
      kota: $("cari-kota").value.trim(),
      lat: $("in-lat").value,
      lon: $("in-lon").value,
      psh: $("in-psh").value,
      pshBulanan,
      sumberData,
      beban: beban.map((b) => ({ ...b })),
      params: {
        mode: $("p-mode").value, vsys: $("p-vsys").value, wpModul: $("p-wp-modul").value,
        eff: $("p-eff").value, batType: $("p-bat-type").value, autonomy: $("p-autonomy").value,
        tarif: $("p-tarif").value, safety: $("p-safety").value
      },
      res: lastResult
    };
    const list = getSaved();
    const idx = list.findIndex((x) => x.nama === nama);
    if (idx >= 0) list[idx] = data; else list.push(data);
    setSaved(list);
    renderTersimpan();
    toast("Proyek disimpan.");
  }

  function bukaProyek(i) {
    const p = getSaved()[i];
    if (!p) return;
    $("proyek-nama").value = p.nama;
    $("cari-kota").value = p.kota || "";
    $("in-lat").value = p.lat;
    $("in-lon").value = p.lon;
    $("in-psh").value = p.psh;
    pshBulanan = Array.isArray(p.pshBulanan) ? p.pshBulanan : Array(12).fill(parseFloat(p.psh) || 4.5);
    sumberData = p.sumberData || "Proyek tersimpan";
    beban = (p.beban || []).map((b) => ({ ...b }));
    if (p.params) {
      syncSegmented("p-mode", p.params.mode);
      syncSegmented("p-vsys", p.params.vsys);
      syncSegmented("p-bat-type", p.params.batType);
      $("p-wp-modul").value = p.params.wpModul;
      $("p-eff").value = p.params.eff;
      $("p-autonomy").value = p.params.autonomy;
      $("p-tarif").value = p.params.tarif;
      $("p-safety").value = p.params.safety;
    }
    renderBeban();
    switchTab("sizing");
    toast("Proyek dibuka.");
  }

  function exportJson() {
    const nama = $("proyek-nama").value.trim() || "solarplan-proyek";
    const payload = {
      aplikasi: "SolarPlan v1.0",
      tanggal: new Date().toISOString(),
      nama,
      lokasi: { kota: $("cari-kota").value, lat: +$("in-lat").value, lon: +$("in-lon").value, psh: +$("in-psh").value, sumberData },
      beban,
      hasil: lastResult
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nama.replace(/\s+/g, "-").toLowerCase() + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function switchTab(name) {
    document.querySelectorAll(".tab").forEach((t) => {
      const act = t.dataset.tab === name;
      t.classList.toggle("active", act);
      t.setAttribute("aria-selected", act ? "true" : "false");
    });
    document.querySelectorAll(".tabpanel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + name));
    if (name === "tersimpan") renderTersimpan();
    if (name === "simulasi" && lastResult) renderSimulasi(lastResult);
  }

  function initDropdowns() {
    const selBeban = $("pilih-beban");
    PRESET_BEBAN.forEach((b, i) => {
      const o = document.createElement("option");
      o.value = i;
      o.textContent = `${b.nama} (${b.daya}W, ${b.jam} jam)`;
      selBeban.appendChild(o);
    });
    const selKota = $("preset-kota");
    PRESET_KOTA.forEach((k, i) => {
      const o = document.createElement("option");
      o.value = i;
      o.textContent = `${k.nama} (PSH ${k.psh})`;
      selKota.appendChild(o);
    });
  }

  function bind() {
    document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));

    document.querySelectorAll(".segmented").forEach((group) => {
      const target = group.dataset.target;
      group.addEventListener("click", (e) => {
        const btn = e.target.closest(".seg-btn");
        if (!btn) return;
        syncSegmented(target, btn.dataset.val);
        hitungDanRender();
      });
    });

    $("btn-cari-lokasi").addEventListener("click", cariDanAmbilNasa);
    $("cari-kota").addEventListener("keydown", (e) => { if (e.key === "Enter") cariDanAmbilNasa(); });

    $("btn-gps").addEventListener("click", () => {
      if (!navigator.geolocation) { toast("Perangkat tidak mendukung GPS."); return; }
      setStatus("Meminta lokasi GPS...", "");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(4);
          const lon = pos.coords.longitude.toFixed(4);
          $("in-lat").value = lat;
          $("in-lon").value = lon;
          ambilNasaDariKoordinat(lat, lon, `GPS (${lat}, ${lon})`);
        },
        () => setStatus("Izin GPS ditolak. Pakai pencarian kota atau preset offline.", "err")
      );
    });

    $("preset-kota").addEventListener("change", (e) => {
      const k = PRESET_KOTA[+e.target.value];
      if (!k) return;
      $("cari-kota").value = k.nama;
      $("in-lat").value = k.lat;
      $("in-lon").value = k.lon;
      $("in-psh").value = k.psh;
      pshBulanan = k.bulanan.slice();
      sumberData = "Preset offline (" + k.nama + ")";
      setStatus(`${k.nama}: PSH ${numId(k.psh, 2)} jam/hari (preset offline).`, "ok");
      hitungDanRender();
    });

    $("btn-tambah-preset").addEventListener("click", () => {
      const p = PRESET_BEBAN[+$("pilih-beban").value];
      if (!p) return;
      beban.push({ ...p });
      renderBeban();
      toast("Beban ditambahkan.");
    });

    $("btn-add-beban-manual").addEventListener("click", () => {
      beban.push({ nama: "Perangkat Baru", daya: 50, qty: 1, jam: 4 });
      renderBeban();
    });

    $("btn-reset-beban").addEventListener("click", () => {
      beban = DEFAULT_BEBAN_RUMAH.map((b) => ({ ...b }));
      renderBeban();
      toast("Daftar beban direset.");
    });

    $("body-beban").addEventListener("input", (e) => {
      const inp = e.target.closest(".cell-input");
      if (!inp) return;
      const i = +inp.dataset.i, f = inp.dataset.f;
      if (!beban[i]) return;
      beban[i][f] = f === "nama" ? inp.value : Math.max(0, parseFloat(inp.value) || 0);
      const row = inp.closest("tr");
      if (row) {
        const wh = Math.round((+beban[i].daya || 0) * (+beban[i].qty || 0) * (+beban[i].jam || 0));
        row.querySelector(".sub-wh").textContent = wh.toLocaleString("id-ID");
      }
      hitungDanRender();
    });

    $("body-beban").addEventListener("click", (e) => {
      const d = e.target.closest(".btn-del");
      if (d) { beban.splice(+d.dataset.del, 1); renderBeban(); }
    });

    ["in-psh", "p-wp-modul", "p-eff", "p-autonomy", "p-tarif", "p-safety"]
      .forEach((id) => $(id).addEventListener("input", hitungDanRender));

    $("btn-simpan").addEventListener("click", simpanProyek);
    $("btn-baru").addEventListener("click", () => {
      $("proyek-nama").value = "";
      beban = [];
      renderBeban();
      toast("Form dikosongkan.");
    });
    $("btn-export-json").addEventListener("click", exportJson);
    $("btn-cetak").addEventListener("click", () => window.print());

    $("daftar-tersimpan").addEventListener("click", (e) => {
      const l = e.target.closest("[data-load]");
      const r = e.target.closest("[data-remove]");
      if (l) bukaProyek(+l.dataset.load);
      if (r) {
        const list = getSaved();
        list.splice(+r.dataset.remove, 1);
        setSaved(list);
        renderTersimpan();
        toast("Proyek dihapus.");
      }
    });
  }

  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const b = $("btn-install");
    b.hidden = false;
    b.addEventListener("click", async () => {
      b.hidden = true;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
    }, { once: true });
  });

  document.addEventListener("DOMContentLoaded", () => {
    initDropdowns();
    bind();
    renderBeban();
  });
})();
