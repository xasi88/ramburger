// Корзина: количество, суммы, скидки.
// Ключ строки: "hotdog" (блюдо), "shawarma@2" (блюдо, вариант 2), "combo:x" (комбо со своей ценой).
// Корзина хранится в браузере гостя, чтобы не пропасть при перезагрузке.

window.Cart = (function () {
  const KEY = "ramburger-cart";
  const D = window.Data;
  const byId = D.dish;

  // Что лежит под ключом: название, цена, полная цена до скидки, картинка
  function info(key) {
    if (key.startsWith("combo:")) {
      const c = D.combo(key.slice(6));
      if (!c) return null;
      return { key, name: `Комбо «${c.name}»`, price: c.price, full: D.comboFull(c), art: c, combo: c };
    }
    const [id, o] = key.split("@");
    const it = byId[id];
    if (!it || it.off) return null;
    const hasOpts = it.options && it.options.length;
    if (hasOpts && (o === undefined || !it.options[o])) return null;
    if (!hasOpts && o !== undefined) return null;
    const base = D.optPrice(it, o);
    // «Шаурма, большая»: размер сразу виден и гостю, и менеджеру в WhatsApp
    return { key, id, name: hasOpts ? `${it.name}, ${it.options[o].name.toLowerCase()}` : it.name, price: D.cut(base, it.discount), full: base, art: it, item: it };
  }

  let state = {};
  try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { state = {}; }
  // Размер в ключе стоит номером ("shawarma@2"). Рядом храним название размера (2026-11-14):
  // кафе поменяло размеры, и под тем же номером уже другой. Такая строка уходит из корзины, гость видит подсказку.
  const NAMES = "ramburger-cart-names";
  let names = {};
  try { names = JSON.parse(localStorage.getItem(NAMES)) || {}; } catch (e) { names = {}; }
  const optName = (k) => { const i = info(k); return i && i.item && i.item.options && i.item.options.length ? i.item.options[k.split("@")[1]].name : ""; };
  // dropped: сколько строк убрано при открытии (блюда нет в меню, нет в наличии, размер стал другим)
  let dropped = 0;
  for (const k of Object.keys(state)) {
    const gone = !info(k), other = !gone && typeof names[k] === "string" && names[k] !== optName(k);
    if (gone || other || !(state[k] > 0)) { if (state[k] > 0) dropped++; delete state[k]; }
  }

  const listeners = [];
  function save() {
    for (const k of Object.keys(names)) if (!state[k]) delete names[k];
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      localStorage.setItem(NAMES, JSON.stringify(names));
    } catch (e) { /* без хранилища корзина живёт до перезагрузки */ }
    listeners.forEach((fn) => fn());
  }

  const rub = (n) => n.toLocaleString("ru-RU") + " ₽";

  // Итог со скидкой на заказ от суммы и скидкой по акции из админки (2026-11-12).
  // Скидка акции считается от суммы блюд (цены блюд уже со своими скидками), доставка не входит. Рубли округляются.
  // calc считает любые строки [{ info, qty }]: корзину гостя и заказ на странице проверки (js/zakaz.js)
  function calc(lines) {
    const s = lines.reduce((a, l) => a + l.info.price * l.qty, 0);
    const b = D.bonus();
    const discount = b && s >= b.min ? Math.round((s * b.percent) / 100) : 0;
    const p = D.promo && D.promo();
    const promoPercent = p && p.percent > 0 ? p.percent : 0;
    const promoCut = Math.round(((s - discount) * promoPercent) / 100);
    return { sum: s, discount, promoPercent, promoCut, total: s - discount - promoCut, bonus: b, need: b && s < b.min ? b.min - s : 0 };
  }

  const summary = () => calc(Object.keys(state).map((k) => ({ info: info(k), qty: state[k] })));

  return {
    byId,
    dropped,
    rub,
    info,
    qty: (key) => state[key] || 0,
    // Сколько порций блюда во всех вариантах
    qtyDish: (id) => Object.keys(state).reduce((s, k) => (k === id || k.startsWith(id + "@") ? s + state[k] : s), 0),
    add(key) { if (!info(key)) return; state[key] = (state[key] || 0) + 1; if (optName(key)) names[key] = optName(key); save(); },
    sub(key) { if (!state[key]) return; state[key] -= 1; if (!state[key]) delete state[key]; save(); },
    clear() { state = {}; save(); },
    lines: () => Object.keys(state).map((k) => ({ key: k, info: info(k), qty: state[k] })),
    count: () => Object.values(state).reduce((a, b) => a + b, 0),
    total: () => summary().total,
    summary,
    calc,
    onChange(fn) { listeners.push(fn); },
  };
})();
