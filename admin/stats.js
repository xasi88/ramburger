// Админка: экран «Статистика» (2026-12-03). Цифры кладёт бот раз в час (bot/src/statistika.js) в stats/rb,
// здесь только вид. Читают только админы (firestore.rules). Вид сводки: функция svodka в боте.
// Метрика считает браузеры, а не людей: так и пишем в подсказках.

const PERIODY = [["den", "Сегодня"], ["nedelya", "7 дней"], ["mesyac", "Месяц"]];

export function createStats(h) {
  // h: { openSheet, esc, load: () => Promise<{ json, at } | null> }
  const { esc } = h;
  const chislo = (n) => Math.round(Number(n) || 0).toLocaleString("ru-RU");
  const rub = (n) => chislo(n) + " ₽";
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "0%");
  let dannye = null, vremya = null, period = "nedelya";

  function card() {
    return `<button type="button" class="ad-set-open ad-st-open" data-statopen>
      <span><b>Статистика</b><small>Заказы, любимые блюда, что ищут гости</small></span><i>Открыть</i></button>`;
  }

  const kogda = (d) => {
    if (!d) return "";
    const min = Math.round((Date.now() - d.getTime()) / 60000);
    const t = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    return min > 180 ? `Цифры от ${d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}, ${t}. Давно не обновлялись.` : `Обновлено в ${t}. Цифры обновляются раз в час.`;
  };

  const plitka = (podpis, znachenie, pod) => `<div class="ad-st-tile"><small>${podpis}</small><b>${znachenie}</b>${pod ? `<em>${pod}</em>` : ""}</div>`;
  const polosa = (n, k, max, pod, cls) => `<div class="ad-st-row${cls ? " " + cls : ""}">
      <span class="ad-st-name">${esc(n)}</span><span class="ad-st-num">${pod || chislo(k)}</span>
      <span class="ad-st-bar"><i style="width:${max ? Math.max(3, Math.round((k / max) * 100)) : 0}%"></i></span></div>`;
  const blok = (zagolovok, poyasnenie, telo) => `<section class="ad-st-card"><h3>${zagolovok}</h3><p>${poyasnenie}</p>${telo}</section>`;
  const pusto = (t) => `<p class="ad-st-empty">${t}</p>`;

  function period1(s) {
    const lyudi = s.lyudi || 0;
    const put = [["Открыли меню", lyudi], ["Открыли блюдо", s.put.blyudo], ["Добавили в корзину", s.put.korzina], ["Открыли корзину", s.put.ekran], ["Нажали «Отправить в WhatsApp»", s.put.zakaz]];
    const razmery = (x) => Object.entries(x.r || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${chislo(v)}`).join(", ");
    const chasy = s.chasy && s.chasy.some(Boolean) ? s.chasy : null;
    const pik = chasy ? chasy.indexOf(Math.max(...chasy)) : -1;
    const vsego = s.dostavka + s.soboj;
    return `
      <div class="ad-st-tiles">
        ${plitka("Открыли меню", chislo(lyudi), "браузеров")}
        ${plitka("Заказов в WhatsApp", chislo(s.zakazy), s.dengi ? "на " + rub(s.dengi) : "")}
        ${plitka("Средний чек", s.cheki ? rub(s.dengi / s.cheki) : "0 ₽", "с доставкой")}
        ${plitka("Доставка", vsego ? pct(s.dostavka, vsego) : "0%", `доставка ${chislo(s.dostavka)}, с собой ${chislo(s.soboj)}`)}
      </div>
      ${blok("Путь гостя", "Сколько гостей дошли до каждого шага. Видно, где гости уходят.",
        put.map(([n, k]) => polosa(n, k, lyudi, `${chislo(k)} · ${pct(k, lyudi)}`)).join(""))}
      ${blok("Что заказывают", "Порции в заказах. Под блюдом: сколько какого размера.",
        s.bluda.length ? s.bluda.map((x) => polosa(x.n, x.q, s.bluda[0].q) + (razmery(x) ? `<small class="ad-st-sub">${esc(razmery(x))}</small>` : "")).join("") : pusto("Заказов за этот период ещё не было."))}
      ${s.netBerut.length ? blok("Смотрят, но не заказывают", "Гости открывают карточку, но в заказах блюда нет. Можно проверить фото, цену или состав.",
        s.netBerut.map((x) => polosa(x.n, x.o, s.netBerut[0].o, `открыли ${chislo(x.o)}`)).join("")) : ""}
      ${blok("Что добавляют в корзину", "Даже если заказ потом не отправили. Справа: сколько раз открыли карточку.",
        s.korzina.length ? s.korzina.map((x) => polosa(x.n, x.d, s.korzina[0].d, `${chislo(x.d)} · открыли ${chislo(x.o)}`)).join("") : pusto("В корзину за этот период ничего не добавляли."))}
      ${blok("Искали и не нашли", "Слова из поиска в меню, которых в меню нет. Подсказка, что добавить.",
        s.neNashli.length ? `<div class="ad-st-chips">${s.neNashli.map((x) => `<span>${esc(x.s)} · ${chislo(x.k)}</span>`).join("")}</div>` : pusto("Всё, что искали, нашлось."))}
      ${blok("Откуда пришли", `Последний источник захода. По QR-коду: ${chislo(s.qr)}.`,
        s.otkuda.length ? s.otkuda.map((x) => polosa(x.n, x.k, s.otkuda[0].k, `${chislo(x.k)} · ${pct(x.k, lyudi)}`)).join("") : pusto("Заходов за этот период не было."))}
      ${blok("Связь с кафе", "Звонки, Instagram, WhatsApp без заказа, значок меню на телефоне.",
        s.svyaz.length ? s.svyaz.map((x) => polosa(x.n, x.k, s.svyaz[0].k)).join("") : pusto("За этот период из меню не звонили и не писали."))}
      ${chasy ? blok("Когда заходят", `Заходы по часам за месяц. Больше всего в ${pik}:00.`,
        `<div class="ad-st-hours" aria-hidden="true">${chasy.map((k, i) => `<i style="height:${Math.max(4, Math.round((k / chasy[pik]) * 100))}%" class="${i === pik ? "pik" : ""}"></i>`).join("")}</div>
         <div class="ad-st-hlabels"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div>`) : ""}`;
  }

  function draw() {
    const s = dannye && dannye[period];
    h.openSheet(`<div class="ad-set ad-st">
      <h2 id="adSheetTitle">Статистика</h2>
      <div class="ad-st-periods" role="tablist">${PERIODY.map(([id, n]) => `<button type="button" role="tab" aria-selected="${id === period}" data-statperiod="${id}">${n}</button>`).join("")}</div>
      <p class="ad-set-hint">${esc(kogda(vremya))}</p>
      ${s ? period1(s) : pusto(dannye === false ? "Не удалось загрузить цифры. Проверьте интернет и откройте ещё раз." : "Цифр пока нет. Они появятся в течение часа после включения статистики.")}
      <p class="ad-set-hint">Метрика считает браузеры, а не людей. Один гость с двух телефонов: два браузера. Адреса и пожелания гостей сюда не попадают.</p>
    </div>`);
  }

  async function open() {
    h.openSheet(`<div class="ad-set ad-st"><h2 id="adSheetTitle">Статистика</h2><p class="ad-set-hint">Загружаю цифры…</p></div>`);
    try {
      const d = await h.load();
      dannye = d && d.json ? JSON.parse(d.json) : null;
      vremya = d && d.at ? d.at : null;
    } catch (e) {
      console.warn(e);
      dannye = false;
    }
    draw();
  }

  document.addEventListener("click", (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    if (t.dataset.statopen !== undefined) return open();
    if (t.dataset.statperiod && t.closest(".ad-st")) { period = t.dataset.statperiod; draw(); }
  });

  return { card };
}
