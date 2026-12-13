// Чек заказа (2026-11-14). Ссылка на эту страницу стоит в конце заказа в WhatsApp (js/zakaz.js).
// В хвосте адреса лежит заказ: блюда, количество, получение, село и итог сайта. Цен там нет.
// Страница берёт меню кафе (файл + правки из базы) и считает заказ заново тем же кодом, что и корзина гостя.
// Решение автора 2026-11-14 (1.11.0): страница ничего не спрашивает и не ставит галочку. Она показывает чек:
// каждое блюдо (цена × количество = сумма), скидки, доставку и итог. Кафе готовит и принимает оплату по чеку.
// Текст в WhatsApp гость мог изменить: истина здесь. Поменял ссылку: получит и оплатит то, что в ссылке, по ценам меню.
// Итог сайта в ссылке не равен итогу по меню или блюда уже нет в меню: предупреждение над чеком.

(async function () {
  const L = window.Live, $ = (id) => document.getElementById(id);
  // Номер версии из адреса z.js (его ставит выложить-сайт.py): файлы расчёта из той же выкладки
  const me = document.currentScript && document.currentScript.src;
  const ver = me && me.includes("?v=") ? "?v=" + me.split("?v=")[1] : "";
  const load = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src + ver;
    s.onload = ok;
    s.onerror = () => fail(new Error("нет файла " + src));
    document.body.appendChild(s);
  });
  // Открыли другую ссылку в той же вкладке: считаем заново
  addEventListener("hashchange", () => location.reload());
  const MARK = {
    bad: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    info: '<svg viewBox="0 0 24 24"><path d="M12 11v6M12 7v.5"/></svg>',
  };
  // Чека нет: круг, заголовок и пояснение
  function stop(kind, title, note) {
    $("zMark").hidden = false;
    $("zMark").className = "z-mark" + (kind === "bad" ? " bad" : "");
    $("zMark").innerHTML = MARK[kind];
    $("zTitle").textContent = title;
    $("zNote").textContent = note;
  }
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  try {
    // Свежие правки кафе из базы. База не ответила: запасная копия сайта (data/zapas.js).
    let live = null, old = false;
    try { live = (await L.fetchLive(6000)).live; } catch (e) { live = window.LIVE_ZAPAS ? window.LIVE_ZAPAS.live : null; old = true; }
    window.MENU_DATA = L.merge(window.MENU_DATA, live);
    for (const f of ["data.js", "cart.js", "zakaz.js"]) await load("../js/" + f);
    const Z = window.Zakaz, rub = window.Cart.rub;

    const tail = location.hash.slice(1);
    if (!tail) return stop("info", "Чек заказа", "Откройте ссылку из сообщения с заказом: она стоит в его конце.");
    const got = Z.unpack(tail);
    if (!got) return stop("bad", "Ссылка на чек повреждена", "Чек по ней не открыть. Попросите гостя отправить заказ из меню ещё раз.");

    const c = Z.chek(got.z);
    if (!c.rows.length) return stop("bad", "Блюд из этого заказа нет в меню", "Попросите гостя собрать заказ в меню ещё раз.");

    $("zTitle").textContent = "Чек заказа";
    $("zNote").textContent = "Готовьте и принимайте оплату по этому чеку. Текст сообщения гость мог изменить.";

    // Предупреждения: блюда нет в меню, цена изменилась после заказа, нет связи с базой
    const warn = [];
    if (c.missing) warn.push(`Блюд, которых сейчас нет в меню: ${c.missing}. В чек они не вошли.`);
    if (c.total !== got.total) warn.push(`Цены в меню изменились после заказа. Гость видел ${rub(got.total)}, сейчас по меню ${rub(c.total)}.`);
    if (c.giftNow) warn.push(`${c.giftNow === "нет" ? "Подарок из чека сейчас в кафе не действует." : `Подарок в кафе сейчас другой: ${c.giftNow}.`} При заказе гость видел подарок из чека.`);
    if (old) warn.push("Нет связи с базой меню: цены взяты из последней копии.");
    if (warn.length) {
      $("zWarn").textContent = warn.join(" ");
      $("zWarn").hidden = false;
    }

    // Строки блюд: название, «цена × количество» и сумма строки
    for (const r of c.rows) {
      const li = el("li", "z-row");
      li.append(el("span", "z-name", r.name), el("span", "z-calc", `${rub(r.price)} × ${r.qty}`), el("b", "z-sum", rub(r.sum)));
      $("zRows").append(li);
    }
    // Подарок сразу под блюдами: кафе кладёт его в пакет, денег за него не берёт
    if (c.gift) {
      const li = el("li", "z-row z-gift");
      li.append(el("span", "z-name", c.gift.name), el("span", "z-calc", `Подарок × ${c.gift.qty}, заказ от ${rub(c.gift.from)}`), el("b", "z-sum", "бесплатно"));
      $("zRows").append(li);
    }
    // Суммы: блюда, скидки, доставка
    for (const [k, v] of c.sums) {
      const li = el("li", "z-row2");
      li.append(el("span", "", k), el("b", "", v));
      $("zSums").append(li);
    }
    $("zTotal").innerHTML = `<small>${c.totalName}</small>${rub(c.total)}`;
    $("zWay").textContent = c.way;
    $("zChek").hidden = false;

    // Кнопка копирует заказ по ценам меню: кафе отправляет его гостю, когда текст гостя другой
    const text = Z.text(got.z, null, false, "Заказ по ценам меню «Рамбургер»:");
    $("zCopy").addEventListener("click", async () => {
      let done = false;
      try { await navigator.clipboard.writeText(text); done = true; } catch (e) {
        // Старый браузер или запрет: копируем через скрытое поле
        const t = document.createElement("textarea");
        t.value = text;
        t.style.cssText = "position:fixed;left:0;top:0;opacity:0";
        document.body.appendChild(t);
        t.select();
        try { done = document.execCommand("copy"); } catch (e2) { done = false; }
        t.remove();
      }
      $("zCopy").textContent = done ? "Скопировано" : "Не получилось скопировать";
      setTimeout(() => { $("zCopy").textContent = "Скопировать заказ"; }, 2500);
    });
  } catch (e) {
    console.warn(e);
    stop("bad", "Чек не открылся", "Обновите страницу. Не помогло: сверьте блюда и цены с меню.");
  }
})();
