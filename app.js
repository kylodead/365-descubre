(() => {
"use strict";
const C = window.CONFIG;
const $ = s => document.querySelector(s);
const DAY = 86400000;
const BIRTH = C.nacimiento.split("-").map(Number); // [y,m,d]

// ───────── Fechas y edad ─────────
const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const dayNum = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
const keyOf = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
function ageOn(d){
  let a = d.getFullYear() - BIRTH[0];
  if (d.getMonth()+1 < BIRTH[1] || (d.getMonth()+1 === BIRTH[1] && d.getDate() < BIRTH[2])) a--;
  return a;
}
const isBirthday = d => d.getMonth()+1 === BIRTH[1] && d.getDate() === BIRTH[2];
// Nivel de lectura: 1 = hasta 6 años · 2 = 7-8 años · 3 = 9 o más
const levelFor = age => age <= 6 ? 1 : age <= 8 ? 2 : 3;

// ───────── Calendario fijo: el día n del calendario muestra la ficha n. Nunca se repite. ─────────
// Cada tanda se baraja una vez (siempre igual) para mezclar temas, y las tandas se encadenan
// en orden: añadir una tanda nueva solo alarga el calendario, no cambia los días ya pasados.
function hash(str){ let h = 2166136261; for (const ch of str){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(arr, key){
  const o = arr.slice(), r = rng(hash(key));
  for (let k = o.length - 1; k > 0; k--){ const j = Math.floor(r() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; }
  return o;
}
const GENRES = ["clasica", "historica", "indie"];
const GENRE_LABEL = { clasica: "Música clásica", historica: "Pop y rock de siempre", indie: "Indie rock" };
function buildSongs(chunks){
  const out = [];
  for (const ch of chunks){
    const byG = GENRES.map(g => shuffle(ch.items.filter(s => s.g === g), ch.id + ":" + g));
    for (let k = 0; byG.some(l => k < l.length); k++) for (const l of byG) if (k < l.length) out.push(l[k]);
  }
  return out;
}
const build = chunks => chunks.flatMap(ch => shuffle(ch.items, ch.id));
const CAL = {
  cancion: buildSongs(window.DATA.canciones),
  cuadro: build(window.DATA.cuadros),
  curiosidad: build(window.DATA.curiosidades),
};
const START = (([y, m, d]) => new Date(y, m - 1, d))(C.inicio.split("-").map(Number));
const calIndex = d => dayNum(d) - dayNum(START);
function itemsFor(d){
  const n = calIndex(d);
  return { cancion: CAL.cancion[n], cuadro: CAL.cuadro[n], curiosidad: CAL.curiosidad[n] };
}

// ───────── Estado ─────────
let offset = 0;            // 0 = hoy, -1 = ayer…
let tab = "cancion";
const store = {
  get(k, def){ try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let done = store.get("done", {});

const viewDate = () => new Date(today().getTime() + offset * DAY);

// ───────── Utilidades ─────────
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const fmtDate = d => d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
const CAT = {
  espacio: ["🚀", "Espacio"], animales: ["🐾", "Animales"], cuerpo: ["🫀", "Tu cuerpo"],
  naturaleza: ["🌿", "Naturaleza"], ciencia: ["🔬", "Ciencia"], mundo: ["🌍", "El mundo"], historia: ["🏛️", "Historia"]
};
const SPOTIFY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm5.5 17.3a.75.75 0 0 1-1 .25c-2.85-1.74-6.43-2.13-10.66-1.17a.75.75 0 1 1-.33-1.46c4.62-1.05 8.6-.6 11.74 1.33.36.22.47.69.25 1.05zm1.47-3.27a.94.94 0 0 1-1.29.31c-3.26-2-8.23-2.58-12.09-1.41a.94.94 0 1 1-.54-1.8c4.4-1.33 9.88-.68 13.6 1.6.44.27.58.85.32 1.3zm.13-3.4C15.2 8.3 8.8 8.1 5.1 9.22a1.13 1.13 0 1 1-.65-2.16c4.25-1.29 11.32-1.04 15.78 1.6a1.13 1.13 0 0 1-1.13 1.97z"/></svg>';

function extraBlock(text, level){
  if (!text) return "";
  return `<div class="block extra"><div class="lab">${level === 1 ? "Para ti, por si pregunta" : "Cuéntale también"}</div>${esc(text)}</div>`;
}
function doneBtn(kind){
  const k = keyOf(viewDate()), is = done[k]?.[kind];
  return `<button class="btn ${is ? "is-done" : ""} done" data-done="${kind}">${is ? DONE_ON : DONE_OFF}</button>`;
}
const DONE_ON = "✗ ¡Contado! Tesoro marcado", DONE_OFF = "Ya se lo he contado";
const story = txt => `<div class="lab tell">Cuéntale</div><p class="story">${esc(txt)}</p>`;

const emptyCard = k => `<p class="story">No hay ${k} para este día: el calendario se ha terminado. Hay que añadir una tanda nueva en la carpeta <b>data</b>.</p>`;
const minOffset = () => -Math.min(C.diasAtras, Math.max(0, calIndex(today())));

// ───────── Render ─────────
function render(){
  const d = viewDate(), age = ageOn(d), level = levelFor(age), it = itemsFor(d);
  document.body.className = "lvl-" + level;

  $("#hi").textContent = `Para contarle a ${C.nombre}`;
  $("#sub").textContent = `${C.nombre} tiene ${age} años · ${fmtDate(today())}`;
  $("#daylabel").textContent = offset === 0 ? "Hoy" : offset === -1 ? "Ayer" : fmtDate(d);
  $("#prev").disabled = offset <= minOffset();
  $("#next").disabled = offset >= 0;

  drawVoyage(d, age);

  const bd = $("#bday");
  if (isBirthday(d)) { bd.hidden = false; bd.textContent = `¡Tesoro encontrado! Hoy ${C.nombre} cumple ${age} años. ¡Felicidades!`; }
  else bd.hidden = true;

  // Canción
  if (it.cancion) {
  const s = it.cancion;
  const q = `${s.t.replace(/[()]/g, " ")} ${s.a}`.replace(/\s+/g, " ").trim();
  $("#tab-cancion").innerHTML = `
    <span class="kicker">Canción · ${GENRE_LABEL[s.g]}</span>
    <h1>${esc(s.t)}</h1>
    <div class="who">${esc(s.a)}${level >= 2 ? " · " + s.y : ""}</div>
    <div class="row"><button class="btn big spotify" data-spotify="${esc(q)}">${SPOTIFY_SVG} Ponla en Spotify</button></div>
    ${story(s.h)}
    <div class="block q"><div class="lab">Pregúntale</div>${esc(s.p)}</div>
    ${extraBlock(s.x, level)}
    ${level >= 3 ? `<div class="meta">Año: ${s.y} · <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener">Buscar en YouTube</a></div>` : ""}
    <div class="row">${doneBtn("cancion")}</div>`;
  } else $("#tab-cancion").innerHTML = emptyCard("canciones");

  // Cuadro
  if (it.cuadro) {
  const a = it.cuadro;
  $("#tab-cuadro").innerHTML = `
    <span class="kicker">Cuadro del día</span>
    <h1>${esc(a.t)}</h1>
    <div class="who">${esc(a.a)}${level >= 2 ? " · " + a.y : ""}</div>
    <div class="frame"><div class="frame-in" id="frame"><div class="loading">Colgando el cuadro…</div></div></div>
    ${a.m ? `<div class="museum"><i class="xmark"></i>${esc(a.m)}</div>` : ""}
    ${story(a.h)}
    <div class="block q"><div class="lab">Pregúntale</div>${esc(a.p)}</div>
    ${a.b ? `<div class="block find"><div class="lab">Si lo veis juntos (en un libro, un museo…)</div>${esc(a.b)}</div>` : ""}
    ${extraBlock(a.x, level)}
    ${level >= 3 ? `<div class="meta"><a href="https://es.wikipedia.org/w/index.php?search=${encodeURIComponent(a.t + " " + a.a)}" target="_blank" rel="noopener">Investigar más en Wikipedia</a></div>` : ""}
    <div class="row">${doneBtn("cuadro")}</div>`;
  loadArt(a);
  } else $("#tab-cuadro").innerHTML = emptyCard("cuadros");

  // Curiosidad
  if (it.curiosidad) {
  const f = it.curiosidad, [emo, catName] = CAT[f.c] || ["💡", "Curiosidad"];
  $("#tab-curiosidad").innerHTML = `
    <span class="kicker">Curiosidad · ${catName}</span>
    <div class="emoji">${emo}</div>
    <h1>${esc(f.t)}</h1>
    ${story(f.h)}
    <div class="block q"><div class="lab">Para hacer juntos</div>${esc(f.p)}</div>
    ${extraBlock(f.x, level)}
    <div class="row">${doneBtn("curiosidad")}</div>`;
  } else $("#tab-curiosidad").innerHTML = emptyCard("curiosidades");

  current = it;
  updateStars();
  showTab(tab, false);
}
let current = null;

// Travesía del año de Aniol: de un cumpleaños al siguiente (365 días, o 366 si hay 29 de febrero)
const bdayIn = y => new Date(y, BIRTH[1] - 1, BIRTH[2]);
function drawVoyage(d, age){
  let last = bdayIn(d.getFullYear());
  if (dayNum(last) > dayNum(d)) last = bdayIn(d.getFullYear() - 1);
  const next = bdayIn(last.getFullYear() + 1);
  const total = dayNum(next) - dayNum(last), n = dayNum(d) - dayNum(last) + 1;
  $("#voyage-lab").innerHTML = n === 1
    ? `Día <b>1</b> de <b>${total}</b> · empieza el viaje de sus ${age} años`
    : `Día <b>${n}</b> de <b>${total}</b> · rumbo a sus ${age + 1} años`;
  const path = $("#ruta"), done = $("#ruta-hecha"), len = path.getTotalLength(), f = (n - 1) / (total - 1);
  const p = path.getPointAtLength(len * f);
  $("#barco").setAttribute("transform", `translate(${p.x} ${p.y})`);
  done.setAttribute("stroke-dasharray", `${len * f} ${len}`);
}

function updateStars(){
  const k = keyOf(viewDate());
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("seen", !!done[k]?.[b.dataset.tab]));
}

function showTab(name, scroll = true){
  tab = name;
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  ["cancion", "cuadro", "curiosidad"].forEach(t => { $("#tab-" + t).hidden = t !== name; });
  if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
}

// ───────── Imágenes de cuadros (Wikipedia, con caché) ─────────
const imgCache = store.get("imgs", {});
// Imagen: 1) artículo de Wikipedia de la obra (campo w); 2) búsqueda del archivo en Wikimedia Commons
// (campo c, o título + autor si no hay c). Se guarda en caché para no volver a buscar.
async function wikiImage(a){
  const key = a.w || a.c || a.t;
  if (imgCache[key]) return imgCache[key];
  const first = pages => Object.values(pages || {}).sort((x, y) => (x.index || 0) - (y.index || 0));
  let src = null;
  try {
    if (a.w) {
      const r = await fetch("https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=1400&pilicense=any&titles=" + encodeURIComponent(a.w)).then(r => r.json());
      src = first(r.query?.pages).find(p => p.thumbnail)?.thumbnail.source;
    }
    if (!src) {
      const q = (a.c || `${a.t} ${a.a}`) + " filetype:bitmap";
      const r = await fetch("https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url&iiurlwidth=1400&gsrsearch=" + encodeURIComponent(q)).then(r => r.json());
      src = first(r.query?.pages).find(p => p.imageinfo?.[0]?.thumburl)?.imageinfo[0].thumburl;
    }
  } catch { return null; }
  if (src) { imgCache[key] = src; store.set("imgs", imgCache); }
  return src;
}
async function loadArt(a){
  const src = await wikiImage(a);
  const fr = $("#frame");
  if (!fr || current?.cuadro !== a) return;
  if (!src) {
    fr.innerHTML = `<div class="loading">No he podido cargar la imagen ahora.<br><a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(a.t + " " + a.a)}" target="_blank" rel="noopener">Verla en Google Imágenes</a></div>`;
    return;
  }
  const img = new Image();
  img.alt = `${a.t}, de ${a.a}`;
  img.onload = () => { fr.innerHTML = ""; fr.appendChild(img); };
  img.onerror = () => { delete imgCache[a.w || a.c || a.t]; store.set("imgs", imgCache); fr.innerHTML = `<div class="loading">No he podido cargar la imagen.</div>`; };
  img.onclick = () => { const v = $("#viewer"); v.querySelector("img").src = src; v.querySelector("img").alt = img.alt; v.hidden = false; };
  img.src = src;
}

// ───────── Spotify ─────────
function openSpotify(q){
  const enc = encodeURIComponent(q);
  const web = `https://open.spotify.com/search/${enc}`;
  let fallback = setTimeout(() => { if (!document.hidden) window.open(web, "_blank"); }, 1500);
  document.addEventListener("visibilitychange", () => clearTimeout(fallback), { once: true });
  window.location.href = `spotify:search:${enc}`;
}

// ───────── Eventos ─────────
document.addEventListener("click", e => {
  const t = e.target.closest("button, .viewer");
  if (!t) return;
  if (t.classList.contains("tab")) return showTab(t.dataset.tab);
  if (t.id === "prev" && offset > minOffset()) { offset--; return render(); }
  if (t.id === "next" && offset < 0) { offset++; return render(); }
  if (t.dataset.spotify) return openSpotify(t.dataset.spotify);
  if (t.dataset.done) {
    const k = keyOf(viewDate()), kind = t.dataset.done;
    done[k] = done[k] || {};
    done[k][kind] = !done[k][kind];
    store.set("done", done);
    t.classList.toggle("is-done", done[k][kind]);
    t.textContent = done[k][kind] ? DONE_ON : DONE_OFF;
    return updateStars();
  }
  if (t.classList.contains("viewer") || t.classList.contains("close")) $("#viewer").hidden = true;
});

// Deslizar a los lados para cambiar de pestaña
let sx = null, sy = null;
const order = ["cancion", "cuadro", "curiosidad"];
$("#main").addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
$("#main").addEventListener("touchend", e => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  sx = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    const i = order.indexOf(tab) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < order.length) showTab(order[i]);
  }
}, { passive: true });

// Si la app se queda abierta y cambia el día, refrescar al volver
let lastDay = dayNum(today());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && dayNum(today()) !== lastDay) { lastDay = dayNum(today()); offset = 0; tab = "cancion"; render(); }
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

render();
})();
