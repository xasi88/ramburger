// Игра «Башня»: постер для сторис, 1080 на 1920: башня гостя, крупное фото еды, адрес меню, село, часы, телефон кафе.
// Рисует телефон гостя, на сервер ничего не уходит. Данные кафе: data/menu.js.
// Важное стоит между 220 и 1640: выше и ниже Instagram и WhatsApp кладут свои кнопки.

window.Kartinka = (function () {
  const R = window.Risunok, S = window.Schet, C = R.C, W = 1080, H = 1920;
  const TEXT = "Montserrat, system-ui, sans-serif", IMYA = '"Montserrat Alternates", Montserrat, system-ui, sans-serif';
  const KAFE = window.MENU_DATA.cafe, STOL = 1280, FOTO = 750; // STOL: где стоит башня и начинается чёрный блок
  const foto = (src) => { const i = new Image(); i.src = src; return i; };
  const znak = foto("../img/icon-512.png"), eda = foto("../img/food/f12-big.webp"); // сет фаст фуда
  const est = (i) => i.complete && i.naturalWidth > 0;

  // Картинки и шрифты грузим заранее: окно «Поделиться» открывается только сразу после касания
  const gotovo = Promise.all([znak, eda].map((i) => i.decode().catch(() => null))
    .concat(["800 88px " + IMYA, "600 38px " + TEXT, "700 54px " + TEXT, "800 128px " + TEXT].map((f) => document.fonts.load(f, "Ram Башня 1").catch(() => null))));

  function narisovat(sloi) {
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

    // Фото еды во всю ширину: заполняет полосу, лишнее срезается снизу
    if (est(eda)) {
      const vys = STOL - FOTO, m = eda.naturalWidth / W;
      g.drawImage(eda, 0, 0, eda.naturalWidth, vys * m, 0, FOTO, W, vys);
    } else { g.fillStyle = C.tile; g.fillRect(0, FOTO, W, STOL - FOTO); }

    slova("Моя башня", 72, 480, "700 54px " + TEXT, C.coal, "left");
    slova(S.sloev(sloi.length), 72, 606, "800 120px " + TEXT, C.coal, "left");
    slova("Построй выше", 72, 692, "700 54px " + TEXT, C.coal, "left");

    // Чёрный блок: где заказать
    g.fillStyle = C.coal; g.fillRect(0, STOL, W, H - STOL);
    const z = Math.min(1.5, 860 / R.vysotaBurgera(sloi, S.VYSOTA));
    g.save(); g.translate(W - 72 - S.START * 0.75, STOL); g.scale(z, z); R.burger(g, sloi, S.VYSOTA, S.START); g.restore();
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
      const blob = await new Promise((ok) => narisovat(sloi).toBlob(ok, "image/jpeg", 0.92));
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

  return { narisovat, otdat, gotovo };
})();
