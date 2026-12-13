// Игра «Башня»: рекорд и 5 лучших башен гостя (версия 1.20.0, 2026-12-13).
// Всё лежит на телефоне гостя: очистил браузер, список пропал. Правила списка: schet.js.

window.Rekordy = (function () {
  const S = window.Schet, $ = (id) => document.getElementById(id);
  const KEY = "ramburger-bashni", STARYJ = "ramburger-bashnya"; // до 1.20.0 хранили одно число
  let spisok = [];
  try { spisok = S.chitatBashni(localStorage.getItem(KEY), localStorage.getItem(STARYJ)); } catch (e) { /* без памяти живёт до закрытия */ }

  const den = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const slovom = (d) => !d ? "раньше" : d === den(new Date()) ? "сегодня" : new Date(d + "T12:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  const rekord = () => (spisok.length ? spisok[0].n : 0);

  function dobavit(n) {
    spisok = S.vBashni(spisok, n, den(new Date()));
    try { localStorage.setItem(KEY, JSON.stringify(spisok)); } catch (e) { /* без памяти */ }
  }

  // Кнопка справа вверху: видна на карточках, в игре на её месте номер попытки
  function knopka(vidno, novyj) {
    const k = $("igRekord");
    k.hidden = !vidno || !rekord(); k.textContent = "Ваш рекорд: " + rekord(); k.classList.toggle("ig-novyj", !!novyj);
  }

  let otkuda = null;
  function otkryt() {
    if (!$("igMoi").hidden) return zakryt();
    $("igSpisok").replaceChildren(...spisok.map((b) => {
      const li = document.createElement("li"), n = document.createElement("b"), put = document.createElement("i"), d = document.createElement("span");
      n.textContent = b.n; n.setAttribute("aria-label", S.sloev(b.n));
      put.style.setProperty("--dolya", b.n / rekord()); d.textContent = slovom(b.d);
      li.append(n, put, d); return li;
    }));
    otkuda = ["igStart", "igFinal"].map($).find((k) => !k.hidden);
    otkuda.hidden = true; $("igMoi").hidden = false; $("igNazad").focus({ preventScroll: true });
  }
  function zakryt() { $("igMoi").hidden = true; otkuda.hidden = false; $("igRekord").focus({ preventScroll: true }); }

  $("igRekord").addEventListener("click", otkryt);
  $("igNazad").addEventListener("click", zakryt);
  return { rekord, dobavit, knopka };
})();
