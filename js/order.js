// Заказ: список блюд, доставка или с собой, село, оплата, сумма, отправка в WhatsApp кафе.
// Один и тот же заказ показан на экране «Заказ» и в боковой панели большого экрана.
// Текст для WhatsApp собран так, чтобы менеджер кафе сразу видел блюда, размеры, сумму, село, адрес и оплату.
// Сёла с ценой доставки, оплату, «с собой» и ночные заказы Ильяс меняет в админке (window.ORDER, вид в js/live.js).
// Чтобы заказ шёл в 2-3 нажатия (2026-12-06): поля помнит телефон, адрес необязателен, пожелания за кнопкой.
// Средний чек: полоска «Ещё N ₽, и доставка бесплатно» или «…и Кола в подарок» (подарки по ступеням 2026-12-13, видна ближняя цель). Ряд «Добавить к заказу» убран (решение автора 2026-12-06): лишний.

window.OrderView = (function () {
  const { esc, ico, art, ctl, toast, countTo } = window.UI;
  const C = window.CAFE, O = window.ORDER, D = window.Data, cart = window.Cart;
  // Кафе работает доставкой, она первая. «С собой» только если Ильяс разрешил.
  const MODES = [["delivery", "Доставка", ico.truck]].concat(O.pickup ? [["pickup", "С собой", ico.walk]] : []);
  const one = (list, name) => (list.length === 1 ? name(list[0]) : "");
  // sent: гость нажал «Отправить заказ», ждём ответа «Заказ отправлен?» (2026-11-14, против двойных заказов)
  const state = { mode: "delivery", place: one(O.places, (p) => p.name), pay: one(O.pay, (x) => x), time: "", addr: "", note: "", sent: false };
  let zhdet = false; // заказ отправлен, гость ждёт: в пустой корзине предлагаем игру (igra/)
  // Поля заказа живут в памяти телефона гостя (localStorage, 2026-12-06; раньше память вкладки):
  // второй заказ без ввода, село, адрес и оплата уже стоят. В сеть и в Метрику эта память не уходит.
  const FORM = "ramburger-order", OLD = 12 * 3600 * 1000;
  let typedAt = 0; // когда гость последний раз писал в поля: от этого времени считаем 12 часов
  const LAST = "ramburger-last"; // прошлый заказ для кнопки «Повторить» (js/menu.js)
  const store = (k) => { try { return JSON.parse(localStorage.getItem(k) || sessionStorage.getItem(k)); } catch (e) { return null; } };
  try {
    const s = store(FORM) || {};
    if (MODES.some(([m]) => m === s.mode)) state.mode = s.mode;
    if (O.places.some((p) => p.name === s.place)) state.place = s.place;
    if (O.pay.includes(s.pay)) state.pay = s.pay;
    // Время «с собой» и пожелание живут 12 часов: через неделю старое «без лука» не уйдёт в новый заказ молча
    const fresh = typeof s.at === "number" && Date.now() - s.at < OLD;
    if (fresh) typedAt = s.at;
    ["time", "addr", "note"].forEach((f) => { if (typeof s[f] === "string" && (f === "addr" || fresh)) state[f] = s[f].slice(0, 140); });
    state.sent = s.sent === true;
  } catch (e) { /* нет памяти вкладки: поля пустые, как раньше */ }
  const keep = () => { try { localStorage.setItem(FORM, JSON.stringify(Object.assign({ at: typedAt }, state))); } catch (e) { /* не страшно */ } };
  // Пожелание за кнопкой: меньше полей на экране. Кнопка открывает и сворачивает поле (2026-12-06).
  // Свёрнутое пожелание всё равно уходит в заказ, поэтому кнопка показывает его текст.
  let noteOpen = false;
  const CLOSED = `Сейчас заказы не принимаем. Откроемся в ${C.open}:00, корзина сохранится.`;
  const mounts = [];

  function field(f, label, ph, extra, note) {
    return `<label class="field" data-for="${f}"><span class="o-label">${label}${note ? ` <small>${note}</small>` : ""}</span><input data-f="${f}" placeholder="${ph}" ${extra || ""}></label>`;
  }
  // Выбор одного из списка: село, оплата
  function chips(kind, label, list) {
    return `<div class="o-pick" data-for="${kind}"><span class="o-label">${label}</span>
      <div class="o-chips" role="radiogroup" aria-label="${label}">${list.map(([v, sub]) =>
        `<button type="button" role="radio" aria-checked="false" data-${kind}="${esc(v)}"><b>${esc(v)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</button>`).join("")}</div></div>`;
  }
  const feeOf = window.Zakaz.feeOf;

  function skeleton(side) {
    return `
      ${side ? "" : '<a class="back" href="#menu">' + ico.back + "Меню</a>"}
      <h2 class="page-title">Ваш заказ</h2>
      <div class="blank" data-empty>
        <div class="blank-art">${window.ICONS.burger}</div>
        <h2>Пока пусто</h2>
        <p>Добавьте блюда кнопкой «+». Заказ уйдёт в WhatsApp кафе готовым сообщением.</p>
        ${side ? "" : '<a class="btn btn-main" href="#menu">Открыть меню</a>'}
        <a class="btn btn-soft" href="igra/" data-igra hidden>Сыграть, пока готовим</a>
      </div>
      <div data-full hidden>
        <ul class="o-list" data-list></ul>
        <div class="o-free" data-free hidden><p data-free-text></p><span class="o-free-bar"><i data-free-bar></i></span></div>
        <div class="o-section">
          ${MODES.length > 1 ? `<span class="o-label">Как получить</span>
          <div class="seg" role="radiogroup" aria-label="Как получить"><span class="seg-pill"></span>
            ${MODES.map(([m, t, i]) => `<button type="button" role="radio" data-mode="${m}" aria-checked="false">${i}${t}</button>`).join("")}
          </div>` : ""}
          ${O.places.length ? chips("place", "Куда привезти", O.places.map((p) => [p.name, feeOf(p.price)])) : ""}
          ${field("addr", "Адрес доставки", "Улица, дом, ориентир", 'autocomplete="street-address" maxlength="120"', "можно не писать, кафе спросит в WhatsApp")}
          ${field("time", "Когда заберёте", "Например, через 30 минут", 'maxlength="60"')}
          ${O.pay.length ? chips("pay", "Оплата", O.pay.map((x) => [x, ""])) : ""}
          <button type="button" class="o-note-open" data-note-open aria-expanded="false"><span data-note-btn></span></button>
          ${field("note", "Пожелания", "Например, без лука, соус острый", 'maxlength="140"')}
        </div>
        <div class="o-sums">
          <span>Блюда</span><b data-sum></b>
          <span data-bonus-name hidden></span><b class="o-promo-cut" data-bonus-cut hidden></b>
          <span data-promo-name hidden></span><b class="o-promo-cut" data-promo-cut hidden></b>
          <span data-fee-name>Доставка</span><b data-fee></b>
        </div>
        <div class="o-total"><span>Итого</span><b data-total></b></div>
        <p class="o-total-note" data-total-note hidden></p>
        <p class="o-closed" data-closed hidden>${CLOSED}</p>
        <a class="btn btn-wa btn-wide" data-send target="_blank" rel="noopener">${ico.wa}Отправить заказ в WhatsApp</a>
        <p class="o-hint" data-hint>Откроется WhatsApp кафе с готовым заказом. Нажмите «Отправить», текст не меняйте. Добавить что-то: отдельным сообщением.</p>
        <div class="o-sent" data-sent hidden>
          <b>Заказ отправлен?</b>
          <p>Если вы отправили сообщение в WhatsApp, корзину можно очистить.</p>
          <button class="btn btn-main btn-wide" type="button" data-sent-yes>Да, очистить корзину</button>
          <button class="btn btn-soft btn-wide" type="button" data-sent-no>Нет, вернуться к заказу</button>
        </div>
        <button class="o-clear" type="button" data-clear>Очистить заказ</button>
      </div>`;
  }

  // Подсветить, что гость пропустил
  function shake(x) {
    if (!x) return;
    x.classList.remove("invalid"); void x.offsetWidth; x.classList.add("invalid");
    if (x.scrollIntoView) x.scrollIntoView({ block: "center" });
  }

  // Почему заказ пока нельзя отправить. Пусто: можно.
  function problem(el) {
    if (!D.canOrder()) return CLOSED;
    if (state.mode === "delivery") {
      if (O.places.length && !placeOf()) { shake(el.querySelector('[data-for="place"]')); return "Выберите село"; }
      // Адрес необязателен (решение автора 2026-12-06): писать люди не любят, кафе спросит в WhatsApp
    }
    if (O.pay.length && !state.pay) { shake(el.querySelector('[data-for="pay"]')); return "Выберите оплату"; }
    return "";
  }

  function mount(el, side) {
    el.innerHTML = skeleton(side);
    mounts.push(el);
    el.addEventListener("click", (e) => {
      const m = e.target.closest("[data-mode]");
      if (m) { state.mode = m.dataset.mode; update(); return; }
      const pick = e.target.closest("[data-place], [data-pay]");
      if (pick) {
        if (pick.dataset.place !== undefined) state.place = pick.dataset.place; else state.pay = pick.dataset.pay;
        const box = pick.closest(".o-pick");
        if (box) box.classList.remove("invalid");
        update();
        return;
      }
      if (e.target.closest("[data-note-open]")) {
        noteOpen = !noteOpen; update();
        const x = el.querySelector('[data-f="note"]');
        if (noteOpen && x) x.focus();
        return;
      }
      if (e.target.closest("[data-clear]")) { cart.clear(); toast("Заказ очищен"); return; }
      if (e.target.closest("[data-sent-yes]")) {
        remember();
        state.note = ""; state.time = ""; noteOpen = false; zhdet = true;
        cart.clear(); toast("Корзина очищена. Спасибо за заказ!");
        return;
      }
      if (e.target.closest("[data-sent-no]")) { asked(false); return; }
      const send = e.target.closest("[data-send]");
      if (!send) return;
      const why = problem(el);
      if (why) { e.preventDefault(); toast(why); return; }
      window.Stats.order(cart.lines(), state.mode, total(), window.Zakaz.giftFor(cart.summary().total));
      // Вопрос «Заказ отправлен?» встаёт чуть позже: нажатие сначала открывает WhatsApp
      setTimeout(() => asked(true), 400);
    });
    el.addEventListener("input", (e) => {
      const f = e.target.dataset.f;
      if (!f) return;
      state[f] = e.target.value;
      typedAt = Date.now();
      e.target.classList.remove("invalid");
      mounts.forEach((m) => { const x = m.querySelector(`[data-f="${f}"]`); if (x !== e.target) x.value = state[f]; });
      link();
    });
    update();
  }

  // Цена доставки: число, или null (цена не задана или село не выбрано). С собой: 0.
  const placeOf = () => O.places.find((p) => p.name === state.place);
  function fee() {
    if (state.mode !== "delivery") return 0;
    return window.Zakaz.feeFor(placeOf(), cart.summary().total);
  }
  const total = () => cart.summary().total + (fee() || 0);
  // Текст полоски бесплатной доставки: сколько стоит сейчас и сколько осталось до бесплатной
  function freeText(place, need) {
    const from = cart.rub(O.free);
    if (!need) return `Доставка бесплатно: заказ от ${from}`;
    const more = `ещё <b>${cart.rub(need)}</b>`;
    if (place) return `Доставка ${esc(cart.rub(place.price))}. Добавьте ${more}, и она бесплатно`;
    const paid = O.places.filter((p) => p.price > 0).map((p) => p.name);
    const where = paid.length && paid.length < O.places.length && paid.length <= 3 ? ` в ${paid.slice(0, -1).join(", ")}${paid.length > 1 ? " и " : ""}${paid[paid.length - 1]}` : "";
    return `Доставка${esc(where)} бесплатно от ${from}. Осталось ${more}`;
  }
  // Полоска среднего чека: бесплатная доставка и подарок к заказу. Видна одна, ближняя цель (решение автора 2026-12-06).
  // Все цели набраны: полоска зелёная и говорит, что гость уже получил.
  function goal(food, place, freeOn, needF) {
    const got = window.Zakaz.giftFor(food), next = window.Zakaz.nextGift(food), aims = [];
    if (freeOn) aims.push({ need: needF, from: O.free, text: freeText(place, needF) });
    // Подарок уже есть, впереди ещё ступень: она заменит подарок, так и пишем
    if (next) aims.push({ need: next.from - food, from: next.from, text: `Добавьте ещё <b>${cart.rub(next.from - food)}</b>, и ${got ? `подарок будет: ${esc(next.label)}` : `${esc(next.label)} в подарок`}` });
    else if (got) aims.push({ need: 0, from: got.from, text: `${esc(got.label)} в подарок: заказ от ${cart.rub(got.from)}` });
    if (!aims.length) return null;
    const open = aims.filter((a) => a.need > 0).sort((a, b) => a.need - b.need)[0];
    if (open) return { text: open.text, part: food / open.from, done: false };
    return { text: aims.length > 1 ? `Доставка бесплатно и ${esc(got.label)} в подарок` : aims[0].text, part: 1, done: true };
  }
  // Цель полоски сейчас. Бесплатная доставка в ней только там, где порог что-то даёт: есть сёла с ценой, а выбранное село с ценой
  function aimNow() {
    if (!cart.lines().length) return null;
    const deliv = state.mode === "delivery", food = cart.summary().total, place = placeOf();
    const freeOn = deliv && O.free > 0 && O.places.some((p) => p.price > 0) && (!place || place.price > 0);
    return goal(food, place, freeOn, deliv ? window.Zakaz.needFree(place, food) : 0);
  }
  const feeText = () => (fee() === null && O.places.length && !placeOf() ? "выберите село" : feeOf(fee()));

  // Текст заказа и ссылку проверки в его конце собирает js/zakaz.js: тот же код считает заказ на странице проверки.
  // short: строки блюд без суммы строки, для длинного заказа (ссылка WhatsApp короче, итог тот же)
  const zakaz = () => ({ items: cart.lines().map((l) => [l.key, l.qty]), mode: state.mode, place: placeOf() ? state.place : "" });
  function message(short) {
    const z = zakaz(), x = { addr: state.addr.trim(), time: state.time.trim(), pay: state.pay, note: state.note.trim() };
    return `${window.Zakaz.text(z, x, short)}\n\nЧек заказа (кафе готовит по нему): ${window.Zakaz.url(z)}`;
  }

  // Ссылка длиннее LONG знаков: заказ уходит коротким видом. Длинную ссылку телефон может обрезать.
  const LONG = 3500;
  function link() {
    let text = encodeURIComponent(message());
    if (text.length > LONG) text = encodeURIComponent(message(true));
    const href = `https://wa.me/${C.phone}?text=${text}`;
    keep();
    mounts.forEach((m) => { m.querySelector("[data-send]").href = href; });
  }

  // Прошлый заказ на телефоне гостя: блюда и количество, для кнопки «Повторить» в меню
  function remember() {
    const items = cart.lines().map((l) => [l.key, l.qty]);
    if (!items.length) return;
    try { localStorage.setItem(LAST, JSON.stringify({ items, at: Date.now() })); } catch (e) { /* не страшно */ }
  }

  function update() {
    const lines = cart.lines(), open = D.canOrder(), deliv = state.mode === "delivery", f = fee();
    const food = cart.summary().total, aim = aimNow(), gift = lines.length ? window.Zakaz.giftFor(food) : null;
    if (!lines.length) state.sent = false;
    const idx = MODES.findIndex(([m]) => m === state.mode);
    mounts.forEach((el) => {
      const q = (s) => el.querySelector(s);
      q("[data-empty]").hidden = lines.length > 0;
      q("[data-igra]").hidden = !zhdet;
      q("[data-full]").hidden = !lines.length;
      q("[data-list]").innerHTML = lines.map(({ key, info, qty }) => `
        <li class="o-line"><span class="art">${art(info.art)}</span>
          <div><b>${esc(info.name)}</b><span>${cart.rub(info.price)} × ${qty} = ${cart.rub(info.price * qty)}</span></div>
          <span data-ctl="${key}">${ctl(key)}</span></li>`).join("")
        // Подарок к заказу: строка под блюдами, когда сумма набрана
        + (gift ? `<li class="o-line o-gift"><span class="art">${art(gift.item)}</span>
          <div><b>${esc(gift.label)}</b><span>Подарок к заказу от ${cart.rub(gift.from)}</span></div><b class="o-gift-tag">Подарок</b></li>` : "");
      // Полоска среднего чека: сколько осталось до ближней цели и сколько уже набрано
      q("[data-free]").hidden = !aim;
      if (aim) {
        q("[data-free]").classList.toggle("done", aim.done);
        q("[data-free-text]").innerHTML = aim.text;
        q("[data-free-bar]").style.transform = `scaleX(${Math.min(1, aim.part)})`;
      }
      const sm = cart.summary();
      countTo(q("[data-sum]"), sm.sum, cart.rub);
      q("[data-bonus-name]").hidden = q("[data-bonus-cut]").hidden = !(sm.discount > 0);
      if (sm.discount > 0) {
        q("[data-bonus-name]").textContent = `Скидка на заказ ${sm.bonus.percent}%`;
        q("[data-bonus-cut]").textContent = "−" + cart.rub(sm.discount);
      }
      q("[data-promo-name]").hidden = q("[data-promo-cut]").hidden = !(sm.promoCut > 0);
      q("[data-promo-name]").textContent = `Скидка по акции ${sm.promoPercent}%`;
      q("[data-promo-cut]").textContent = "−" + cart.rub(sm.promoCut);
      q("[data-fee-name]").hidden = q("[data-fee]").hidden = !deliv;
      q("[data-fee]").textContent = feeText();
      countTo(q("[data-total]"), total(), cart.rub);
      q("[data-total-note]").hidden = !(deliv && f === null);
      q("[data-total-note]").textContent = placeOf() || !O.places.length ? `Сумма без доставки. Доставка: ${O.noPrice}.` : "Сумма без доставки.";
      el.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === state.mode)));
      const pill = q(".seg-pill");
      if (pill) pill.style.transform = `translateX(${idx * 100}%)`;
      q('[data-for="time"]').hidden = deliv;
      q('[data-for="addr"]').hidden = !deliv;
      q('[data-for="note"]').hidden = !noteOpen;
      const nb = q("[data-note-open]"), nt = state.note.trim();
      nb.setAttribute("aria-expanded", String(noteOpen));
      nb.classList.toggle("has", !!nt);
      q("[data-note-btn]").textContent = noteOpen ? "Свернуть пожелание" : nt ? `Пожелание: ${nt.length > 40 ? nt.slice(0, 40) + "…" : nt}` : "+ Пожелание к заказу";
      const places = q('[data-for="place"]');
      if (places) places.hidden = !deliv;
      el.querySelectorAll("[data-place]").forEach((b) => {
        b.setAttribute("aria-checked", String(b.dataset.place === state.place));
        // Цена села с учётом бесплатной доставки: на кнопке то же, что в сумме ниже
        const p = O.places.find((x) => x.name === b.dataset.place), now = p && window.Zakaz.feeFor(p, food), sub = b.querySelector("small");
        if (p && sub) sub.innerHTML = p.price > 0 && now === 0 ? `<s>${cart.rub(p.price)}</s> бесплатно` : esc(feeOf(p.price));
      });
      el.querySelectorAll("[data-pay]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.pay === state.pay)));
      // Кафе закрыто и ночью заказы не принимают: кнопка серая, рядом объяснение
      q("[data-closed]").hidden = open;
      q("[data-hint]").hidden = !open || state.sent;
      // Ждём ответа «Заказ отправлен?»: кнопки отправки и очистки убраны, второй раз заказ не уйдёт случайно
      q("[data-sent]").hidden = !state.sent;
      q("[data-clear]").hidden = state.sent;
      const send = q("[data-send]");
      send.hidden = state.sent;
      send.classList.toggle("off", !open);
      send.setAttribute("aria-disabled", String(!open));
      el.querySelectorAll("[data-f]").forEach((x) => { if (document.activeElement !== x) x.value = state[x.dataset.f]; });
    });
    link();
  }

  function asked(v) { state.sent = v && cart.lines().length > 0; update(); }

  return { mount, update, message, total, asked, aimNow, LAST };
})();
