// Игра «Башня»: постер для сторис, 1080 на 1920: башня гостя, карточка блюда, адрес меню, село, часы, телефон кафе.
// Рисует телефон гостя, на сервер ничего не уходит. Данные кафе: data/menu.js.
// Важное стоит между 220 и 1640: выше и ниже Instagram и WhatsApp кладут свои кнопки.

window.Kartinka = (function () {
  const R = window.Risunok, S = window.Schet, C = R.C, W = 1080, H = 1920;
  const TEXT = "Montserrat, system-ui, sans-serif", IMYA = '"Montserrat Alternates", Montserrat, system-ui, sans-serif';
  const KAFE = window.MENU_DATA.cafe, STOL = 1280; // STOL: где стоит башня и начинается чёрный блок
  const KART = { x: 72, w: 576, h: 513, niz: 1236 }; // карточка блюда слева, фото около 17:12
  const BASHNYA = { x: 848, w: 300, h: 840 };           // башня справа, в своём столбце: карточки не касается
  const BYLI = "ramburger-igra-bluda"; // какие блюда уже были на постерах этого телефона
  // Фото кафе из админки лежат на другом адресе: без crossOrigin холст не отдаст картинку
  const foto = (src) => { const i = new Image(); i.crossOrigin = "anonymous"; i.src = src; return i; };
  const znak = foto("../img/icon-512.png");
  const est = (i) => i.complete && i.naturalWidth > 0;

  // Картинки и шрифты грузим заранее: окно «Поделиться» открывается только сразу после касания
  const gotovo = Promise.all([znak.decode().catch(() => null)]
    .concat(["800 88px " + IMYA, "700 44px " + TEXT, "600 38px " + TEXT, "700 54px " + TEXT, "800 128px " + TEXT].map((f) => document.fonts.load(f, "Ram Башня 1").catch(() => null))));

  // Меню с правками кафе: из базы, без сети из запасной копии сайта
  const bluda = window.Live.fetchLive(5000).catch(() => window.LIVE_ZAPAS || {})
    .then((o) => S.bludaPostera(window.Live.merge(window.MENU_DATA, o.live).menu, window.Live.visible)).catch(() => []);

  // Блюдо для следующего постера вместе с фото. Фото не открылось: берём другое, до четырёх раз.
  async function vybrat() {
    const spisok = await bluda;
    let byli = [];
    try { const b = JSON.parse(localStorage.getItem(BYLI)); if (Array.isArray(b)) byli = b; } catch (e) { /* память закрыта */ }
    for (let i = 0; i < 4; i++) {
      const o = S.drugoeBludo(spisok, byli, Math.random());
      if (!o.bludo) return null;
      byli = o.byli;
      const adres = o.bludo.photo.replace(/(\/f\d+)\.webp$/, "$1-big.webp"); // свои фото есть и крупные
      const f = foto(/^https?:/.test(adres) ? adres : "../" + adres);
      try { await f.decode(); return { name: o.bludo.name.trim(), foto: f, byli }; } catch (e) { /* следующее */ }
    }
    return null;
  }
  let sled = vybrat();
  const zapomnit = (b) => { try { if (b) localStorage.setItem(BYLI, JSON.stringify(b.byli)); } catch (e) { /* память закрыта */ } };

  // Название в одну или две строки, длиннее: многоточие
  function stroki(g, text, shirina) {
    const out = [""];
    text.split(/\s+/).forEach((s) => {
      const t = (out[out.length - 1] + " " + s).trim();
      if (g.measureText(t).width <= shirina || !out[out.length - 1]) out[out.length - 1] = t; else out.push(s);
    });
    if (out.length > 2) { out.length = 2; out[1] += "…"; }
    return out;
  }

  // Карточка блюда, как в меню: сливки, фото сверху, название под ним
  function kartochka(g, b) {
    const shrift = "700 44px " + TEXT, { x, w } = KART;
    g.font = shrift;
    const imya = stroki(g, b.name, w - 64), h = KART.h, vf = h - 54 - imya.length * 52, y = KART.niz - h; // vf: высота фото
    g.save(); g.shadowColor = "rgba(74, 44, 0, .28)"; g.shadowBlur = 36; g.shadowOffsetY = 12;
    R.plashka(g, x, y, w, h, 36); g.fillStyle = C.cream; g.fill(); g.restore();
    g.save(); R.plashka(g, x, y, w, h, 36); g.clip();
    const fw = b.foto.naturalWidth, fh = b.foto.naturalHeight, m = Math.min(fw / w, fh / vf), sw = w * m, sh = vf * m;
    g.drawImage(b.foto, (fw - sw) / 2, (fh - sh) / 2, sw, sh, x, y, w, vf);
    g.restore();
    g.textAlign = "left"; g.font = shrift; g.fillStyle = C.coal;
    imya.forEach((s, i) => g.fillText(s, x + 32, y + vf + 68 + i * 52, w - 64));
  }

  function narisovat(sloi, bludo) {
    const k = document.createElement("canvas"); k.width = W; k.height = H;
    const g = k.getContext("2d");
    g.textBaseline = "alphabetic";
    const slova = (text, x, y, font, cvet, kraj) => { g.textAlign = kraj || "center"; g.font = font; g.fillStyle = cvet; g.fillText(text, x, y); };
    g.fillStyle = C.mustard; g.fillRect(0, 0, W, H);

    // Знак и имя кафе, вместе по центру
    const shrift = "800 88px " + IMYA;
    g.font = shrift;
    const r = 66, x0 = (W - (r * 2 + 24 + g.measureText(KAFE.latin).width)) / 2;
    if (est(znak)) { g.save(); g.beginPath(); g.arc(x0 + r, 290, r, 0, 7); g.clip(); g.drawImage(znak, x0, 290 - r, r * 2, r * 2); g.restore(); }
    slova(KAFE.latin, x0 + r * 2 + 24, 320, shrift, C.red, "left");

    slova("Моя башня", 72, 452, "700 54px " + TEXT, C.coal, "left");
    slova(S.sloev(sloi.length), 72, 568, "800 120px " + TEXT, C.coal, "left");
    slova("Построй выше", 72, 642, "700 54px " + TEXT, C.coal, "left");

    // Чёрный блок: где заказать
    g.fillStyle = C.coal; g.fillRect(0, STOL, W, H - STOL);
    if (bludo) kartochka(g, bludo);

    // Башня уходит вбок, когда слои ложатся неровно: ставим по центру столбца то, что вышло
    const lev = Math.min(-S.START / 2, ...sloi.map((s) => s.x)), prav = Math.max(S.START / 2, ...sloi.map((s) => s.x + s.w));
    const z = Math.min(1.5, BASHNYA.w / (prav - lev), BASHNYA.h / R.vysotaBurgera(sloi, S.VYSOTA));
    g.save(); g.translate(BASHNYA.x - (lev + prav) / 2 * z, STOL); g.scale(z, z); R.burger(g, sloi, S.VYSOTA, S.START); g.restore();
    slova("Закажите еду с телефона", W / 2, STOL + 80, "700 46px " + TEXT, "#fff");
    R.plashka(g, 72, STOL + 112, W - 144, 136, 28); g.fillStyle = C.mustard; g.fill();
    slova("ramburger.ru", W / 2, STOL + 211, "800 92px " + TEXT, C.coal);
    slova(`Село ${KAFE.place}, ${KAFE.hours.toLowerCase()}`, W / 2, STOL + 308, "600 38px " + TEXT, "#FFE9B8");
    slova(KAFE.phoneText, W / 2, STOL + 368, "800 46px " + TEXT, "#fff");
    return k;
  }

  // Ссылка копируется: Instagram не даёт сайту поставить её самому, гость вставляет её наклейкой «Ссылка».
  // Подпись с ссылкой под картинкой (WhatsApp) только на Android: на iPhone текст рядом с файлом может убрать Instagram из списка.
  // Ответ: kak: "otdali" (окно «Поделиться»), "sohranili" (файл на телефоне), "otmena" или "" (ошибка); ssylka: скопирована ли
  async function otdat(sloi) {
    let ssylka = false;
    try {
      const kopiya = navigator.clipboard ? navigator.clipboard.writeText(S.SSYLKA_STORIS).then(() => true, () => false) : false;
      await gotovo;
      const bludo = await sled;
      const blob = await new Promise((ok) => narisovat(sloi, bludo).toBlob(ok, "image/jpeg", 0.92));
      zapomnit(bludo); sled = vybrat(); // следующая картинка с другим блюдом, фото грузим сразу
      ssylka = await kopiya;
      const fajl = new File([blob], "moya-bashnya.jpg", { type: "image/jpeg" });
      const posylka = { files: [fajl] };
      if (/Android/i.test(navigator.userAgent)) posylka.text = S.tekstStoris(sloi.length);
      if (navigator.canShare && navigator.canShare(posylka)) {
        try { await navigator.share(posylka); return { kak: "otdali", ssylka }; }
        catch (e) { if (e.name === "AbortError") return { kak: "otmena", ssylka }; }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = fajl.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      return { kak: "sohranili", ssylka };
    } catch (e) { return { kak: "", ssylka }; }
  }

  return { narisovat, otdat, gotovo, vybrat, bluda };
})();
