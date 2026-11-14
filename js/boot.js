// Запуск меню: сначала правки админки из базы, потом всё остальное.
// Запрос к базе уходит ещё из <head> (js/live.js, Live.pending). Ждём ответ: с копией правок до 4 с,
// без копии до 8 с. Не дождались: открываем по копии, иначе по файлу меню.
// Копий две: в браузере гостя (с прошлого захода) и запасная на сайте (data/zapas.js, её пишет выкладка,
// 2026-11-14). Берём ту, что свежее по времени записи в базу. Причина: без связи с базой новый гость
// видел меню из файла: старые цены, убранные блюда, без акции.
// Ответ пришёл позже и правки другие: копию обновляем. Гость ещё ничего не нажимал: меню открывается заново один раз.
// Меню открыто долго (2026-11-14): сверяемся с базой, когда гость вернулся на страницу, открыл заказ
// и раз в 5 минут. Правки другие: меню открывается заново, корзина и поля заказа остаются (js/order.js).

(function () {
  const L = window.Live;
  // js/version.js раньше js/app.js: экран «О кафе» показывает номер версии
  const APP = ["js/data.js", "js/icons.js", "js/cart.js", "js/zakaz.js", "js/ui.js", "js/stats.js", "js/menu.js", "js/order.js", "js/version.js", "js/app.js", "js/install.js"];
  // Номер версии из адреса boot.js (его ставит выложить-сайт.py): все файлы меню из одной выкладки
  const me = document.currentScript && document.currentScript.src;
  const ver = me && me.includes("?v=") ? "?v=" + me.split("?v=")[1] : "";
  const RELOADED = "ramburger-reloaded", RENEWED = "ramburger-renewed", AT = L.CACHE + "-at";
  const EVERY = 5 * 60000, PAUSE = 30000, GAP = 60000;
  let started = false, used = null, touched = false;

  function start(live) {
    if (started) return;
    started = true;
    used = live;
    window.MENU_DATA = L.merge(window.MENU_DATA, live);
    APP.forEach((src) => {
      const s = document.createElement("script");
      s.src = src + ver;
      s.async = false;
      document.body.appendChild(s);
    });
  }

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(v, at) {
      try {
        localStorage.setItem(L.CACHE, JSON.stringify(v));
        localStorage.setItem(AT, at || "");
      } catch (e) { /* без хранилища живём без копии */ }
    },
  };
  const copy = store.get(L.CACHE);
  const cached = () => { try { return JSON.parse(copy); } catch (e) { return null; } };
  // Запасная копия сайта: { at, live }. Файла нет или он битый: живём без неё.
  const Z = window.LIVE_ZAPAS && typeof window.LIVE_ZAPAS === "object" && "live" in window.LIVE_ZAPAS ? window.LIVE_ZAPAS : null;
  const ms = (s) => Date.parse(s || "") || 0;
  // Без ответа базы: копия браузера, если она не старше запасной. Копия без времени (до 2026-11-14) главнее.
  function spare() {
    if (copy === null) return Z ? Z.live : null;
    const mine = ms(store.get(AT));
    return Z && mine && ms(Z.at) > mine ? Z.live : cached();
  }

  ["pointerdown", "keydown", "wheel"].forEach((ev) => addEventListener(ev, () => { touched = true; }, { once: true, passive: true }));
  const late = setTimeout(() => start(spare()), copy !== null || Z ? 4000 : 8000);

  (L.pending || L.fetchLive(10000)).then((r) => {
    clearTimeout(late);
    store.set(r.live, r.at);
    if (!started) {
      try { sessionStorage.removeItem(RELOADED); } catch (e) { /* нет хранилища: не страшно */ }
      start(r.live);
      return;
    }
    if (JSON.stringify(r.live) === JSON.stringify(used) || touched) return;
    try {
      if (sessionStorage.getItem(RELOADED)) return;
      sessionStorage.setItem(RELOADED, "1");
    } catch (e) { return; }
    location.reload();
  }, () => { clearTimeout(late); start(spare()); });

  // Меню открыто долго: правки кафе не должны ждать, пока гость сам обновит страницу.
  // Гость печатает (адрес, пожелания): не мешаем, сверимся в следующий раз. Чаще раза в минуту меню заново не открываем.
  let last = Date.now(), busy = false;
  const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName || ""); };
  async function fresh() {
    if (!started || busy || document.hidden || !L.fetchLive || Date.now() - last < PAUSE) return;
    busy = true;
    last = Date.now();
    try {
      const r = await L.fetchLive(10000);
      store.set(r.live, r.at);
      if (JSON.stringify(r.live) === JSON.stringify(used) || typing()) return;
      const was = Number(sessionStorage.getItem(RENEWED)) || 0;
      if (Date.now() - was < GAP) return;
      sessionStorage.setItem(RENEWED, String(Date.now()));
      // Для js/app.js: вернуть место на странице и сказать гостю, что меню обновилось
      sessionStorage.setItem("ramburger-renew-note", String(Math.round(window.scrollY || 0)));
      location.reload();
    } catch (e) { /* нет связи или хранилища: меню остаётся как есть */ } finally { busy = false; }
  }
  document.addEventListener("visibilitychange", fresh);
  addEventListener("pageshow", (e) => { if (e && e.persisted) fresh(); });
  addEventListener("hashchange", () => { if (location.hash === "#order") fresh(); });
  setInterval(fresh, EVERY);
})();
