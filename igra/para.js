// Игра «Башня»: сравнение башен на одном столе в одном масштабе (версия 1.20.0, 2026-12-13).
// Башни растут вместе от нуля: ниже та, что остановилась раньше. Одна башня в списке: вызов друга на первом экране.

window.Para = (function () {
  const S = window.Schet, R = window.Risunok, C = R.C, H = S.VYSOTA;
  const ZHDAT = 0.35, ROST = 1.1, PLUS = 0.25; // секунды: стол встал на место, башни выросли, появилась разница
  const dolya = (t) => Math.max(0, Math.min(1, t));

  // Башня друга: из ссылки знаем только высоту. Рисуем её целой, к верху она понемногу сужается.
  const bashnyaDruga = (n) => Array.from({ length: n }, (_, i) => {
    const w = S.START - 70 * (i / n);
    return { vid: S.vid(i), ox: -w / 2, ow: w, x: -w / 2, w };
  });

  // Ценник над башней: имя и высота
  function tsennik(g, text, x, y) {
    g.font = "800 17px Montserrat, system-ui, sans-serif";
    const w = g.measureText(text).width + 22;
    R.plashka(g, x - w / 2, y - 30, w, 30, 8); g.fillStyle = C.coal; g.fill();
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x, y - 14);
  }

  // bashni: [{ imya, sloi }], одна или две. o: cx середина, shirina места, stol уровень стола,
  // mesto высота для башен, baza самый крупный масштаб, t секунд с начала показа
  function risuj(g, bashni, o) {
    const dve = bashni.length > 1, dx = dve ? Math.min(o.shirina * 0.25, 150) : 0, stolbec = dve ? dx * 2 - 14 : o.shirina - 32;
    // Башня уходит вбок, когда слои ложатся неровно: ставим по центру столбца то, что вышло
    const mery = bashni.map(({ sloi }) => {
      const lev = sloi.reduce((m, s) => Math.min(m, s.x), -S.START / 2), prav = sloi.reduce((m, s) => Math.max(m, s.x + s.w), S.START / 2);
      return { seredina: (lev + prav) / 2, w: prav - lev, h: R.vysotaBurgera(sloi, H) };
    });
    const z = Math.min(o.baza, ...mery.map((m) => Math.min(stolbec / m.w, Math.max(40, o.mesto) / m.h)));
    const vysoty = bashni.map((b) => b.sloi.length), max = Math.max(...vysoty), min = Math.min(...vysoty);
    const vyroslo = Math.floor(dolya((o.t - ZHDAT) / ROST) * max + 1e-6), plus = dolya((o.t - ZHDAT - ROST) / PLUS);

    if (dve && plus) { // уровень низкой башни: от него видно, на сколько выше другая
      const y = o.stol - (R.BULKA + min * H) * z;
      g.globalAlpha = 0.5 * plus; g.strokeStyle = C.coal; g.lineWidth = 2; g.setLineDash([4, 6]);
      g.beginPath(); g.moveTo(o.cx - dx * 2, y); g.lineTo(o.cx + dx * 2, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }
    bashni.forEach((b, i) => {
      const x = o.cx + (dve ? (i ? dx : -dx) : 0), sloi = b.sloi.slice(0, vyroslo);
      g.save(); g.translate(x - mery[i].seredina * z, o.stol); g.scale(z, z); R.burger(g, sloi, H, S.START, z * H < 4); g.restore();
      const verh = o.stol - R.vysotaBurgera(sloi, H) * z - 8;
      tsennik(g, `${b.imya} ${sloi.length}`, x, verh);
      if (dve && plus && vysoty[i] > min) {
        g.globalAlpha = plus; g.fillStyle = C.red; g.font = "800 24px Montserrat, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic";
        g.fillText("+" + S.sloev(max - min), x, verh - 40 + (1 - plus) * 10); g.globalAlpha = 1;
      }
    });
  }

  return { bashnyaDruga, risuj, VSE: ZHDAT + ROST + PLUS };
})();
