// Игра «Башня»: рисунок слоёв на холсте. Цвета берём из css/base.css и igra/igra.css.

window.Risunok = (function () {
  const css = getComputedStyle(document.documentElement);
  const c = (n) => css.getPropertyValue("--" + n).trim();
  const C = {
    coal: c("coal"), red: c("red"), tile: c("tile"), mustard: c("mustard"), cream: c("cream"), tobacco: c("tobacco"),
    bun: c("ig-bun"), bunL: c("ig-bun-light"), sesame: c("ig-sesame"), leaf: c("ig-leaf"), leafL: c("ig-leaf-light"),
    meat: c("ig-meat"), meatL: c("ig-meat-light"), cheese: c("ig-cheese"), tom: c("ig-tomato"), tomL: c("ig-tomato-light"), onion: c("ig-onion"),
  };
  const KONTUR = 2.5;

  function plashka(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function pokras(g, zalivka) {
    g.fillStyle = zalivka; g.fill();
    g.strokeStyle = C.coal; g.lineWidth = KONTUR; g.lineJoin = "round"; g.stroke();
  }

  // Слой целиком: от 0 до w, y вниз от 0 до h. Обрезку делает sloj().
  const VID = {
    kotleta(g, w, h) {
      plashka(g, 1, 1, w - 2, h - 2, 10); pokras(g, C.meat);
      g.fillStyle = C.meatL;
      for (let x = 14; x < w - 16; x += 26) { plashka(g, x, 6 + (x % 4), 13, 4, 2); g.fill(); }
    },
    syr(g, w, h) {
      // Сыр свисает уголками на слой ниже
      g.beginPath(); g.moveTo(3, 1); g.lineTo(w - 3, 1); g.lineTo(w - 1, h - 3);
      const n = Math.max(1, Math.round(w / 62)), s = (w - 2) / n;
      for (let i = n; i > 0; i--) { const x = 1 + i * s; g.lineTo(x - s * 0.2, h - 3); g.lineTo(x - s * 0.5, h + 9); g.lineTo(x - s * 0.8, h - 3); }
      g.lineTo(1, h - 3); g.closePath(); pokras(g, C.cheese);
    },
    salat(g, w, h) {
      const n = Math.max(2, Math.round(w / 24)), s = (w - 2) / n;
      g.beginPath(); g.moveTo(1, h * 0.55);
      g.quadraticCurveTo(2, 1, 12, 1); g.lineTo(w - 12, 1); g.quadraticCurveTo(w - 2, 1, w - 1, h * 0.55);
      for (let i = n; i > 0; i--) g.quadraticCurveTo(1 + (i - 0.5) * s, h + 13, 1 + (i - 1) * s, h * 0.62);
      g.closePath(); pokras(g, C.leaf);
      g.strokeStyle = C.leafL; g.lineWidth = 3; g.lineCap = "round";
      g.beginPath(); g.moveTo(14, 6); g.lineTo(w - 14, 6); g.stroke();
    },
    pomidor(g, w, h) {
      const n = Math.max(1, Math.round(w / 66)), s = w / n;
      for (let i = 0; i < n; i++) {
        plashka(g, i * s + 1, 1, s - 2, h - 2, 9); pokras(g, C.tom);
        g.fillStyle = C.tomL; plashka(g, i * s + 10, 7, s - 20, 5, 2.5); g.fill();
      }
    },
    ogurec(g, w, h) {
      const n = Math.max(1, Math.round(w / 48)), s = w / n;
      for (let i = 0; i < n; i++) {
        plashka(g, i * s + 1, 1, s - 2, h - 2, 9); pokras(g, C.leaf);
        g.fillStyle = C.leafL; plashka(g, i * s + 7, 7, s - 14, h - 14, 5); g.fill();
      }
    },
    luk(g, w, h) {
      const n = Math.max(1, Math.round(w / 54)), s = w / n;
      for (let i = 0; i < n; i++) {
        plashka(g, i * s + 1, 1, s - 2, h - 2, 10); pokras(g, C.onion);
        g.strokeStyle = C.tobacco; g.lineWidth = 1.5; g.globalAlpha = 0.45;
        g.beginPath(); g.moveTo(i * s + 10, h / 2); g.lineTo((i + 1) * s - 10, h / 2); g.stroke(); g.globalAlpha = 1;
      }
    },
  };

  // Кусок слоя: ox, ow: каким слой был до среза, x, w: что осталось. y: верх куска, экранные оси.
  function sloj(g, p, y, h) {
    g.save();
    g.translate(0, y);
    const levyj = p.x > p.ox + 0.5, pravyj = p.x + p.w < p.ox + p.ow - 0.5;
    if (levyj || pravyj) {
      g.beginPath(); g.rect(levyj ? p.x : p.x - 4, -4, p.w + (levyj ? 0 : 4) + (pravyj ? 0 : 4), h + 24); g.clip();
    }
    g.translate(p.ox, 0);
    VID[p.vid](g, p.ow, h);
    g.translate(-p.ox, 0);
    // Край среза: ровная линия ножа
    g.strokeStyle = C.coal; g.lineWidth = KONTUR * 2;
    if (levyj) { g.beginPath(); g.moveTo(p.x, 3); g.lineTo(p.x, h - 3); g.stroke(); }
    if (pravyj) { g.beginPath(); g.moveTo(p.x + p.w, 3); g.lineTo(p.x + p.w, h - 3); g.stroke(); }
    g.restore();
  }

  // Нижняя булка: от y вниз
  function niz(g, x, w, y, h) {
    g.beginPath(); g.moveTo(x + 1, y + 2); g.lineTo(x + w - 1, y + 2);
    g.quadraticCurveTo(x + w, y + h - 1, x + w - 26, y + h - 1); g.lineTo(x + 26, y + h - 1);
    g.quadraticCurveTo(x, y + h - 1, x + 1, y + 2); g.closePath(); pokras(g, C.bun);
    g.fillStyle = C.bunL; plashka(g, x + 12, y + 7, w - 24, 5, 2.5); g.fill();
  }

  const vysotaKryshki = (w) => Math.max(26, Math.min(72, w * 0.42));
  // Верхняя булка с кунжутом: стоит на y, растёт вверх
  function kryshka(g, x, w, y) {
    const W = Math.max(w, 44), X = x - (W - w) / 2, h = vysotaKryshki(W);
    g.beginPath(); g.moveTo(X + 8, y - 1);
    g.quadraticCurveTo(X, y - 1, X + 1, y - h * 0.3);
    g.bezierCurveTo(X + W * 0.06, y - h * 1.18, X + W * 0.94, y - h * 1.18, X + W - 1, y - h * 0.3);
    g.quadraticCurveTo(X + W, y - 1, X + W - 8, y - 1); g.closePath(); pokras(g, C.bun);
    g.fillStyle = C.sesame;
    [[0.24, 0.55], [0.38, 0.75], [0.5, 0.52], [0.63, 0.77], [0.77, 0.55]].forEach(([a, b]) => {
      g.beginPath(); g.ellipse(X + W * a, y - h * b, Math.min(5, W * 0.035), Math.min(3, W * 0.02), (a - 0.5) * 1.2, 0, 7); g.fill();
    });
  }

  // Плашка с отметкой высоты, как ценник. sprava: плашка кончается в x
  function metka(g, text, x, y, cvet, sprava) {
    g.font = "800 13px Montserrat, system-ui, sans-serif";
    const w = g.measureText(text).width + 16;
    plashka(g, sprava ? x - w : x, y - 12, w, 24, 8); g.fillStyle = cvet; g.fill();
    g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "left";
    g.fillText(text, (sprava ? x - w : x) + 8, y + 1);
    return w;
  }

  // Готовый бургер: низ стоит на нуле, растёт вверх. Для картинок (kartinka.js, исходники/башня.html)
  const BULKA = 30;
  const vysotaBurgera = (sloi, h) => BULKA + sloi.length * h + vysotaKryshki(sloi.length ? sloi[sloi.length - 1].w : 190);
  // melko: слои на экране тоньше 4 точек, рисуем их простыми полосами (башня в сотни слоёв)
  const CVET = { salat: C.leaf, kotleta: C.meat, syr: C.cheese, pomidor: C.tom, ogurec: C.leafL, luk: C.onion };
  function burger(g, sloi, h, w0, melko) {
    niz(g, -w0 / 2, w0, -BULKA, BULKA);
    sloi.forEach((s, i) => {
      const y = -(BULKA + (i + 1) * h);
      if (melko) { g.fillStyle = CVET[s.vid]; g.fillRect(s.x, y, s.w, h); } else sloj(g, s, y, h);
    });
    const v = sloi[sloi.length - 1] || { x: -w0 / 2, w: w0 };
    kryshka(g, v.x, v.w, -(BULKA + sloi.length * h));
  }

  return { C, BULKA, sloj, niz, kryshka, vysotaKryshki, vysotaBurgera, burger, plashka, metka };
})();
