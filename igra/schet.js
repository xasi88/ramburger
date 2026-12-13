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

  root.Schet = { POLE, START, VYSOTA, ROVNO, vid, skorost, mesto, uronit, sloev, vyzov };
})(window);
