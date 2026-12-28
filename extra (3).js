// экран загрузки
setTimeout(() => $("splash").classList.add("hide"), 3000);

// иконки контейнеров
const PATHS = {
  paper: "M6 3h8l4 4v14H6zM13 3v5h5M9 12h6m-6 4h6",
  plastic: "M10 3h4m-3 0v5l-4 5v6a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-6l-4-5V3M7 14h10m-10 4h10",
  metal: "M6 4h12v16H6zM6 7h12M6 17h12m-5-8-3 4h4l-3 3",
  glass: "M9 3h6m-5 0v6l-3 4v6a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-6l-3-4V3m-7 11h10",
  organic: "M20 4c-1 7-2 13-9 14-4 0-6-3-5-6 1-5 7-6 14-8ZM4 21c4-5 7-7 11-10",
  hazard: "m10 4-8 14a1 1 0 0 0 1 2h18a1 1 0 0 0 1-2L14 4a2 2 0 0 0-4 0Zm2 5v4m0 3v.1",
  textile: "m8 4-5 3 2 5 3-1v9h8v-9l3 1 2-5-5-3a4 4 0 0 1-8 0Z",
  other: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7"
};
const HUES = { paper: "#eed39c", plastic: "#d9f58d", metal: "#f5c6aa", glass: "#b3d9ed", organic: "#c9dfad", hazard: "#f4b5ac", textile: "#e2c9ec", other: "#d1d4c4" };
Object.keys(PATHS).forEach(k => { BINS[k].color = HUES[k]; BINS[k].icon = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${HUES[k]}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[k]}"/></svg>`); });
renderBins(); renderRecent(); renderGuide();

// баллы: +10 за уверенное распознавание
function read(key, def) { try { return JSON.parse(localStorage.getItem(key)) || def; } catch (e) { return def; } }
function write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
let st = read("sortik_stats", { points: 0, count: 0, last: Date.now() });
const baseSave = saveHistory;
saveHistory = h => {
  baseSave(h);
  if (h[0] && h[0].t > st.last) {
    st.last = h[0].t; st.count++;
    if (h[0].p >= 0.6) st.points += 10;
    write("sortik_stats", st);
  }
};

// аккаунт (только на этом устройстве)
const user = () => read("sortik_user", null);
const myName = () => read("sortik_logged", false) && user() ? user().name : "Вы";
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
async function hash(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, "0")).join("");
}
function renderProfile() {
  const inside = read("sortik_logged", false) && user();
  $("account").innerHTML = inside
    ? `<b>${esc(user().name)}</b><button class="btn soft" id="out">Выйти</button>`
    : `<button class="btn solid" id="login">Войти</button><button class="btn soft" id="reg">Зарегистрироваться</button>`;
  if (inside) $("out").onclick = () => { write("sortik_logged", false); renderProfile(); };
  else { $("login").onclick = () => authForm(false); $("reg").onclick = () => authForm(true); }
  $("myStats").innerHTML = `<div class="stat"><b>${st.points}</b><span>баллов</span></div><div class="stat"><b>${st.count}</b><span>сканирований</span></div>`;
  renderHistory();
}
function authForm(isNew) {
  openSheet(`<div class="sh-body" style="padding-top:28px"><h2>${isNew ? "Регистрация" : "Вход"}</h2>
    ${isNew ? '<input class="field" id="aName" placeholder="Имя" maxlength="20">' : ""}
    <input class="field" id="aMail" type="email" placeholder="Почта">
    <input class="field" id="aPass" type="password" placeholder="Пароль, от 6 символов">
    <p id="aErr"></p><button class="btn solid" id="aGo">${isNew ? "Зарегистрироваться" : "Войти"}</button></div>`);
  $("aGo").onclick = async () => {
    const mail = $("aMail").value.trim().toLowerCase(), pass = $("aPass").value;
    const fail = t => $("aErr").textContent = t;
    if (!mail.includes("@") || pass.length < 6) return fail("Проверьте почту и пароль (от 6 символов).");
    const h = await hash(pass), u = user();
    if (isNew) {
      if (u) return fail("На этом телефоне уже есть аккаунт. Войдите в него.");
      const name = $("aName").value.trim();
      if (!name) return fail("Введите имя.");
      write("sortik_user", { name, mail, h });
    } else if (!u || u.mail !== mail || u.h !== h) return fail("Неверная почта или пароль.");
    write("sortik_logged", true); closeSheet(); renderProfile();
  };
}

// рейтинг
function renderBoard() {
  const list = [["Маша Л.", 480], ["Дима К.", 420], ["Лена Р.", 360], ["Саша П.", 260], ["Катя М.", 150]].map(([n, p]) => ({ n, p }));
  list.push({ n: myName(), p: st.points, you: true });
  list.sort((a, b) => b.p - a.p);
  const pod = (i, h, c) => `<div class="pod ${list[i].you ? "you" : ""}" style="--h:${h}px;--c:${c}"><i>${esc(list[i].n[0])}</i><b>${esc(list[i].n)}</b><br>${list[i].p}<div>${i + 1}</div></div>`;
  $("board").innerHTML = `<div class="podium">${pod(1, 66, "#d3ddad")}${pod(0, 92, "#dbf88f")}${pod(2, 48, "#e5c1e5")}</div><div class="lb mine">Твоё место: №${list.findIndex(u => u.you) + 1}<span>${st.points} б.</span></div>` +
    list.slice(3).map((u, i) => `<div class="lb ${u.you ? "you" : ""}">${i + 4}. ${esc(u.n)}<span>${u.p}</span></div>`).join("");
}

// Яндекс Карты
const KINDS = { "Всё вторсырьё": "пункт приема вторсырья", "Пластик": "прием пластика", "Стекло": "прием стекла",
  "Макулатура": "прием макулатуры", "Батарейки": "прием батареек", "Одежда": "контейнер для одежды" };
let query = KINDS["Всё вторсырьё"], center = "37.618,55.751", zoom = 11;
function showMap() {
  const p = `ll=${encodeURIComponent(center)}&z=${zoom}&mode=search&text=${encodeURIComponent(query)}`;
  $("ymap").src = "https://yandex.ru/map-widget/v1/?" + p;
  $("openY").href = "https://yandex.ru/maps/?" + p;
}
$("kinds").innerHTML = Object.keys(KINDS).map((k, i) => `<button class="${i ? "" : "on"}">${k}</button>`).join("");
$("kinds").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  document.querySelectorAll("#kinds button").forEach(x => x.classList.toggle("on", x === b));
  query = KINDS[b.textContent]; showMap();
};
$("me").onclick = () => navigator.geolocation.getCurrentPosition(
  p => { center = `${p.coords.longitude},${p.coords.latitude}`; zoom = 14; showMap(); },
  () => alert("Разрешите доступ к геопозиции в настройках."));

document.querySelectorAll(".tab, [data-go]").forEach(el => el.addEventListener("click", () => {
  const tab = el.dataset.tab || el.dataset.go;
  if (tab === "map" && !$("ymap").src) showMap();
  if (tab === "profile") renderProfile();
  if (tab === "top") renderBoard();
}));
