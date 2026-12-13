// Игра «Башня»: правила счёта без экрана. Проверка: node tests/igra.test.js
// Поле у всех одной ширины в своих единицах: на любом телефоне игра одинаково трудная.
// Место слоя зависит только от времени и номера: потом по касаниям можно будет проверить рекорд.

(function (root) {
  const POLE = 360;    // ширина поля
  const START = 190;   // ширина первого слоя
  const VYSOTA = 24;   // высота слоя
  const ROVNO = 5;     // промах до 5 единиц: «Ровно», ничего не срезаем
  const MINIMUM = 10;  // остался кусочек тоньше: слой упал
  const PRIBAVKA = 12; // с третьего «Ровно» подряд слой снова становится шире
  const VIDY = ["salat", "kotleta", "syr", "pomidor", "ogurec", "kotleta", "syr", "luk"];

  const vid = (n) => VIDY[n % VIDY.length];
  // Скорость слоя номер n (с нуля), единиц в секунду
  const skorost = (n) => Math.min(430, 170 + n * 7);

  // Середина слоя через ms после появления: ездит от края до края, стороны чередуются
  function mesto(ms, n) {
    const put = POLE - 50, krug = ((ms / 1000) * skorost(n)) % (put * 2);
    const x = krug < put ? krug : put * 2 - krug;
    return (n % 2 ? -1 : 1) * (x - put / 2);
  }

  // Слой падает на верх башни. niz: { x, w }, x: левый край. Слой той же ширины.
  // Ответ: null (мимо) или { x, w, rovno, ryad, srez }. srez: отрезанный кусок { x, w } или null.
  function uronit(niz, x, ryad) {
    const d = x - niz.x;
    if (Math.abs(d) <= ROVNO) {
      const r = ryad + 1;
      const w = r >= 3 ? Math.min(START, niz.w + PRIBAVKA) : niz.w;
      return { x: niz.x - (w - niz.w) / 2, w, rovno: true, ryad: r, srez: null };
    }
    const w = niz.w - Math.abs(d);
    if (w < MINIMUM) return null;
    return {
      x: Math.max(x, niz.x), w, rovno: false, ryad: 0,
      srez: d > 0 ? { x: niz.x + niz.w, w: d } : { x, w: -d },
    };
  }

  // 1 слой, 2 слоя, 5 слоёв
  function sloev(n) {
    const a = n % 10, b = n % 100;
    return n + (a === 1 && b !== 11 ? " слой" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? " слоя" : " слоёв");
  }

  // Вызов друга из адреса: ?vyzov=23. Чужое и странное не берём.
  function vyzov(search) {
    const m = /[?&]vyzov=(\d{1,3})(?:&|$)/.exec(search || "");
    return m ? Number(m[1]) : 0;
  }

  // Спор двух друзей (2026-12-13): у каждого 3 попытки, в зачёт идёт лучшая башня.
  // На что спорят, решают сами друзья: в игре и в сообщениях об этом ни слова (решение автора).
  const POPYTOK = 3;
  const SAJT = "https://ramburger.ru/igra/";

  // Кто выше: "vyshe" (обошли друга, сразу), "rovno", "nizhe" (после третьей попытки), "": спор ещё идёт
  function itogSpora(luchshaya, popytka, drug) {
    if (!drug) return "";
    if (luchshaya > drug) return "vyshe";
    if (popytka < POPYTOK) return "";
    return luchshaya === drug ? "rovno" : "nizhe";
  }

  // Сообщения другу. Ссылка несёт высоту, которую надо обойти. Проиграли: ссылка без высоты, друг строит заново.
  const tekstVyzova = (n) => `Кто построит башню выше? У меня ${sloev(n)}, у тебя ${POPYTOK} попытки. ${SAJT}?vyzov=${n}`;
  function tekstItoga(itog, n, drug) {
    if (itog === "vyshe") return `Моя башня выше: у меня ${sloev(n)}, у тебя ${drug}. Отыграешься? ${SAJT}?vyzov=${n}`;
    if (itog === "rovno") return `Ничья: у нас по ${sloev(n)}. Построишь выше? ${SAJT}?vyzov=${n}`;
    return `Твоя башня выше: у тебя ${sloev(drug)}, у меня ${n}. Давай ещё раз: ${SAJT}`;
  }

  // Лучшие башни гостя (2026-12-13): до пяти, высокие сверху, при равных раньше та, что построена раньше. d: "2026-12-13"
  const LUCHSHIH = 5;
  function vBashni(spisok, n, d) {
    if (!n) return spisok;
    const i = spisok.findIndex((b) => b.n < n), kuda = i < 0 ? spisok.length : i;
    return [...spisok.slice(0, kuda), { n, d }, ...spisok.slice(kuda)].slice(0, LUCHSHIH);
  }
  // Память телефона: испорченное не берём. staryj: рекорд числом, так хранили до версии 1.20.0
  function chitatBashni(text, staryj) {
    let o = [];
    try { o = JSON.parse(text); } catch (e) { /* испорчено */ }
    const spisok = (Array.isArray(o) ? o : []).filter((b) => b && Number.isInteger(b.n) && b.n > 0)
      .reduce((s, b) => vBashni(s, b.n, /^\d{4}-\d\d-\d\d$/.test(b.d) ? b.d : ""), []);
    const r = Number(staryj) || 0;
    return r > (spisok.length ? spisok[0].n : 0) ? vBashni(spisok, r, "") : spisok;
  }
  // Башня n рядом с прежним рекордом
  function oRekorde(n, rekord) {
    if (!n) return "";
    if (!rekord) return "Это ваш первый рекорд.";
    if (n > rekord) return `Выше прежнего рекорда на ${sloev(n - rekord)}.`;
    return n === rekord ? "Вровень с вашим рекордом." : `До рекорда ${sloev(rekord - n)}.`;
  }

  // Сторис после игры (2026-12-13): ссылка на меню со своей меткой, по ней видно гостей из сторис
  const SSYLKA_STORIS = "https://ramburger.ru/?utm_source=storis";
  const tekstStoris = (n) => `Моя башня: ${sloev(n)}. Меню и заказ: ${SSYLKA_STORIS}`;

  // Блюдо на постер (2026-12-13): каждый раз другое. Берём то, что гость видит в меню и может заказать, с фото.
  // Напитки и соусы не берём: на постере нужна еда. vidno: Live.visible (js/live.js)
  const bludaPostera = (menu, vidno) => menu.filter((g) => !g.hidden && !/напит/i.test(g.title))
    .flatMap((g) => g.items).filter((it) => vidno(it) && !it.off && it.photo && !/соус/i.test(it.name));

  // Следующее блюдо: случайное из тех, что ещё не были. Были все: круг заново, но не то же самое подряд.
  // byli: id по порядку показа. sluchaj: число от 0 до 1. Ответ: { bludo, byli }
  function drugoeBludo(bluda, byli, sluchaj) {
    if (!bluda.length) return { bludo: null, byli };
    let novye = bluda.filter((b) => !byli.includes(b.id));
    if (!novye.length) {
      byli = byli.slice(-1);
      novye = bluda.filter((b) => !byli.includes(b.id));
      if (!novye.length) novye = bluda;
    }
    const bludo = novye[Math.min(novye.length - 1, Math.floor(sluchaj * novye.length))];
    return { bludo, byli: byli.filter((id) => id !== bludo.id).concat(bludo.id) };
  }

  root.Schet = { POLE, START, VYSOTA, ROVNO, POPYTOK, vid, skorost, mesto, uronit, sloev, vyzov, itogSpora, tekstVyzova, tekstItoga, vBashni, chitatBashni, oRekorde, SSYLKA_STORIS, tekstStoris, bludaPostera, drugoeBludo };
})(window);
