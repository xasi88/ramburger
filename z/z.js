// Страница проверки заказа (2026-11-14). Ссылка на неё стоит в конце заказа в WhatsApp (js/zakaz.js).
// В хвосте адреса лежит заказ: блюда, количество, получение, село и итог сайта. Цен там нет.
// Страница берёт меню кафе (файл + правки из базы) и считает заказ заново тем же кодом, что и меню гостя.
// Страница не видит текст сообщения в WhatsApp, а гость мог поменять в нём цены. Поэтому она спрашивает:
// «В сообщении гостя итог 1 107 ₽?» «Да, такой же»: зелёный круг с галочкой. «Нет, другой»: красный круг с крестиком.
// Итог по меню не равен итогу в ссылке, блюда нет в меню или ссылка испорчена: крестик сразу, без вопроса.
// После ответа: заказ по ценам меню и кнопка «Скопировать заказ». Работница отправляет его гостю.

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
  // Открыли другую ссылку проверки в той же вкладке: считаем заново
  addEventListener("hashchange", () => location.reload());
  const MARK = {
    ok: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    bad: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    info: '<svg viewBox="0 0 24 24"><path d="M12 11v6M12 7v.5"/></svg>',
    ask: '<svg viewBox="0 0 24 24"><path d="M9 9a3 3 0 1 1 4.5 2.6c-.9.5-1.5 1.2-1.5 2.4M12 17.5v.5"/></svg>',
  };
  function show(kind, title, note) {
    $("zMark").className = "z-mark" + (kind === "ok" || kind === "bad" ? " " + kind : "");
    $("zMark").innerHTML = MARK[kind];
    $("zTitle").textContent = title;
    $("zNote").textContent = note;
  }

  try {
    // Свежие правки кафе из базы. База не ответила: запасная копия сайта (data/zapas.js).
    let live = null, old = false;
    try { live = (await L.fetchLive(6000)).live; } catch (e) { live = window.LIVE_ZAPAS ? window.LIVE_ZAPAS.live : null; old = true; }
    window.MENU_DATA = L.merge(window.MENU_DATA, live);
    for (const f of ["data.js", "cart.js", "zakaz.js"]) await load("../js/" + f);
    const Z = window.Zakaz, rub = window.Cart.rub;

    const tail = location.hash.slice(1);
    if (!tail) return show("info", "Проверка заказа", "Откройте ссылку из сообщения с заказом: она стоит в его конце.");
    const got = Z.unpack(tail);
    if (!got) return show("bad", "Ссылка проверки повреждена", "Проверить заказ по ней нельзя. Сверьте блюда и цены с меню.");

    const s = Z.sums(got.z);
    const same = !s.missing && s.lines.length > 0 && s.total === got.total;
    const itog = s.deliv && s.fee === null ? "итог без доставки" : "итог";
    const text = Z.text(got.z, null, false, "Заказ по ценам меню «Рамбургер»:");
    $("zTotal").innerHTML = `<small>${s.deliv && s.fee === null ? "Итого без доставки" : "Итого по меню"}</small>${rub(s.total)}`;
    $("zText").textContent = text.replace(/\*/g, "");
    $("zHint").textContent = (old ? "Нет связи с базой меню: цены взяты из последней копии. " : "")
      + "Адрес и пожелания остаются в сообщении гостя.";

    // Вердикт: круг, заказ по ценам меню и кнопка «Скопировать заказ»
    function verdict(kind, title, note) {
      show(kind, title, note);
      $("zAsk").hidden = true;
      $("zTotal").hidden = $("zOrder").hidden = false;
      $("zBack").hidden = !same;
    }
    // Вопрос (2026-11-14, просьба автора): страница не видит текст в WhatsApp, а гость мог поменять в нём цены.
    // Человек сравнивает одно число, итог в сообщении, и отвечает одним нажатием. Без ответа галочки нет.
    function ask() {
      show("ask", `В сообщении гостя ${itog} ${rub(s.total)}?`, "Найдите строку «Итого» в сообщении и сравните сумму.");
      $("zAsk").hidden = false;
      $("zTotal").hidden = $("zOrder").hidden = $("zBack").hidden = true;
    }
    $("zYes").addEventListener("click", () => verdict("ok", "Заказ верный", "Сумма в сообщении равна сумме по меню кафе."));
    $("zNo").addEventListener("click", () => verdict("bad", "Сумма в сообщении неверная", `По меню кафе ${itog} ${rub(s.total)}. Ниже заказ по ценам меню: скопируйте его и отправьте гостю.`));
    $("zBack").addEventListener("click", ask);

    if (same) ask();
    else verdict("bad", "Заказ не сходится с меню", s.missing
      ? `Блюд, которых сейчас нет в меню: ${s.missing}. Ниже заказ по меню: скопируйте его и отправьте гостю.`
      : "Цены в меню сейчас другие. Ниже заказ по ценам меню: скопируйте его и отправьте гостю.");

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
      $("zCopy").textContent = done ? "Скопировано" : "Не получилось: выделите текст выше";
      setTimeout(() => { $("zCopy").textContent = "Скопировать заказ"; }, 2500);
    });
  } catch (e) {
    console.warn(e);
    show("bad", "Проверка не открылась", "Обновите страницу. Не помогло: сверьте блюда и цены с меню.");
  }
})();
