// Игра «Башня»: картинка лучшей башни для сторис, 1080 на 1920. Рисует телефон гостя, на сервер ничего не уходит.
// Всё важное выше середины: низ сторис закрывают кнопки Instagram и WhatsApp.

window.Kartinka = (function () {
  const R = window.Risunok, S = window.Schet, C = R.C, W = 1080, H = 1920;
  const znak = new Image();
  znak.src = "../img/icon-192.png";

  function narisovat(sloi) {
    const k = document.createElement("canvas"); k.width = W; k.height = H;
    const g = k.getContext("2d");
    g.fillStyle = C.mustard; g.fillRect(0, 0, W, H);

    // Башня крупно: высокая уходит за нижний край, низкая стоит на столе
    const vys = R.vysotaBurgera(sloi, S.VYSOTA), z = Math.max(1.8, Math.min(3, 820 / vys));
    const pol = 800 + vys * z;
    if (pol < H) { g.fillStyle = C.tile; g.fillRect(0, pol, W, H - pol); g.fillStyle = C.coal; g.fillRect(0, pol, W, 6); }
    g.save(); g.translate(W / 2, pol); g.scale(z, z); R.burger(g, sloi, S.VYSOTA, S.START); g.restore();

    g.textAlign = "center"; g.textBaseline = "alphabetic";
    if (znak.complete && znak.naturalWidth) {
      g.save(); g.beginPath(); g.arc(W / 2, 270, 70, 0, 7); g.clip(); g.drawImage(znak, W / 2 - 70, 200, 140, 140); g.restore();
    }
    const slova = (text, y, font, cvet) => { g.font = font; g.fillStyle = cvet; g.fillText(text, W / 2, y); };
    slova("Моя башня", 425, "700 52px Montserrat, system-ui, sans-serif", C.coal);
    slova(S.sloev(sloi.length), 555, "800 136px Montserrat, system-ui, sans-serif", C.coal);
    R.plashka(g, 110, 610, W - 220, 120, 28); g.fillStyle = C.coal; g.fill();
    slova("Построй выше: ramburger.ru/igra", 686, "700 42px Montserrat, system-ui, sans-serif", "#fff");
    return k;
  }

  // Ответ: "otdali" (окно «Поделиться»), "sohranili" (файл на телефоне), "otmena" или "" (ошибка)
  async function otdat(sloi) {
    try {
      const blob = await new Promise((ok) => narisovat(sloi).toBlob(ok, "image/png"));
      const fajl = new File([blob], "moya-bashnya.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [fajl] })) {
        try { await navigator.share({ files: [fajl] }); return "otdali"; }
        catch (e) { if (e.name === "AbortError") return "otmena"; }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = fajl.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      return "sohranili";
    } catch (e) { return ""; }
  }

  return { narisovat, otdat };
})();
