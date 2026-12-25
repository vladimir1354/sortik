// экран загрузки
const started = Date.now();
function hideSplash() {
  setTimeout(() => $("splash").classList.add("hide"), Math.max(0, 1800 - (Date.now() - started)));
}
new MutationObserver(() => { if (/ok|err/.test($("status").className)) hideSplash(); })
  .observe($("status"), { attributes: true });
setTimeout(hideSplash, 8000);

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

// профиль и рейтинг
$("name").value = read("sortik_name", "");
$("name").addEventListener("input", e => write("sortik_name", e.target.value));

function renderProfile() {
  $("myStats").innerHTML =
    `<div class="stat"><b>${st.points}</b><span>баллов</span></div>
     <div class="stat"><b>${st.count}</b><span>сканирований</span></div>`;
  renderHistory();
}

function renderBoard() {
  const list = [["Анна", 320], ["Михаил", 250], ["Дарья", 180], ["Илья", 90], ["Ольга", 40]]
    .map(([n, p]) => ({ n, p }));
  list.push({ n: "Вы", p: st.points, you: true });
  list.sort((a, b) => b.p - a.p);
  $("board").innerHTML = list.map((u, i) =>
    `<div class="lb ${u.you ? "you" : ""}">${i + 1}. ${u.n}<span>${u.p}</span></div>`).join("");
}

// карта: пункты приёма из OpenStreetMap
let map, marks;
const TYPES = { paper: "бумага", cardboard: "картон", plastic: "пластик", plastic_bottles: "пластиковые бутылки",
  glass: "стекло", glass_bottles: "стеклянные бутылки", cans: "банки", scrap_metal: "металл", batteries: "батарейки", clothes: "одежда" };

function initMap() {
  if (map) return map.invalidateSize();
  if (!window.L) return $("mapInfo").textContent = "Для карты нужен интернет.";
  map = L.map("map").setView([55.751, 37.618], 14);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map);
  marks = L.layerGroup().addTo(map);
  map.on("locationfound", e => L.circleMarker(e.latlng, { radius: 8 }).addTo(map));
  map.on("locationerror", () => $("mapInfo").textContent = "Нет доступа к геолокации.");
  findBins();
}

async function findBins() {
  if (!map) return;
  if (map.getZoom() < 13) return $("mapInfo").textContent = "Приблизьте карту.";
  $("mapInfo").textContent = "Ищем…";
  const b = map.getBounds();
  const q = `[out:json][timeout:25];node["amenity"="recycling"](${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()});out 200;`;
  try {
    const r = await fetch("https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(q));
    const items = (await r.json()).elements;
    marks.clearLayers();
    items.forEach(x => {
      const t = x.tags || {};
      const box = document.createElement("div");
      const takes = Object.keys(TYPES).filter(k => t["recycling:" + k] === "yes").map(k => TYPES[k]);
      box.textContent = (t.name || t.operator || "Пункт приёма") + ": " + (takes.join(", ") || "виды не указаны");
      L.circleMarker([x.lat, x.lon], { radius: 8, color: "#0B6B50", fillOpacity: .8 }).bindPopup(box).addTo(marks);
    });
    $("mapInfo").textContent = `Найдено: ${items.length}. Данные OpenStreetMap могут быть неполными.`;
  } catch (e) {
    $("mapInfo").textContent = "Не удалось загрузить пункты. Попробуйте позже.";
  }
}

$("find").onclick = findBins;
$("me").onclick = () => map && map.locate({ setView: true, maxZoom: 15 });
document.querySelectorAll(".tab, [data-go]").forEach(el => el.addEventListener("click", () => {
  const tab = el.dataset.tab || el.dataset.go;
  if (tab === "map") initMap();
  if (tab === "profile") renderProfile();
  if (tab === "top") renderBoard();
}));