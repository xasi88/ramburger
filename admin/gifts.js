// Админка: подарки к заказу по ступеням (2026-12-13). Часть окна «Заказ у гостей» (settings.js).
// Ступень: сумма блюд, блюдо по ключу корзины и количество. Гость получает одну, старшую набранную ступень.
// Вид в базе: order.gifts (js/live.js). Расчёт у гостя: js/data.js (gifts), js/zakaz.js (giftFor, nextGift).

export const MAX = 5;       // столько ступеней, больше гость не запомнит
export const MAX_QTY = 20;

export function createGifts(h) {
  // h: { esc, num, get: () => меню с правками }
  const { esc } = h;
  const $ = (id) => document.getElementById(id);
  const empty = () => ({ key: "", from: 0, qty: 1 });

  // Блюдо по ключу из всего меню, и скрытое тоже. bad: гость подарок не увидит.
  function giftDish(key) {
    const [id, o] = String(key || "").split("@");
    const it = h.get().menu.flatMap((g) => g.items).find((x) => x.id === id);
    if (!it) return null;
    const opts = it.options && it.options.length;
    if (opts ? !it.options[o] : o !== undefined) return null;
    const name = opts ? `${it.name}, ${it.options[o].name.toLowerCase()}` : it.name;
    return { name, bad: it.deleted ? "удалено" : it.off ? "нет в наличии" : !String(it.name || "").trim() ? "без названия" : "" };
  }

  // Строка на кнопке «Заказ у гостей»: по каждой ступени
  function notes(o) {
    return (o.gifts || []).map((g) => {
      const d = giftDish(g.key);
      if (!d) return `подарок от ${g.from} ₽: блюдо не найдено, гости его не видят`;
      return `подарок от ${g.from} ₽: ${g.qty > 1 ? `${g.qty} × ` : ""}${d.name}${d.bad ? ` (${d.bad}, гости его не видят)` : ""}`;
    });
  }

  // Список блюд для подарка: по разделам, у блюда с размерами каждый размер. Удалённых нет.
  function giftOptions(cur) {
    const mark = (it) => (it.off ? " (нет в наличии)" : it.hidden ? " (скрыто в меню)" : "");
    const opt = (key, name) => `<option value="${esc(key)}"${key === cur ? " selected" : ""}>${esc(name)}</option>`;
    const groups = h.get().menu.map((g) => {
      const its = g.items.filter((it) => !it.deleted && String(it.name || "").trim());
      if (!its.length) return "";
      return `<optgroup label="${esc(g.title)}">${its.map((it) => (it.options && it.options.length
        ? it.options.map((o, i) => opt(`${it.id}@${i}`, `${it.name}, ${String(o.name).toLowerCase()}${mark(it)}`)).join("")
        : opt(it.id, it.name + mark(it)))).join("")}</optgroup>`;
    }).join("");
    return `<option value=""${cur ? "" : " selected"}>Выберите блюдо</option>${groups}`;
  }

  function step(g, i, many) {
    return `<fieldset class="kf-step">
      <legend>Ступень ${i + 1}</legend>
      ${many ? `<button type="button" class="kf-mini kf-step-del" data-giftdel="${i}" aria-label="Убрать ступень ${i + 1}">×</button>` : ""}
      <label class="kf-f"><span>Сумма блюд от</span>
        <div class="kf-price"><input id="kfGiftFrom${i}" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${g.from || ""}" placeholder="${i ? "Например, 3000" : "Например, 2000"}" aria-label="Сумма блюд для подарка, рублей"><span>₽</span></div>
      </label>
      <label class="kf-f"><span>Что дарим</span>
        <select id="kfGiftKey${i}" aria-label="Блюдо в подарок">${giftOptions(g.key)}</select>
      </label>
      <div class="kf-f"><span>Сколько штук</span>
        <div class="kf-qty">
          <button type="button" class="kf-mini" data-giftqty="-1" data-i="${i}"${g.qty <= 1 ? " disabled" : ""} aria-label="Меньше">−</button>
          <b aria-live="polite">${g.qty}</b>
          <button type="button" class="kf-mini" data-giftqty="1" data-i="${i}"${g.qty >= MAX_QTY ? " disabled" : ""} aria-label="Больше">+</button>
        </div>
      </div>
    </fieldset>`;
  }

  // Часть окна: переключатель и ступени
  function block(ed) {
    const list = ed.gifts;
    return `<div class="kf-sws">
        <button type="button" class="kf-sw kf-sw-row${ed.giftOn ? " on" : ""}" role="switch" aria-checked="${!!ed.giftOn}" data-giftsw><i></i><span><b>Подарок к заказу</b><small>Включено: заказ от нужной суммы получает блюдо в подарок. И при доставке, и «с собой».</small></span></button>
      </div>
      <div class="kf-steps" ${ed.giftOn ? "" : "hidden"}>
        ${list.map((g, i) => step(g, i, list.length > 1)).join("")}
        ${list.length < MAX ? `<button type="button" class="kf-link" data-giftadd>Ещё ступень</button>` : ""}
        <small class="kf-set-hint">Гость получает один подарок: за самую большую сумму, которую набрал. Например, от 2000 ₽ одна кола, от 3000 ₽ две колы: с заказом на 3000 ₽ уйдут две. В корзине гость видит, сколько осталось до следующей ступени.</small>
        <small class="kf-set-hint">Можно выбрать и скрытое блюдо: соус или напиток, которого нет в меню. Блюдо «нет в наличии»: гости этот подарок не видят.</small>
      </div>`;
  }

  // Черновик окна из настроек и поля окна обратно в черновик
  function open(ed) {
    ed.gifts = (ed.gifts || []).map((g) => Object.assign(empty(), g));
    ed.giftOn = ed.gifts.length > 0;
    if (!ed.giftOn) ed.gifts = [empty()];
  }
  function read(ed) {
    ed.gifts.forEach((g, i) => {
      if (!$("kfGiftKey" + i)) return;
      g.key = $("kfGiftKey" + i).value;
      g.from = h.num($("kfGiftFrom" + i).value);
    });
  }

  // Проверка перед записью: { list } или { error, focus }. Выключено: пустой список, подарков нет.
  function check(ed) {
    if (!ed.giftOn) return { list: [] };
    for (let i = 0; i < ed.gifts.length; i++) {
      const g = ed.gifts[i], n = ed.gifts.length > 1 ? `, ступень ${i + 1}` : "";
      if (!(g.from > 0 && g.from <= 99999)) return { error: `Впишите сумму для подарка${n}`, focus: "kfGiftFrom" + i };
      if (!g.key) return { error: `Выберите блюдо в подарок${n}`, focus: "kfGiftKey" + i };
      if (ed.gifts.findIndex((x) => x.from === g.from) < i) return { error: `Две ступени с одной суммой: ${g.from} ₽`, focus: "kfGiftFrom" + i };
    }
    return { list: ed.gifts.map((g) => ({ key: g.key, from: g.from, qty: g.qty })).sort((a, b) => a.from - b.from) };
  }

  // Нажатия в ступенях. Возвращает поле для курсора ("" без поля), undefined: кнопка не наша.
  function click(ed, d) {
    if (d.giftsw !== undefined) { ed.giftOn = !ed.giftOn; return ed.giftOn && !ed.gifts[0].from ? "kfGiftFrom0" : ""; }
    if (d.giftadd !== undefined) { const last = ed.gifts[ed.gifts.length - 1]; ed.gifts.push(Object.assign(empty(), { key: last.key })); return "kfGiftFrom" + (ed.gifts.length - 1); }
    if (d.giftdel !== undefined) { ed.gifts.splice(Number(d.giftdel), 1); return ""; }
    if (d.giftqty) { const g = ed.gifts[Number(d.i)]; g.qty = Math.min(MAX_QTY, Math.max(1, g.qty + Number(d.giftqty))); return ""; }
    return undefined;
  }

  return { notes, block, open, read, check, click };
}
