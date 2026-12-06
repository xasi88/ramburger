// Админка: настройки заказа у гостей (ночные заказы, «с собой», сёла доставки с ценой, оплата, бесплатная доставка от суммы, подарок к заказу), акция в меню и новые разделы меню.
// Вид настроек: js/live.js (order, sections). Запись в базу: admin.js (setOrder, addSection, removeSection).
// Экраны блюд и общий список: ui.js. Отсюда он берёт только кнопку настроек и форму нового раздела.

export function createSettings(h) {
  // h: { openSheet, closeSheet, toast, esc, num, act, get: () => меню с правками }
  const { esc } = h;
  const $ = (id) => document.getElementById(id);
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
  let ed = null;

  // Подарок к заказу (2026-12-06): блюдо по ключу корзины из всего меню, и скрытое тоже. bad: гость подарок не увидит.
  function giftDish(key) {
    const [id, o] = String(key || "").split("@");
    const it = h.get().menu.flatMap((g) => g.items).find((x) => x.id === id);
    if (!it) return null;
    const opts = it.options && it.options.length;
    if (opts ? !it.options[o] : o !== undefined) return null;
    const name = opts ? `${it.name}, ${it.options[o].name.toLowerCase()}` : it.name;
    return { name, bad: it.deleted ? "удалено" : it.off ? "нет в наличии" : !String(it.name || "").trim() ? "без названия" : "" };
  }
  function giftNote(o) {
    if (!(o.gift && o.gift.from > 0)) return [];
    const d = giftDish(o.gift.key);
    if (!d) return ["подарок: блюдо не найдено, гости его не видят"];
    return [`подарок от ${o.gift.from} ₽: ${d.name}${d.bad ? ` (${d.bad}, гости его не видят)` : ""}`];
  }

  const summary = (o) => [
    `ночью ${o.night ? "принимаем" : "не принимаем"}`,
    `с собой ${o.pickup ? "можно" : "нельзя"}`,
    `сёл: ${o.places.length}`,
    `оплата: ${o.pay.length ? o.pay.length + " вида" : "не спрашиваем"}`,
  ].concat(o.free ? [`доставка бесплатно от ${o.free} ₽`] : [], giftNote(o)).join(" · ");

  // Кнопка на главном экране
  function card(o) {
    return `<button type="button" class="ad-set-open" data-setopen>
      <span><b>Заказ у гостей</b><small>${esc(summary(o))}</small></span><i>Изменить</i></button>`;
  }

  // Акция в меню (2026-11-12): кнопка на главном экране и окно
  const dateRu = (d) => new Date(d + "T12:00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  let pe = null;
  function promoCard(p) {
    const on = p && p.active && p.text;
    const note = on ? `Включена: «${p.text}»${p.percent ? `, скидка ${p.percent}%` : ""}${p.until ? `, до ${dateRu(p.until)}` : ""}` : "Выключена. Гости баннер не видят.";
    return `<button type="button" class="ad-set-open ad-promo-open" data-promoopen>
      <span><b>Акция в меню</b><small>${esc(note)}</small></span><i>Изменить</i></button>`;
  }

  function drawPromo() {
    const on = !!pe.active;
    h.openSheet(`<div class="ad-set ad-promo">
      <h2 id="adSheetTitle">Акция в меню</h2>
      <button type="button" class="ad-sw ad-sw-row${on ? " on" : ""}" role="switch" aria-checked="${on}" data-promosw><i></i><span><b>Показывать акцию</b><small>Гости видят её вверху меню. В заказе WhatsApp будет строка «Акция: ...».</small></span></button>
      <label class="ad-f"><span>Текст акции</span>
        <textarea id="adPromoText" maxlength="120" rows="3" placeholder="Например: первый заказ через меню, доставка бесплатно">${esc(pe.text)}</textarea>
        <small class="ad-set-hint">Коротко, до 120 знаков. Пишите только то, что кафе точно даст.</small>
      </label>
      <label class="ad-f"><span>Скидка по акции, %</span>
        <div class="ad-price"><input id="adPromoPercent" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${pe.percent || ""}" placeholder="0" aria-label="Скидка по акции, процентов"><span>%</span></div>
        <small class="ad-set-hint">Скидка на все блюда в заказе, доставка без скидки. Сумма в корзине и в WhatsApp считается сама. Пусто или 0: акция без скидки. Не больше 90 %.</small>
      </label>
      <label class="ad-f"><span>Последний день акции</span>
        <input id="adPromoUntil" type="date" value="${esc(pe.until)}" aria-label="Последний день акции">
        <small class="ad-set-hint">Пусто: акция идёт, пока вы её не выключите. После этого дня баннер пропадёт сам.</small>
      </label>
      <div class="ad-ed-actions">
        <button type="button" class="btn btn-main btn-wide" data-promosave>Сохранить</button>
        <button type="button" class="btn btn-soft btn-wide" data-close>Отмена</button>
      </div>
    </div>`);
  }

  async function savePromo(btn) {
    const text = clean($("adPromoText").value).slice(0, 120), until = $("adPromoUntil").value || "";
    const raw = $("adPromoPercent").value.trim(), percent = raw === "" ? 0 : Number(raw);
    if (pe.active && !text) return h.toast("Впишите текст акции");
    if (!Number.isInteger(percent) || percent < 0 || percent > 90) return h.toast("Скидка: целое число от 0 до 90");
    btn.disabled = true;
    const ok = await h.act.setPromo({ active: !!pe.active, text, until, percent });
    btn.disabled = false;
    if (ok) { pe = null; h.closeSheet(); }
  }

  // Форма нового раздела под списком блюд
  function sectionForm() {
    return `<form class="ad-secadd" id="adSecForm">
      <h2>Новый раздел</h2>
      <p>Например, «Напитки». Раздел встанет в конец меню. Гости увидят его, когда в нём будет блюдо: «+ Блюдо», поле «Раздел».</p>
      <div class="ad-secadd-row">
        <input id="adSecName" maxlength="30" placeholder="Название раздела" autocomplete="off" required aria-label="Название нового раздела">
        <button class="btn btn-main" type="submit">Добавить</button>
      </div>
    </form>`;
  }

  function sw(key, label, note) {
    const on = !!ed[key];
    return `<button type="button" class="ad-sw ad-sw-row${on ? " on" : ""}" role="switch" aria-checked="${on}" data-setsw="${key}"><i></i><span><b>${label}</b><small>${note}</small></span></button>`;
  }

  function draw() {
    const C = h.get().cafe;
    h.openSheet(`<div class="ad-set">
      <h2 id="adSheetTitle">Заказ у гостей</h2>
      <div class="ad-sws">
        ${sw("night", "Принимаем заказы ночью", `С ${C.close}:00 до ${C.open}:00. Выключено: ночью гость видит «Сейчас заказы не принимаем» и не может отправить заказ.`)}
        ${sw("pickup", "Можно забрать самому", "Выключено: в заказе только доставка.")}
      </div>
      <div class="ad-f"><span>Сёла доставки и цена</span>
        ${ed.places.map((p, i) => `<div class="ad-opt">
          <input data-plname="${i}" value="${esc(p.name)}" placeholder="Село" maxlength="30" aria-label="Название села">
          <input data-plprice="${i}" inputmode="numeric" pattern="[0-9]*" value="${p.price === null ? "" : p.price}" placeholder="?" aria-label="Цена доставки, рублей"><span>₽</span>
          <button type="button" class="ad-mini" data-pldel="${i}" aria-label="Убрать село">×</button>
        </div>`).join("")}
        <small class="ad-set-hint">Цена пустая: гость увидит «${esc(h.get().order.noPrice)}». Цена 0: доставка бесплатная.</small>
        <button type="button" class="ad-link" data-pladd>Ещё село</button>
      </div>
      <div class="ad-sws">
        <button type="button" class="ad-sw ad-sw-row${ed.freeOn ? " on" : ""}" role="switch" aria-checked="${!!ed.freeOn}" data-freesw><i></i><span><b>Бесплатная доставка от суммы</b><small>Выключено: доставка всегда по цене села. Включено: заказ от нужной суммы везут бесплатно в сёла с ценой.</small></span></button>
      </div>
      <label class="ad-f" ${ed.freeOn ? "" : "hidden"}><span>Сумма блюд для бесплатной доставки</span>
        <div class="ad-price"><input id="adFree" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${ed.free || ""}" placeholder="Например, 2000" aria-label="Сумма блюд для бесплатной доставки, рублей"><span>₽</span></div>
        <small class="ad-set-hint">Гость видит в корзине «Добавьте ещё 400 ₽, и она бесплатно».</small>
      </label>
      <div class="ad-sws">
        <button type="button" class="ad-sw ad-sw-row${ed.giftOn ? " on" : ""}" role="switch" aria-checked="${!!ed.giftOn}" data-giftsw><i></i><span><b>Подарок к заказу</b><small>Включено: заказ от нужной суммы получает блюдо в подарок. И при доставке, и «с собой».</small></span></button>
      </div>
      <div ${ed.giftOn ? "" : "hidden"}>
        <label class="ad-f"><span>Какое блюдо в подарок</span>
          <select id="adGiftKey" aria-label="Блюдо в подарок">${giftOptions(ed.giftKey)}</select>
          <small class="ad-set-hint">Можно выбрать и скрытое блюдо: соус или напиток, которого нет в меню. Блюдо «нет в наличии»: гости подарок не видят.</small>
        </label>
        <label class="ad-f"><span>Сумма блюд для подарка</span>
          <div class="ad-price"><input id="adGiftFrom" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${ed.giftFrom || ""}" placeholder="Например, 1500" aria-label="Сумма блюд для подарка, рублей"><span>₽</span></div>
          <small class="ad-set-hint">Гость видит в корзине «Добавьте ещё 300 ₽, и … в подарок». В заказе WhatsApp будет строка «Подарок».</small>
        </label>
      </div>
      <div class="ad-f"><span>Оплата</span>
        ${ed.pay.map((x, i) => `<div class="ad-opt">
          <input data-payname="${i}" value="${esc(x)}" placeholder="Например, наличными при получении" maxlength="40" aria-label="Способ оплаты">
          <button type="button" class="ad-mini" data-paydel="${i}" aria-label="Убрать способ оплаты">×</button>
        </div>`).join("")}
        <small class="ad-set-hint">Гость выбирает один способ, он попадёт в заказ. Список пустой: оплату гость не выбирает.</small>
        <button type="button" class="ad-link" data-payadd>Ещё способ</button>
      </div>
      <div class="ad-ed-actions">
        <button type="button" class="btn btn-main btn-wide" data-setsave>Сохранить</button>
        <button type="button" class="btn btn-soft btn-wide" data-close>Отмена</button>
      </div>
    </div>`);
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

  // Поля окна в черновик
  function read() {
    if (!document.querySelector(".ad-set")) return ed;
    ed.places = ed.places.map((p, i) => {
      const v = document.querySelector(`[data-plprice="${i}"]`).value.trim();
      return { name: clean(document.querySelector(`[data-plname="${i}"]`).value), price: v === "" ? null : h.num(v) };
    });
    ed.pay = ed.pay.map((x, i) => clean(document.querySelector(`[data-payname="${i}"]`).value));
    const free = $("adFree").value.trim();
    ed.free = free === "" ? 0 : h.num(free);
    ed.giftKey = $("adGiftKey").value;
    const gf = $("adGiftFrom").value.trim();
    ed.giftFrom = gf === "" ? 0 : h.num(gf);
    return ed;
  }

  const twice = (list) => new Set(list.map((x) => x.toLowerCase())).size < list.length;
  async function save(btn) {
    const e = read();
    const places = e.places.filter((p) => p.name), pay = e.pay.filter(Boolean);
    if (twice(places.map((p) => p.name))) return h.toast("Два села с одним названием");
    if (twice(pay)) return h.toast("Два одинаковых способа оплаты");
    // Выключено: порог 0. Включено: сумма обязательна, иначе гость увидит «бесплатно» на любой заказ
    const free = e.freeOn ? e.free : 0;
    if (e.freeOn && !(free > 0 && free <= 99999)) { $("adFree").focus(); return h.toast("Впишите сумму для бесплатной доставки"); }
    // Подарок: блюдо и сумма обязательны. Выключено: пусто, подарка нет
    if (e.giftOn && !e.giftKey) { $("adGiftKey").focus(); return h.toast("Выберите блюдо в подарок"); }
    if (e.giftOn && !(e.giftFrom > 0 && e.giftFrom <= 99999)) { $("adGiftFrom").focus(); return h.toast("Впишите сумму для подарка"); }
    const gift = e.giftOn ? { key: e.giftKey, from: e.giftFrom } : { key: "", from: 0 };
    btn.disabled = true;
    const ok = await h.act.setOrder({ night: !!e.night, pickup: !!e.pickup, places, pay, free, gift });
    btn.disabled = false;
    if (ok) { ed = null; h.closeSheet(); }
  }

  function focusLast(sel) {
    const all = document.querySelectorAll(sel);
    if (all.length) all[all.length - 1].focus();
  }

  document.addEventListener("click", async (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    const d = t.dataset;
    if (d.promoopen !== undefined) { pe = Object.assign({ active: false, text: "", until: "", percent: 0 }, h.get().promo || {}); return drawPromo(); }
    if (pe && t.closest(".ad-promo")) {
      if (d.promosw !== undefined) { pe.active = !pe.active; t.classList.toggle("on", pe.active); t.setAttribute("aria-checked", pe.active); return; }
      if (d.promosave !== undefined) return savePromo(t);
    }
    if (d.setopen !== undefined) { ed = JSON.parse(JSON.stringify(h.get().order)); ed.freeOn = ed.free > 0;
      ed.giftOn = !!(ed.gift && ed.gift.from > 0); ed.giftKey = ed.giftOn ? ed.gift.key : ""; ed.giftFrom = ed.giftOn ? ed.gift.from : 0;
      return draw(); }
    // Удалить можно только раздел из админки и только пустой: блюда сначала переносят
    if (d.delsec) {
      const g = h.get().menu.find((x) => x.id === d.delsec);
      if (g && g.items.some((it) => !it.deleted)) return h.toast("Сначала перенесите блюда в другой раздел");
      if (d.sure !== "1") { d.sure = "1"; t.textContent = "Точно удалить?"; return; }
      return h.act.removeSection(d.delsec);
    }
    if (!ed || !t.closest(".ad-set")) return;
    if (d.setsw) {
      ed[d.setsw] = !ed[d.setsw];
      t.classList.toggle("on", ed[d.setsw]); t.setAttribute("aria-checked", ed[d.setsw]);
      return;
    }
    // Переключатель бесплатной доставки: поле суммы видно, только когда включено
    if (d.freesw !== undefined) { read(); ed.freeOn = !ed.freeOn; draw(); if (ed.freeOn) $("adFree").focus(); return; }
    // Переключатель подарка: выбор блюда и сумма видны, только когда включено
    if (d.giftsw !== undefined) { read(); ed.giftOn = !ed.giftOn; draw(); if (ed.giftOn) $(ed.giftKey ? "adGiftFrom" : "adGiftKey").focus(); return; }
    if (d.pladd !== undefined) { read(); ed.places.push({ name: "", price: null }); draw(); return focusLast("[data-plname]"); }
    if (d.pldel) { read(); ed.places.splice(Number(d.pldel), 1); return draw(); }
    if (d.payadd !== undefined) { read(); ed.pay.push(""); draw(); return focusLast("[data-payname]"); }
    if (d.paydel) { read(); ed.pay.splice(Number(d.paydel), 1); return draw(); }
    if (d.setsave !== undefined) return save(t);
  });

  document.addEventListener("submit", async (ev) => {
    if (ev.target.id !== "adSecForm") return;
    ev.preventDefault();
    const name = clean($("adSecName").value);
    if (!name) return;
    if (h.get().menu.some((g) => g.title.toLowerCase() === name.toLowerCase())) return h.toast("Такой раздел уже есть");
    if (await h.act.addSection(name)) $("adSecName").value = "";
  });

  return { card, promoCard, sectionForm };
}
