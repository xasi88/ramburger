// Заказ: расчёт, текст для WhatsApp и ссылка проверки (2026-11-14).
// Файлом пользуются экран заказа (js/order.js) и страница проверки (z/z.js): текст и сумму считает один код.
// Ссылка проверки стоит в конце заказа. В ней: блюда, количество, получение, село и итог сайта. Цен в ней нет.
// Работница кафе нажимает ссылку: страница считает заказ заново по ценам меню кафе.
// Гость может переписать текст в WhatsApp, но цены на странице проверки берутся из меню, а не из текста.
// Адрес, время, оплата и пожелания в ссылку не идут: личное в адреса не кладём.
// Заказ в коде: z = { items: [[ключ корзины, количество]], mode: "delivery" | "pickup", place: "село" }.
// z.gift есть только у заказа из ссылки: подарок, который видел гость, { key, from, qty }, или null (подарка не было).
// Подарок едет в ссылке (2026-12-13): кафе меняет и выключает подарки, а обещанное гостю в чеке остаётся.

window.Zakaz = (function () {
  const L = window.Live, D = window.Data, O = window.ORDER, cart = window.Cart;
  const placeOf = (name) => O.places.find((p) => p.name === name);
  // Цена не задана: текст кафе (у Рамбургера «по тарифу такси», js/live.js, noPrice)
  const feeOf = (price) => (price === null ? O.noPrice : price ? cart.rub(price) : "бесплатно");

  // Цена доставки в село. null: село не выбрано или цена не задана (по тарифу такси).
  // Бесплатная доставка от суммы блюд (O.free, 2026-12-06): только в сёла с ценой, сумма уже со скидками.
  function feeFor(place, food) {
    if (!place || place.price === null) return null;
    return O.free > 0 && food >= O.free ? 0 : place.price;
  }
  // Сколько блюд добавить до бесплатной доставки. 0: уже бесплатно или порога нет (село по тарифу такси, цена 0).
  function needFree(place, food) {
    if (!(O.free > 0) || (place && !(place.price > 0))) return 0;
    return Math.max(0, O.free - food);
  }

  // Подарок к заказу: старшая ступень, которую набрала сумма блюд (уже со скидками). При доставке и «с собой» одинаково.
  const steps = () => (D.gifts ? D.gifts() : []);
  const giftFor = (food) => steps().filter((g) => food >= g.from).pop() || null;
  // Следующая ступень, до которой гость ещё не дошёл, или null
  const nextGift = (food) => steps().find((g) => food < g.from) || null;

  // Подарок заказа: из ссылки, а в корзине и в старой ссылке (до 1.20.0) по настройкам меню
  function giftOfZ(z, food) {
    if (z.gift === undefined) return giftFor(food);
    return z.gift && (D.giftPast(z.gift) || Object.assign({ name: "блюда уже нет в меню", label: "блюда уже нет в меню" }, z.gift));
  }

  // Суммы заказа по меню. missing: сколько строк не нашлось (блюда нет в меню, нет в наличии, размер другой).
  // fee: цена доставки, null: цена не задана или село не выбрано. С собой: 0.
  function sums(z) {
    const all = z.items.map(([key, qty]) => ({ key, qty, info: cart.info(key) }));
    const lines = all.filter((l) => l.info);
    const deliv = z.mode === "delivery", place = deliv ? placeOf(z.place) : null;
    const sm = cart.calc(lines);
    const fee = !deliv ? 0 : feeFor(place, sm.total);
    return { lines, missing: all.length - lines.length, sm, deliv, place, fee, gift: lines.length ? giftOfZ(z, sm.total) : null, total: sm.total + (fee || 0) };
  }

  // Текст заказа. x: адрес, время, оплата, пожелания (страница проверки их не знает).
  // short: строки блюд без суммы строки, для длинного заказа. head: первая строка.
  function text(z, x, short, head) {
    const guest = !!x; // текст от гостя: есть адрес, время, оплата. Без x: страница проверки, адреса нет
    x = x || {};
    const s = sums(z), sm = s.sm;
    const rows = s.lines.map(({ info, qty }, i) => `${i + 1}. ${info.name} × ${qty}` + (short ? "" : ` = ${cart.rub(info.price * qty)}`));
    // Подарок строкой под блюдами: кафе сразу кладёт его в пакет
    if (s.gift) rows.push(`Подарок: ${s.gift.name} × ${s.gift.qty}, бесплатно (заказ от ${cart.rub(s.gift.from)})`);
    const out = [head || "Здравствуйте! Заказ с сайта «Рамбургер».", "", ...rows, ""];
    // Акция из админки: кафе сразу видит, что гостю положено по акции
    const pr = D.promo && D.promo();
    if (pr) out.splice(1, 0, `Акция: ${pr.text}`);
    out.push(`Блюда: ${cart.rub(sm.sum)}`);
    if (sm.discount > 0) out.push(`Скидка на заказ ${sm.bonus.percent}%: −${cart.rub(sm.discount)}`);
    if (sm.promoCut > 0) out.push(`Скидка по акции ${sm.promoPercent}%: −${cart.rub(sm.promoCut)}`);
    const gift = s.deliv && s.fee === 0 && s.place && s.place.price > 0;
    if (s.deliv) out.push(`Доставка: ${feeOf(s.fee)}${gift ? ` (заказ от ${cart.rub(O.free)})` : ""}`);
    out.push(s.deliv && s.fee === null ? `*Итого без доставки: ${cart.rub(s.total)}*` : `*Итого: ${cart.rub(s.total)}*`, "");
    if (s.deliv) {
      out.push(`Получение: доставка${s.place ? `, ${s.place.name}` : ""}`);
      // Адрес необязателен (2026-12-06): гость не написал, кафе спросит в WhatsApp
      if (guest) out.push(`Адрес: ${x.addr || "напишу в чате"}`);
    } else {
      out.push(`Получение: заберу сам${x.time ? `, ${x.time}` : ""}`);
    }
    if (x.pay) out.push(`Оплата: ${x.pay}`);
    if (x.note) out.push(`Пожелания: ${x.note}`);
    return out.join("\n");
  }

  // Чек заказа для страницы z/ (2026-11-14, 1.11.0): те же числа, что в корзине гостя и в тексте заказа.
  // rows: блюдо, цена, количество, сумма строки. sums: строки под блюдами [название, значение]. way: получение.
  // gift: подарок { name, qty, from } или null, строка сразу под блюдами, платить за него не надо.
  // giftNow: подарок по настройкам сейчас другой. Ссылку гость может подделать, поэтому кафе видит предупреждение.
  function chek(z) {
    const s = sums(z), sm = s.sm, open = s.deliv && s.fee === null;
    const rows = s.lines.map(({ info, qty }) => ({ name: info.name, price: info.price, qty, sum: info.price * qty }));
    const list = [["Блюда", cart.rub(sm.sum)]];
    if (sm.discount > 0) list.push([`Скидка на заказ ${sm.bonus.percent}%`, `−${cart.rub(sm.discount)}`]);
    if (sm.promoCut > 0) list.push([`Скидка по акции ${sm.promoPercent}%`, `−${cart.rub(sm.promoCut)}`]);
    if (s.deliv) list.push(["Доставка", feeOf(s.fee)]);
    const way = s.deliv ? `Доставка${s.place ? `, ${s.place.name}` : ""}` : "Гость заберёт сам";
    const g = s.gift, now = giftFor(sm.total);
    const giftNow = g && !(now && now.key === g.key && now.qty === g.qty) ? (now ? now.label : "нет") : "";
    return { rows, gift: g && { name: g.name, qty: g.qty, from: g.from }, giftNow, sums: list, total: s.total, totalName: open ? "К оплате без доставки" : "К оплате", way, missing: s.missing };
  }

  // Заказ в хвост адреса и обратно. Знаки только буквы, цифры, дефис и точка: звёздочки и подчёркивания
  // WhatsApp читает как жирный и курсив. В конце 5 знаков сверки (Live.kod): ссылка обрезана или испорчена, мы это видим.
  const pack64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, ".").replace(/=+$/, "");
  const unpack64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/\./g, "/")), (c) => c.charCodeAt(0)));

  function pack(z) {
    const x = sums(z), g = x.gift;
    const s = JSON.stringify([1, z.items, z.mode === "delivery" ? "d" : "p", z.place || "", x.total, g ? [g.key, g.from, g.qty] : 0]);
    return pack64(s) + L.kod(s);
  }

  // Заказ из хвоста адреса: { z, total } или null (ссылка испорчена)
  function unpack(tail) {
    try {
      tail = String(tail || "");
      const s = unpack64(tail.slice(0, -5));
      if (tail.length < 10 || L.kod(s) !== tail.slice(-5)) return null;
      const a = JSON.parse(s);
      const okItem = (x) => Array.isArray(x) && x.length === 2 && typeof x[0] === "string" && Number.isInteger(x[1]) && x[1] > 0 && x[1] < 1000;
      if (!Array.isArray(a) || a[0] !== 1 || !Array.isArray(a[1]) || !a[1].length || !a[1].every(okItem)) return null;
      if ((a[2] !== "d" && a[2] !== "p") || typeof a[3] !== "string" || !Number.isFinite(a[4])) return null;
      const z = { items: a[1], mode: a[2] === "d" ? "delivery" : "pickup", place: a[3] }, g = a[5];
      // Подарок: 0 нет, [ключ, сумма, количество] есть. Нет поля: ссылка старая, подарок считаем по меню.
      if (g) {
        if (!Array.isArray(g) || typeof g[0] !== "string" || !(g[1] > 0) || !Number.isInteger(g[2]) || g[2] < 1 || g[2] > 20) return null;
        z.gift = { key: g[0], from: g[1], qty: g[2] };
      } else if (g === 0) z.gift = null;
      return { z, total: a[4] };
    } catch (e) { return null; }
  }

  // Адрес страницы проверки рядом с меню: на сайте кафе это его домен, на компьютере разработки localhost
  const base = typeof location !== "undefined" && location.href ? new URL("z/", location.href.split("#")[0]).href : "z/";
  const url = (z) => base + "#" + pack(z);

  return { sums, text, chek, pack, unpack, url, feeOf, feeFor, needFree, giftFor, nextGift };
})();
