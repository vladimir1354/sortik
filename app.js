const CLASSES = ["battery", "biological", "brown-glass", "cardboard", "clothes",
  "green-glass", "metal", "paper", "plastic", "shoes", "trash", "white-glass"];

// Контейнеры. В поле icon можно указать путь к своей иконке, например "icons/paper.svg"
const BINS = {
  paper:   { name: "Макулатура",     color: "#CFE0FF", icon: "" },
  plastic: { name: "Пластик",        color: "#FFF0B3", icon: "" },
  metal:   { name: "Металл",         color: "#DDE4EA", icon: "" },
  glass:   { name: "Стекло",         color: "#C5F3DC", icon: "" },
  organic: { name: "Органика",       color: "#EBD7C0", icon: "" },
  hazard:  { name: "Опасные отходы", color: "#FFC9C9", icon: "" },
  textile: { name: "Одежда и обувь", color: "#E3D5FF", icon: "" },
  other:   { name: "Общий мусор",    color: "#E3E6E9", icon: "" }
};

const ITEMS = {
  "battery":     { name: "Батарейки", bin: "hazard", tip: "Не выбрасывайте в обычный мусор. Сдайте в пункт приёма батареек." },
  "biological":  { name: "Органические отходы", bin: "organic", tip: "Пищевые отходы кладите без пакета: в контейнер для органики или в компост." },
  "brown-glass": { name: "Коричневое стекло", bin: "glass", tip: "Сполосните и снимите крышку. Разбитое стекло заверните в бумагу." },
  "cardboard":   { name: "Картон", bin: "paper", tip: "Разберите коробку и сложите плоской. Картон должен быть чистым и сухим." },
  "clothes":     { name: "Одежда", bin: "textile", tip: "Чистые вещи сдайте в контейнер для одежды, на обмен или в благотворительность." },
  "green-glass": { name: "Зелёное стекло", bin: "glass", tip: "Сполосните и снимите крышку. Разбитое стекло заверните в бумагу." },
  "metal":       { name: "Металл", bin: "metal", tip: "Банки сполосните и сомните. Баллончики сдавайте только пустыми." },
  "paper":       { name: "Бумага", bin: "paper", tip: "Подойдёт чистая и сухая бумага. Жирную и ламинированную выбросьте в общий мусор." },
  "plastic":     { name: "Пластик", bin: "plastic", tip: "Сполосните и сожмите. Ориентируйтесь на маркировку на упаковке." },
  "shoes":       { name: "Обувь", bin: "textile", tip: "Целую обувь отдайте или сдайте в контейнер для вещей." },
  "trash":       { name: "Прочие отходы", bin: "other", tip: "То, что нельзя переработать, отправляется в контейнер для общего мусора." },
  "white-glass": { name: "Прозрачное стекло", bin: "glass", tip: "Сполосните и снимите крышку. Разбитое стекло заверните в бумагу." }
};

const TIPS = [
  "Сполосните банки и бутылки: чистая упаковка перерабатывается лучше.",
  "Батарейки сдавайте отдельно: в них есть опасные вещества.",
  "Сплющивайте бутылки и коробки: в контейнер поместится больше.",
  "Жирная бумага и использованные салфетки не годятся для макулатуры.",
  "Правила раздельного сбора зависят от города. Уточните их у местного оператора.",
  "Ненужную, но чистую одежду можно отдать или обменять, прежде чем выбросить."
];

const $ = id => document.getElementById(id);
const HKEY = "sortik_history_v2", HMAX = 30;
const pill = $("status"), statusText = $("statusText"), actions = $("actions");
let model = null;

const pct = p => Math.round(p * 100) + "%";
const binIcon = b => b.icon ? `<img src="${b.icon}" alt="">` : "";
const fmtTime = t => new Date(t).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/* ---------- модель ---------- */
function setStatus(cls, text) { pill.className = "pill " + cls; statusText.textContent = text; }

async function loadModel() {
  try {
    model = await tf.loadGraphModel("model/model.json");
    tf.tidy(() => model.predict(tf.zeros([1, 224, 224, 3])).dataSync()); // прогрев
    setStatus("ok", "Готово к работе");
    actions.classList.remove("disabled");
  } catch (e) {
    setStatus("err", "Ошибка модели");
    openSheet(`<div class="sh-body"><h2>Не удалось загрузить модель</h2><p class="tip">${e.message}</p></div>`);
  }
}

/* ---------- панель снизу ---------- */
const back = $("back"), sheet = $("sheet"), sheetBody = $("sheetBody");

function openSheet(html) {
  sheetBody.innerHTML = html;
  back.classList.add("open");
  sheet.classList.add("open");
  sheet.scrollTop = 0;
  document.body.style.overflow = "hidden";
}
function closeSheet() {
  back.classList.remove("open");
  sheet.classList.remove("open");
  document.body.style.overflow = "";
}
back.addEventListener("click", closeSheet);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
sheetBody.addEventListener("click", e => {
  if (e.target.closest("[data-close]")) closeSheet();
  if (e.target.closest("[data-again]")) { closeSheet(); $("cam").click(); }
});

function resultHTML(r) {
  const it = ITEMS[r.cls], b = BINS[it.bin], sure = r.p >= 0.6;
  return `<div class="sh-photo"><img src="${r.src}" alt=""></div>
    <div class="sh-body">
      <span class="badge" style="background:${b.color}">${binIcon(b)}${b.name}</span>
      <h2>${it.name}</h2>
      <div class="conf">
        <div class="conf-top"><span>Уверенность</span><span>${pct(r.p)}</span></div>
        <div class="conf-bar"><span style="width:${r.p * 100}%"></span></div>
      </div>
      <div class="where">Выбросьте в контейнер: <b>${b.name}</b></div>
      <p class="tip">${it.tip}</p>
      ${sure ? "" : `<div class="note">Мы не уверены в ответе. Снимите предмет ближе, на однотонном фоне и при хорошем свете.</div>`}
      ${r.alts && r.alts.length ? `<div class="alts">${r.alts.map(a => `<span class="chip">${ITEMS[a.c].name} ${pct(a.p)}</span>`).join("")}</div>` : ""}
      <div class="meta">${r.ms ? `Определено на вашем устройстве за ${r.ms} мс` : fmtTime(r.t)}</div>
      <div class="sh-actions">
        ${r.fresh ? `<button class="btn solid" data-again>Сканировать ещё</button>` : ""}
        <button class="btn soft" data-close>Закрыть</button>
      </div>
    </div>`;
}

/* ---------- история ---------- */
function loadHistory() { try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch (e) { return []; } }
function saveHistory(h) { try { localStorage.setItem(HKEY, JSON.stringify(h)); } catch (e) {} }

function makeThumb(img) {
  const S = 360, c = document.createElement("canvas");
  c.width = c.height = S;
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  c.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, S, S);
  return c.toDataURL("image/jpeg", 0.7);
}

function renderRecent() {
  const h = loadHistory().slice(0, 8);
  $("recentRow").innerHTML = h.length
    ? h.map((x, i) => {
        const it = ITEMS[x.cls], b = BINS[it.bin];
        return `<button class="rcard" data-i="${i}">
          <img src="${x.thumb}" alt="">
          <div><b>${it.name}</b><span class="tag" style="background:${b.color}">${b.name}</span></div>
        </button>`;
      }).join("")
    : `<div class="rempty">Здесь появятся ваши сканы</div>`;
}

function renderHistory() {
  const h = loadHistory(), el = $("historyBody");
  if (!h.length) { el.innerHTML = `<div class="empty">Пока пусто. Отсканируйте первый предмет.</div>`; return; }
  const counts = {};
  h.forEach(x => { counts[x.cls] = (counts[x.cls] || 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  el.innerHTML =
    `<div class="stats">
       <div class="stat"><b>${h.length}</b><span>предметов проверено</span></div>
       <div class="stat"><b>${ITEMS[top].name}</b><span>встречается чаще всего</span></div>
     </div>` +
    h.map((x, i) => {
      const it = ITEMS[x.cls], b = BINS[it.bin];
      return `<button class="hrow" data-i="${i}">
        <img src="${x.thumb}" alt="">
        <div class="hinfo"><b>${it.name}</b><span>${fmtTime(x.t)}</span></div>
        <span class="tag" style="background:${b.color}">${b.name}</span>
      </button>`;
    }).join("") +
    `<button class="clear" id="clearBtn">Очистить историю</button>`;
  $("clearBtn").onclick = () => { saveHistory([]); renderHistory(); renderRecent(); };
}

function showFromHistory(i) {
  const x = loadHistory()[i];
  if (x) openSheet(resultHTML({ src: x.thumb, cls: x.cls, p: x.p, alts: x.alts, t: x.t, fresh: false }));
}
$("recentRow").addEventListener("click", e => { const c = e.target.closest("[data-i]"); if (c) showFromHistory(+c.dataset.i); });
$("historyBody").addEventListener("click", e => { const c = e.target.closest("[data-i]"); if (c) showFromHistory(+c.dataset.i); });

/* ---------- контейнеры и гид ---------- */
function itemsByBin() {
  const g = {};
  Object.values(ITEMS).forEach(it => { (g[it.bin] = g[it.bin] || []).push(it.name); });
  return g;
}

function renderBins() {
  const g = itemsByBin();
  $("binsRow").innerHTML = Object.entries(BINS).map(([k, b]) =>
    `<button class="bincard" data-bin="${k}">
       <i class="bc-dot" style="background:${b.color}">${binIcon(b)}</i>
       <b>${b.name}</b><span>${(g[k] || []).length} видов</span>
     </button>`).join("");
}
$("binsRow").addEventListener("click", e => {
  const c = e.target.closest("[data-bin]");
  if (!c) return;
  const b = BINS[c.dataset.bin], list = itemsByBin()[c.dataset.bin] || [];
  openSheet(`<div class="sh-body" style="padding-top:28px">
    <span class="badge" style="background:${b.color}">${binIcon(b)}${b.name}</span>
    <h2>Что сюда выбрасывать</h2>
    <div class="alts">${list.map(n => `<span class="chip">${n}</span>`).join("")}</div>
    <div class="sh-actions"><button class="btn soft" data-close>Закрыть</button></div>
  </div>`);
});

function renderGuide() {
  const g = itemsByBin();
  $("guideBody").innerHTML = Object.entries(BINS).map(([k, b]) =>
    `<details class="gd">
       <summary><i class="bc-dot" style="background:${b.color}">${binIcon(b)}</i>${b.name}</summary>
       <div class="gd-body">${(g[k] || []).map(n => `<span class="chip">${n}</span>`).join("")}</div>
     </details>`).join("");
}

/* ---------- классификация ---------- */
function onFile(e) {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f || !model) return;
  const url = URL.createObjectURL(f);
  openSheet(`<div class="sh-photo"><img src="${url}" alt=""></div>
    <div class="sh-body"><div class="spin"></div><p class="loading">Анализируем…</p></div>`);
  const img = new Image();
  img.onload = () => analyze(img, url);
  img.onerror = () => openSheet(`<div class="sh-body"><h2>Не удалось открыть файл</h2><p class="tip">Попробуйте другое фото.</p><div class="sh-actions"><button class="btn soft" data-close>Закрыть</button></div></div>`);
  img.src = url;
}

async function analyze(img, url) {
  const t0 = performance.now();
  const out = tf.tidy(() => {
    const x = tf.browser.fromPixels(img).resizeBilinear([224, 224]).toFloat().expandDims(0);
    return model.predict(x);            // значения 0-255, нормализация внутри модели
  });
  const probs = Array.from(await out.data());
  out.dispose();
  const ms = Math.round(performance.now() - t0);

  const top = probs.map((p, i) => ({ c: CLASSES[i], p })).sort((a, b) => b.p - a.p).slice(0, 3);
  const alts = top.slice(1).map(t => ({ c: t.c, p: t.p }));

  openSheet(resultHTML({ src: url, cls: top[0].c, p: top[0].p, alts, ms, fresh: true }));

  const h = loadHistory();
  h.unshift({ t: Date.now(), cls: top[0].c, p: top[0].p, alts, thumb: makeThumb(img) });
  saveHistory(h.slice(0, HMAX));
  renderRecent();
}

/* ---------- вкладки ---------- */
function go(tab) {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === tab));
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === "screen-" + tab));
  if (tab === "history") renderHistory();
  window.scrollTo(0, 0);
}
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => go(t.dataset.tab)));
document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));

/* ---------- старт ---------- */
$("cam").addEventListener("change", onFile);
$("gal").addEventListener("change", onFile);
$("dayTip").textContent = TIPS[new Date().getDate() % TIPS.length];
renderBins();
renderRecent();
renderGuide();
loadModel();