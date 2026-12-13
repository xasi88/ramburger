// Данные для сайта: меню из data/menu.js с правками админки (js/live.js) и общие расчёты цен.
// Гость видит только блюда с названием и ценой, не скрытые, из включённых разделов.
// Блюда с отметкой «Хит» дополнительно стоят в разделе «Хиты» вверху меню.
// В разделе сначала то, что можно заказать, «нет в наличии» в конце (Live.sortItems, 2026-11-08).
// Комбо со своей ценой из нескольких блюд (promos.combos) у кафе нет: корзина их понимает.
// Заказ у гостя (ночью, с собой, сёла, оплата): window.ORDER, вид в js/live.js.
// Акция в меню из админки (2026-11-12): Data.promo(), баннер в js/menu.js, строка в заказе в js/order.js.
// Подарки к заказу по ступеням (2026-12-13): Data.gifts(), расчёт в js/zakaz.js, полоска и строка в js/order.js.

(function () {
  const src = window.MENU_DATA;
  const promos = Object.assign({ banners: [], combos: [], bonus: { active: false, min: 0, percent: 0 } }, src.promos || {});
  const shown = src.menu
    .filter((g) => !g.hidden)
    .map((g) => Object.assign({}, g, { items: window.Live.sortItems(g.items.filter(window.Live.visible)) }))
    .filter((g) => g.items.length);
  const hits = window.Live.sortItems(shown.flatMap((g) => g.items).filter((it) => it.hit));

  window.CAFE = src.cafe;
  window.ORDER = window.Live.orderOf(src.order);
  window.MENU = hits.length ? [{ id: "hits", title: "Хиты", note: "", items: hits }].concat(shown) : shown;
  window.PROMOS = promos;
  const O = window.ORDER;

  // Доставка коротко: «Доставка 150 ₽», «Доставка от 150 ₽» или просто «Доставка», если цен нет
  function deliveryText() {
    const known = O.places.filter((p) => p.price !== null).map((p) => p.price);
    if (!known.length) return "Доставка";
    const min = Math.min(...known), one = O.places.every((p) => p.price === min);
    if (min === 0) return one ? "Бесплатная доставка" : "Доставка от 0 ₽";
    return `Доставка ${one ? "" : "от "}${min.toLocaleString("ru-RU")} ₽`;
  }

  const dish = {};
  shown.forEach((g) => g.items.forEach((it) => { dish[it.id] = it; }));
  // Все блюда меню, и скрытые тоже: подарком может быть соус или напиток, которого нет в меню
  const all = {};
  src.menu.forEach((g) => g.items.forEach((it) => { all[it.id] = it; }));

  // Подарки к заказу (2026-12-13): ступени по возрастанию суммы, [{ key, from, qty, name, label, item }]. label: «2 × Кола».
  const gifts = () => (O.gifts || []).map((g) => gift(g)).filter(Boolean);
  // Ступени нет: блюда нет, оно удалено, без названия или «нет в наличии», размер другой.
  // past: подарок из уже отправленного заказа (чек): блюдо могли убрать из меню, имя всё равно нужно
  function gift(g, past) {
    const [id, o] = g.key.split("@"), it = all[id];
    if (!it || (past !== true && (it.off || it.deleted)) || !String(it.name || "").trim()) return null;
    const opts = it.options && it.options.length;
    if (opts ? !it.options[o] : o !== undefined) return null;
    const name = opts ? `${it.name}, ${it.options[o].name.toLowerCase()}` : it.name;
    return { key: g.key, from: g.from, qty: g.qty, name, label: g.qty > 1 ? `${g.qty} × ${name}` : name, item: it };
  }

  // Цена со скидкой блюда. Рубли без копеек.
  const cut = (price, discount) => (discount > 0 ? Math.round((price * (100 - discount)) / 100) : price);
  const optPrice = (it, i) => (it.options && it.options[i] ? it.options[i].price : it.price);
  const minPrice = (it) => (it.options && it.options.length ? Math.min(...it.options.map((o) => o.price)) : it.price);

  // Акция действует, если включена и срок не прошёл (until: "2026-12-31" включительно)
  // Сегодня по Москве: срок кончается в полночь у кафе, а не в 3 часа ночи
  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Moscow" }).format(new Date());
  const live = (x) => x && x.active !== false && (!x.until || x.until >= today());

  function comboFull(c) {
    return c.items.reduce((s, x) => (dish[x.id] ? s + optPrice(dish[x.id], x.opt) * (x.qty || 1) : s), 0);
  }
  const comboOk = (c) => live(c) && c.items.length > 0 && c.items.every((x) => dish[x.id] && !dish[x.id].off);

  window.Data = {
    dish,
    cut,
    optPrice,
    minPrice,
    live,
    comboFull,
    combos: () => promos.combos.filter(comboOk),
    combo: (id) => promos.combos.find((c) => c.id === id && comboOk(c)),
    // Акция видна гостю: включена, есть текст, срок не прошёл
    promo: () => { const p = window.Live.promoOf(src.promo); return p.active && p.text && live(p) ? p : null; },
    bonus: () => (live(promos.bonus) && promos.bonus.percent > 0 ? promos.bonus : null),
    deliveryText,
    gifts,
    giftPast: (g) => gift(g, true),
    // Заказ можно отправить: кафе открыто или ночью заказы принимают
    openNow: (date) => window.Live.openNow(window.CAFE, date),
    canOrder: (date) => O.night || window.Live.openNow(window.CAFE, date),
  };
})();
