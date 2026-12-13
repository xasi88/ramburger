// Игра «Башня»: ход игры, камера, касания, карточки. Счёт: schet.js, рисунок: risunok.js.
// Рекорд и лучшие башни: rekordy.js, живут на телефоне гостя, общей таблицы и призов нет. Две башни рядом: para.js.
// Версия 1.17.0 (2026-12-13): спор двух друзей, по 3 попытки, в зачёт идёт лучшая башня (S.itogSpora).

(function () {
  const S = window.Schet, R = window.Risunok, P = window.Para, Rek = window.Rekordy, C = R.C, H = S.VYSOTA, BULKA = 30;
  const $ = (id) => document.getElementById(id);
  const pole = $("igPole"), g = pole.getContext("2d");
  const tiho = matchMedia("(prefers-reduced-motion: reduce)");
  const drug = S.vyzov(location.search);

  const stat = (chto, skolko) => { if (window.Stats) window.Stats.game(chto, skolko); };
  const korzina = (n) => (n < 10 ? "0-9 слоёв" : n < 20 ? "10-19 слоёв" : n < 30 ? "20-29 слоёв" : "30 слоёв и больше");

  // etap: start (карточка «Играть»), igra, padenie (последний слой упал, летит булка), itog
  let etap = "start", sloi = [], kuski = [], slova = null, ryad = 0, vozrast = 0, sel = 1, krysha = null;
  let nachalnyj = 0, doSerii = 0; // рекорд до этой попытки и до первой из трёх
  // Спор: которая попытка идёт, лучшая башня (слои нужны для картинки), чем кончилось
  let popytka = 0, luchshaya = [], spor = "", konec = false;
  // Сравнение с другом: на вызове его башня, на итоге ваша и его. vremya: сколько секунд показываем
  const bashnyaDruga = P.bashnyaDruga(drug);
  let vremya = 0;
  const para = () => !drug ? null : etap === "start" ? [{ imya: "Друг", sloi: bashnyaDruga }]
    : etap === "itog" ? [{ imya: "Вы", sloi }, { imya: "Друг", sloi: bashnyaDruga }] : null;
  let W = 0, HH = 0, dpr = 1, baza = 1;       // экран и масштаб поля
  let cam = 0, zoom = 1, pol = 0, proshlo = 0; // камера: подъём, приближение, где стоит бургер
  let levyj = 0, celPol = 0;                   // карточка сбоку занимает место слева, куда придёт стол

  const osnova = { x: -S.START / 2, w: S.START };
  const verh = () => sloi[sloi.length - 1] || osnova;
  const vysota = () => BULKA + sloi.length * H;

  function razmer() {
    W = innerWidth; HH = innerHeight; dpr = Math.min(3, devicePixelRatio || 1);
    pole.width = Math.round(W * dpr); pole.height = Math.round(HH * dpr);
    baza = Math.min(1.5, W / S.POLE, HH / 600);
    kamera(1);
  }

  // Куда стремится камера. В игре верх башни у середины экрана, на карточках виден весь бургер.
  function kamera(dolya) {
    let c = 0, z = baza, p = HH - 72;
    if (etap === "igra" || etap === "padenie") {
      c = Math.max(0, vysota() - (p - HH * 0.52) / z);
    } else {
      const karta = ["igMoi", "igStart", "igFinal"].map($).find((k) => !k.hidden) || $("igFinal");
      // Карточка снизу: бургер стоит над ней. Карточка сбоку (широкий экран): бургеру вся высота
      const sboku = karta.offsetLeft + karta.offsetWidth < W / 2 - Math.min(100, 100 * baza);
      if (karta.offsetHeight && !sboku) p = HH - karta.offsetHeight - 16 - 28;
      levyj = sboku ? karta.offsetLeft + karta.offsetWidth : 0;
      const mesto = p - (etap === "start" ? 76 : 84);
      // Прежний рекорд тоже в кадре: видно, сколько до него осталось
      z = Math.min(baza, mesto / Math.max(vysota() + R.vysotaKryshki(verh().w) + 8, etap === "itog" ? BULKA + nachalnyj * H : 0));
    }
    celPol = p;
    cam += (c - cam) * dolya; zoom += (z - zoom) * dolya; pol += (p - pol) * dolya;
  }

  function risuj() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = C.mustard; g.fillRect(0, 0, W, HH);
    const niz = pol + cam * zoom; // экранный уровень стола
    if (niz < HH) {
      g.fillStyle = C.tile; g.fillRect(0, niz, W, HH - niz);
      g.fillStyle = C.coal; g.fillRect(0, niz, W, 3);
    }
    const dvoe = para();
    if (dvoe) { // над башнями место для ценника и разницы
      P.risuj(g, dvoe, { cx: (levyj + W) / 2, shirina: W - levyj, stol: niz, mesto: celPol - (dvoe.length > 1 ? 134 : 106), baza, t: tiho.matches ? P.VSE : vremya });
      return;
    }
    if (etap !== "start") otmetki(niz);

    g.save();
    g.translate(W / 2, niz); g.scale(zoom, zoom);
    R.niz(g, osnova.x, osnova.w, -BULKA, BULKA);
    const pervyj = Math.max(0, Math.floor((cam - 80) / H)); // ниже экрана не рисуем
    for (let i = pervyj; i < sloi.length; i++) {
      const y = -(BULKA + (i + 1) * H);
      const szhat = i === sloi.length - 1 && !tiho.matches ? 0.22 * Math.max(0, 1 - sel / 0.16) : 0;
      if (szhat) { g.save(); g.translate(0, y + H); g.scale(1, 1 - szhat); R.sloj(g, sloi[i], -H, H); g.restore(); }
      else R.sloj(g, sloi[i], y, H);
    }
    if (etap === "igra") {
      const v = verh(), x = S.mesto(vozrast * 1000, sloi.length) - v.w / 2;
      R.sloj(g, { vid: S.vid(sloi.length), ox: x, ow: v.w, x, w: v.w }, -(vysota() + H + 10), H);
    }
    if (krysha) R.kryshka(g, verh().x, verh().w, -(vysota() + krysha.y));
    kuski.forEach((k) => {
      g.save(); g.translate(k.x + k.w / 2, k.y); g.rotate(k.a);
      R.sloj(g, { vid: k.vid, ox: k.ox - k.x - k.w / 2, ow: k.ow, x: -k.w / 2, w: k.w }, -H / 2, H);
      g.restore();
    });
    if (slova) {
      g.globalAlpha = Math.min(1, (0.8 - slova.t) * 4); g.fillStyle = C.coal;
      g.font = "800 22px Montserrat, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(slova.text, 0, -(vysota() + H + 34 + (tiho.matches ? 0 : slova.t * 26))); g.globalAlpha = 1;
    }
    g.restore();
  }

  // Отметки высоты по краям поля: каждые 10 слоёв, свой рекорд, рекорд друга
  function otmetki(niz) {
    const pol2 = Math.min(W / 2 - 12, 180 * zoom), lev = W / 2 - pol2, prav = W / 2 + pol2;
    const liniya = (n, text, cvet, sprava) => {
      const y = niz - (BULKA + n * H) * zoom;
      if (y < 70 || y > HH) return;
      g.strokeStyle = cvet; g.globalAlpha = 0.35; g.lineWidth = 2; g.setLineDash([4, 6]);
      g.beginPath(); g.moveTo(lev, y); g.lineTo(prav, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      R.metka(g, text, sprava ? prav : lev, y, cvet, sprava);
    };
    const shag = zoom * H * 10 < 30 ? 50 : 10; // вся башня на экране мелко: отметки реже
    const do_ = Math.ceil((cam + HH / zoom) / H);
    for (let n = shag; n <= do_; n += shag) if (n !== nachalnyj) liniya(n, String(n), C.coal, false);
    if (nachalnyj) liniya(nachalnyj, "Рекорд " + nachalnyj, C.red, false);
    if (drug) liniya(drug, "Друг " + drug, C.red, true);
  }

  function shag(dt) {
    vozrast += dt; sel += dt; vremya += dt;
    if (slova && (slova.t += dt) > 0.8) slova = null;
    kuski.forEach((k) => { k.vy += 1500 * dt; k.y += k.vy * dt; k.x += k.vx * dt; k.a += k.va * dt; });
    kuski = kuski.filter((k) => k.y < -cam + HH / zoom);
    if (krysha && krysha.y > 0) {
      krysha.v += 1900 * dt; krysha.y = Math.max(0, krysha.y - krysha.v * dt);
      if (!krysha.y) buzz(14);
    }
    if (etap === "padenie" && (proshlo += dt) > 0.9) itog();
    kamera(tiho.matches ? 1 : 1 - Math.exp(-dt * 7));
  }

  let ranshe = 0;
  function kadr(t) {
    const dt = Math.min(0.05, (t - ranshe) / 1000 || 0); // вкладка спала: время не прыгает
    ranshe = t; shag(dt); risuj();
    requestAnimationFrame(kadr);
  }

  const buzz = (x) => { try { navigator.vibrate && navigator.vibrate(x); } catch (e) { /* нет вибрации */ } };
  function kusok(s, vid, ox, ow, kuda) {
    if (tiho.matches) return;
    kuski.push({ vid, ox, ow, x: s.x, w: s.w, y: -(vysota() + H / 2), vx: kuda * 70, vy: -60, a: 0, va: kuda * 2.6 });
  }

  function nachat() {
    if (konec || !popytka) { popytka = 0; luchshaya = []; spor = ""; konec = false; doSerii = Rek.rekord(); }
    popytka++;
    $("igPopytka").textContent = `Попытка ${popytka} из ${S.POPYTOK}`; $("igPopytka").hidden = false;
    etap = "igra"; sloi = []; kuski = []; slova = null; krysha = null; ryad = 0; vozrast = 0; proshlo = 0;
    nachalnyj = Rek.rekord(); Rek.knopka(false);
    $("igStart").hidden = $("igFinal").hidden = true;
    $("igScore").hidden = false; $("igScore").textContent = "0";
  }

  function kasanie() {
    // Первые 0,12 с после падения слоя касание не считаем: случайное двойное нажатие
    if (etap !== "igra" || vozrast < 0.12) return;
    const v = verh(), n = sloi.length, vid = S.vid(n), x = S.mesto(vozrast * 1000, n) - v.w / 2;
    const r = S.uronit(v, x, ryad);
    if (!r) {
      kusok({ x, w: v.w }, vid, x, v.w, x < v.x ? -1 : 1);
      etap = "padenie"; proshlo = 0; krysha = { y: tiho.matches ? 0 : 260, v: 0 }; buzz([20, 40, 30]);
      return;
    }
    if (r.srez) kusok(r.srez, vid, x, v.w, r.srez.x < r.x ? -1 : 1);
    // «Ровно»: слой встаёт на место целиком, срезов на нём нет
    sloi.push(r.rovno ? { vid, ox: r.x, ow: r.w, x: r.x, w: r.w } : { vid, ox: x, ow: v.w, x: r.x, w: r.w });
    ryad = r.ryad; vozrast = 0; sel = 0;
    if (r.rovno) slova = { text: ryad > 1 ? "Ровно ×" + ryad : "Ровно", t: 0 };
    buzz(r.rovno ? [8, 30, 8] : 8);
    const s = $("igScore");
    s.textContent = sloi.length; s.classList.remove("ig-bump"); void s.offsetWidth; s.classList.add("ig-bump");
  }

  function itog() {
    const n = sloi.length, novyj = n > nachalnyj;
    stat("Сыграли", korzina(n));
    etap = "itog"; vremya = 0;
    Rek.dobavit(n); Rek.knopka(true, novyj);
    if (n > luchshaya.length) luchshaya = sloi.slice();
    const best = luchshaya.length, estEshe = popytka < S.POPYTOK;
    spor = S.itogSpora(best, popytka, drug);
    konec = !!spor || !estEshe;
    if (konec) sloi = luchshaya; // в зачёт идёт лучшая: её и показываем
    if (spor) stat("Чем кончился спор", spor === "vyshe" ? "Обошёл друга" : spor === "rovno" ? "Ничья" : "Друг выше");

    $("igTitle").textContent = spor === "vyshe" ? "Ваша башня выше" : spor === "rovno" ? "Ничья" : spor === "nizhe" ? "Башня друга выше"
      : novyj && nachalnyj && !drug ? "Новый рекорд" : S.sloev(konec ? best : n);
    const vysokaya = novyj && nachalnyj && !drug ? S.sloev(n) + "." : "", ostalos = `Осталось попыток: ${S.POPYTOK - popytka}.`;
    const svoj = novyj && nachalnyj ? "Это ваш новый рекорд." : "";
    $("igNote").textContent = (spor === "rovno" ? [`У вас по ${S.sloev(best)}. Нужен ещё один слой.`, svoj]
      : spor ? [`У вас ${S.sloev(best)}, у друга ${drug}.`, svoj]
      : konec ? (best ? [vysokaya, S.oRekorde(best, doSerii), "Теперь очередь друга."] : ["Ни один слой не удержался. Попробуйте ещё раз."])
      : drug ? [n === drug ? "Вровень с другом, нужен ещё один слой." : `До башни друга ${S.sloev(drug - n)}.`, svoj, ostalos]
      : [vysokaya, S.oRekorde(n, nachalnyj), ostalos]).filter(Boolean).join(" ");

    // Пока есть попытки, главное играть дальше. В конце главное отправить другу.
    const snova = $("igAgain"), drugu = $("igFriend");
    snova.textContent = !konec ? "Следующая попытка" : spor ? "Реванш" : "Играть заново";
    drugu.textContent = spor ? "Отправить итог другу" : "Вызвать друга в WhatsApp";
    drugu.href = "https://wa.me/?text=" + encodeURIComponent(spor ? S.tekstItoga(spor, best, drug) : S.tekstVyzova(best));
    drugu.hidden = spor ? false : !!drug || !best;
    const glavnaya = konec && !drugu.hidden;
    snova.className = "btn btn-wide " + (glavnaya ? "btn-soft" : "btn-main");
    $("igFinal").insertBefore(glavnaya ? drugu : snova, $("igNote").nextSibling);
    $("igRyad").hidden = $("igStorisKak").hidden = !konec || !best;
    $("igPopytka").hidden = true;
    $("igScore").hidden = true; $("igFinal").hidden = false;
    (glavnaya ? drugu : snova).focus({ preventScroll: true });
  }

  let toastT = 0;
  function skazat(text) {
    const t = $("igToast"); t.textContent = text; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2800);
  }

  pole.addEventListener("pointerdown", (e) => { e.preventDefault(); kasanie(); });
  addEventListener("keydown", (e) => {
    if ((e.key === " " || e.key === "Enter") && etap === "igra" && !e.repeat) { e.preventDefault(); kasanie(); }
  });
  $("igPlay").addEventListener("click", nachat);
  $("igAgain").addEventListener("click", nachat);
  // На своём компьютере вызов не отправляем: ссылка в нём ведёт на сайт
  $("igFriend").addEventListener("click", (e) => {
    if (location.hostname !== "ramburger.ru") { e.preventDefault(); skazat("Вызов отправляется только с сайта кафе"); return; }
    stat(spor ? "Отправили итог" : "Вызвали друга", korzina(luchshaya.length));
  });
  $("igEda").addEventListener("click", () => stat("Пошли выбирать еду", "После игры"));
  $("igFoto").addEventListener("click", async () => {
    const { kak, ssylka } = await window.Kartinka.otdat(luchshaya);
    if (kak && kak !== "otmena") stat("Картинка для сторис", korzina(luchshaya.length));
    if (kak === "sohranili") skazat(ssylka ? "Картинка сохранена, ссылка скопирована" : "Картинка сохранена на телефон");
    if (kak === "otdali" && ssylka) skazat("Ссылка на меню скопирована");
    if (!kak) skazat("Не получилось. Попробуйте ещё раз.");
  });
  addEventListener("resize", razmer);

  stat("Открыли игру", drug ? "По вызову друга" : /[?&]otkuda=menu(?:&|$)/.test(location.search) ? "С главного экрана" : "Без вызова");

  // Первый экран: готовый бургер, чтобы сразу было ясно, что собираем
  if (drug) {
    $("igZag").textContent = "Друг вызывает вас";
    $("igCall").textContent = `Его башня: ${S.sloev(drug)}. Обойдёте?`; $("igCall").hidden = false;
    $("igKak").textContent = "У вас 3 попытки. Постройте выше и отправьте ему итог.";
    $("igPlay").textContent = "Принять вызов";
  }
  [0, 6, -4, 3, -2].forEach((d, i) => sloi.push({ vid: S.vid(i), ox: osnova.x + d, ow: S.START, x: osnova.x + d, w: S.START }));
  krysha = { y: 0, v: 0 };
  Rek.knopka(true);
  razmer();
  requestAnimationFrame(kadr);

  // Для проверки на своём компьютере: что сейчас в игре
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.Proba = { kasanie, shag, risuj, mesto: (n, t) => S.mesto(t, n), vid: () => ({ etap, popytka, spor, konec, best: luchshaya.length, n: sloi.length, verh: verh(), x: S.mesto(vozrast * 1000, sloi.length) - verh().w / 2, ryad }) };
  }
})();
