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

// ───────── Cine en casa: fines de semana y festivos nacionales ─────────
// Una película por fin de semana (la misma sábado y domingo) y otra por cada festivo nacional entre semana.
// Las películas van en el orden en que están escritas (no se barajan): así las de Navidad caen en Navidad.
const CINE = (window.DATA.peliculas || []).flatMap(ch => ch.items);
function easter(y){ // Domingo de Pascua (algoritmo de Butcher)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
const FIXED_HOL = { "1-1": "Año Nuevo", "1-6": "Reyes", "5-1": "Día del Trabajo", "8-15": "La Asunción", "10-12": "Fiesta Nacional",
  "11-1": "Todos los Santos", "12-6": "Día de la Constitución", "12-8": "La Inmaculada", "12-25": "Navidad" };
function holidayName(d){
  const f = FIXED_HOL[`${d.getMonth() + 1}-${d.getDate()}`];
  if (f) return f;
  return dayNum(d) === dayNum(easter(d.getFullYear())) - 2 ? "Viernes Santo" : null;
}
const isWeekend = d => d.getDay() === 0 || d.getDay() === 6;
// Día en que empieza la «sesión» de cine que toca ese día (el sábado si es fin de semana), o null si no hay cine
function cineStart(d){
  if (d.getDay() === 6) return d;
  if (d.getDay() === 0) { const sat = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1); return dayNum(sat) < dayNum(START) ? d : sat; }
  return holidayName(d) ? d : null;
}
function cineFor(d){
  const s = cineStart(d);
  if (!s || dayNum(s) < dayNum(START)) return null;
  let n = 0;
  for (let t = new Date(START); dayNum(t) < dayNum(s); t.setDate(t.getDate() + 1)) {
    const w = t.getDay();
    if (w === 6 || (w === 0 && dayNum(t) === dayNum(START)) || (w >= 1 && w <= 5 && holidayName(t))) n++;
  }
  return { key: keyOf(s), film: CINE[n], fest: !isWeekend(s) ? holidayName(s) : (holidayName(d) || null) };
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
const doneKey = kind => kind === "cine" ? (cineFor(viewDate())?.key || keyOf(viewDate())) : keyOf(viewDate());
const doneText = (kind, on) => kind === "cine" ? (on ? "✗ ¡Vista! Tesoro marcado" : "Ya la hemos visto") : (on ? DONE_ON : DONE_OFF);
function doneBtn(kind){
  const is = done[doneKey(kind)]?.[kind];
  return `<button class="btn ${is ? "is-done" : ""} done" data-done="${kind}">${doneText(kind, is)}</button>`;
}
const DONE_ON = "✗ ¡Contado! Tesoro marcado", DONE_OFF = "Ya se lo he contado";
const story = txt => `<div class="lab tell">Cuéntale</div><p class="story">${esc(txt)}</p>`;

const emptyCard = k => `<p class="story">No hay ${k} para este día: el calendario se ha terminado. Hay que añadir una tanda nueva en la carpeta <b>data</b>.</p>`;
const minOffset = () => -Math.min(C.diasAtras, Math.max(0, calIndex(today())));

// ───────── Render ─────────
function render(){
  const d = viewDate(), age = ageOn(d), level = levelFor(age), it = itemsFor(d), cine = cineFor(d);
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

  // Cine en casa
  const cineTab = document.querySelector('.tab[data-tab="cine"]');
  cineTab.hidden = !cine;
  document.querySelector(".tabs").classList.toggle("four", !!cine);
  if (cine) {
    const m = cine.film;
    if (m) {
      const dur = m.min ? ` · ${Math.floor(m.min / 60) ? Math.floor(m.min / 60) + " h " : ""}${m.min % 60 ? (m.min % 60) + " min" : ""}` : "";
      const q = encodeURIComponent(m.t);
      $("#tab-cine").innerHTML = `
    <span class="kicker">Cine en casa · ${cine.fest ? "Festivo: " + esc(cine.fest) : "Fin de semana"}</span>
    <h1>${esc(m.t)}</h1>
    ${m.o && m.o !== m.t ? `<div class="orig">${esc(m.o)}</div>` : ""}
    <div class="who">${esc(m.d)} · ${m.y}${dur}</div>
    <div class="poster"><div class="frame-in" id="poster"><div class="loading">Buscando el cartel…</div></div></div>
    <div class="lab tell">Cuéntale antes de verla</div><p class="story">${esc(m.h)}</p>
    ${m.ojo ? `<div class="block ojo"><div class="lab">Ojo, papá</div>${esc(m.ojo)}</div>` : ""}
    ${m.b ? `<div class="block find"><div class="lab">Fijaos en…</div>${esc(m.b)}</div>` : ""}
    <div class="block q"><div class="lab">Para hablar después</div>${esc(m.p)}</div>
    ${m.x ? `<div class="block extra"><div class="lab">Dato de cinéfilo</div>${esc(m.x)}</div>` : ""}
    <div class="row">
      <a class="btn ghost" href="https://www.justwatch.com/es/buscar?q=${q}" target="_blank" rel="noopener">Dónde verla</a>
      <a class="btn ghost" href="https://www.filmaffinity.com/es/search.php?stext=${q}" target="_blank" rel="noopener">FilmAffinity</a>
    </div>
    <div class="row">${doneBtn("cine")}</div>`;
      loadPoster(m);
    } else $("#tab-cine").innerHTML = emptyCard("películas");
  } else if (tab === "cine") tab = "cancion";

  current = it; currentFilm = cine?.film || null;
  updateStars(); updateCofre();
  showTab(tab, false);
}
let current = null, currentFilm = null;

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
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("seen", !!done[doneKey(b.dataset.tab)]?.[b.dataset.tab]));
}

function showTab(name, scroll = true){
  tab = name;
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  ["cancion", "cuadro", "curiosidad", "cine"].forEach(t => { $("#tab-" + t).hidden = t !== name; });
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

// ───────── Carteles de las películas (Wikipedia, con caché) ─────────
async function filmPoster(m){
  const key = "film:" + (m.w || m.t);
  if (imgCache[key]) return imgCache[key];
  const API = "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=800&pilicense=any";
  const pick = r => Object.values(r.query?.pages || {}).sort((x, y) => (x.index || 0) - (y.index || 0)).find(p => p.thumbnail)?.thumbnail.source;
  let src = null;
  try {
    if (m.w) src = pick(await fetch(API + "&titles=" + encodeURIComponent(m.w)).then(r => r.json()));
    if (!src) src = pick(await fetch(API + "&generator=search&gsrlimit=3&gsrsearch=" + encodeURIComponent(`${m.o || m.t} ${m.y} film`)).then(r => r.json()));
  } catch { return null; }
  if (src) { imgCache[key] = src; store.set("imgs", imgCache); }
  return src;
}
async function loadPoster(m){
  const src = await filmPoster(m);
  const fr = $("#poster");
  if (!fr || currentFilm !== m) return;
  if (!src) {
    fr.innerHTML = `<div class="loading">No he podido cargar el cartel ahora.<br><a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(m.t + " " + m.y + " cartel")}" target="_blank" rel="noopener">Verlo en Google Imágenes</a></div>`;
    return;
  }
  const img = new Image();
  img.alt = `Cartel de ${m.t}`;
  img.onload = () => { fr.innerHTML = ""; fr.appendChild(img); };
  img.onerror = () => { delete imgCache["film:" + (m.w || m.t)]; store.set("imgs", imgCache); fr.innerHTML = `<div class="loading">No he podido cargar el cartel.</div>`; };
  img.onclick = () => { const v = $("#viewer"); v.querySelector("img").src = src; v.querySelector("img").alt = img.alt; v.hidden = false; };
  img.src = src;
}

// ───────── Tesoros: monedas, mapa de hitos y medallas ─────────
// Cada cosa contada = 1 moneda de oro. Cada película vista = 3 monedas.
const HITOS = [
  [0, "Puerto de partida", "Aquí empieza el viaje."],
  [10, "Playa de las Conchas", "Las primeras diez monedas."],
  [25, "Faro del Primer Destello", "Ya se ve la luz del faro."],
  [50, "Cueva del Eco", "Cincuenta historias contadas."],
  [75, "Bahía de las Ballenas", "Las ballenas os saludan."],
  [100, "Isla de la Música", "¡Cien monedas!"],
  [150, "Bosque de los Pinceles", "Los árboles pintan solos."],
  [200, "Volcán de las Curiosidades", "Del volcán salen preguntas."],
  [300, "Cine del Acantilado", "Una pantalla frente al mar."],
  [400, "Puente de las Lianas", "Cruzando la selva."],
  [500, "Mar de los Sargazos", "El mar sin costas."],
  [650, "Montaña del Cóndor", "Desde aquí se ve todo el mapa."],
  [800, "Desierto de las Arenas que Cantan", "La arena suena bajo los pies."],
  [1000, "Ciudad Perdida", "¡Mil monedas de oro!"],
  [1250, "Glaciar Azul", "Hielo de mil años."],
  [1500, "Templo de la Luna", "Escrito en piedra: aquí estuvo Aniol."],
  [2000, "Archipiélago de las Estrellas", "Dos mil historias compartidas."],
  [2500, "Isla del Dragón", "El dragón custodia el camino."],
  [3000, "Barco Fantasma", "Tres mil: ya sois leyenda."],
  [4000, "Montaña de Cristal", "Casi al final del mapa."],
  [5000, "El Gran Tesoro de Aniol", "Cinco mil monedas: el tesoro sois vosotros."]
];
const MEDALLAS = [
  ["⚓", "Leva anclas", "Primera cosa contada", s => s.total >= 1],
  ["🗓️", "Semana de marinero", "7 días seguidos", s => s.mejorRacha >= 7],
  ["🧭", "Mes de navegante", "30 días seguidos", s => s.mejorRacha >= 30],
  ["🏝️", "Cien días en el mar", "100 días seguidos", s => s.mejorRacha >= 100],
  ["⭐", "Día perfecto", "Canción, cuadro y curiosidad el mismo día", s => s.perfectos >= 1],
  ["🌟", "Diez días perfectos", "10 días con las tres cosas", s => s.perfectos >= 10],
  ["🎵", "Oído fino", "50 canciones", s => s.c.cancion >= 50],
  ["🎻", "Director de orquesta", "250 canciones", s => s.c.cancion >= 250],
  ["🖼️", "Ojo de pintor", "50 cuadros", s => s.c.cuadro >= 50],
  ["🏛️", "Conservador del Prado", "250 cuadros", s => s.c.cuadro >= 250],
  ["🔭", "Pequeño sabio", "50 curiosidades", s => s.c.curiosidad >= 50],
  ["📚", "Enciclopedia andante", "250 curiosidades", s => s.c.curiosidad >= 250],
  ["🍿", "Palomitas", "10 películas vistas", s => s.c.cine >= 10],
  ["🎬", "Cinéfilo", "50 películas vistas", s => s.c.cine >= 50],
  ["🎞️", "Filmoteca", "150 películas vistas", s => s.c.cine >= 150],
  ["🎂", "Tesoro de cumpleaños", "Contar algo un 29 de marzo", s => s.cumple]
];
function stats(){
  const c = { cancion: 0, cuadro: 0, curiosidad: 0, cine: 0 }, dias = new Set();
  let perfectos = 0, cumple = false;
  for (const [k, v] of Object.entries(done)) {
    let any = false;
    for (const kind in c) if (v?.[kind]) { c[kind]++; any = true; }
    if (any) { dias.add(k); if (k.endsWith(`-${String(BIRTH[1]).padStart(2,"0")}-${String(BIRTH[2]).padStart(2,"0")}`)) cumple = true; }
    if (v?.cancion && v?.cuadro && v?.curiosidad) perfectos++;
  }
  const total = c.cancion + c.cuadro + c.curiosidad + c.cine, oro = c.cancion + c.cuadro + c.curiosidad + 3 * c.cine;
  // Rachas: días seguidos con algo contado
  const nums = [...dias].map(k => { const [y, m, d] = k.split("-").map(Number); return dayNum(new Date(y, m - 1, d)); }).sort((a, b) => a - b);
  let mejorRacha = 0, run = 0;
  nums.forEach((n, i) => { run = i && n === nums[i - 1] + 1 ? run + 1 : 1; mejorRacha = Math.max(mejorRacha, run); });
  const set = new Set(nums); let t = dayNum(today()); if (!set.has(t)) t--;
  let racha = 0; while (set.has(t)) { racha++; t--; }
  return { c, total, oro, perfectos, cumple, racha, mejorRacha };
}
const hitoIdx = oro => HITOS.reduce((i, h, j) => oro >= h[0] ? j : i, 0);
function updateCofre(){ $("#cofre-n").textContent = stats().oro; }
function renderMapa(){
  const s = stats(), cur = hitoIdx(s.oro), next = HITOS[cur + 1];
  const pct = next ? Math.round(100 * (s.oro - HITOS[cur][0]) / (next[0] - HITOS[cur][0])) : 100;
  $("#mapa-body").innerHTML = `
    <div class="eyebrow">El mapa de ${esc(C.nombre)}</div>
    <h1 class="mapa-t">${s.oro} monedas de oro</h1>
    <div class="mapa-stats">
      <div><b>${s.c.cancion}</b>canciones</div><div><b>${s.c.cuadro}</b>cuadros</div>
      <div><b>${s.c.curiosidad}</b>curiosidades</div><div><b>${s.c.cine}</b>películas</div>
    </div>
    <div class="racha">Racha: <b>${s.racha}</b> ${s.racha === 1 ? "día" : "días"} seguidos · Mejor racha: <b>${s.mejorRacha}</b></div>
    ${next ? `<div class="prox">Próximo destino: <b>${next[1]}</b> · faltan ${next[0] - s.oro} monedas<div class="barra"><i style="width:${pct}%"></i></div></div>` : `<div class="prox"><b>¡Habéis llegado al Gran Tesoro!</b></div>`}
    <div class="ruta">${HITOS.map((h, i) => `
      <div class="hito ${i <= cur ? "ok" : i === cur + 1 ? "next" : ""} ${i % 2 ? "der" : "izq"}">
        <span class="pin">${i <= cur ? "" : i === cur + 1 ? "?" : ""}</span>
        <div><b>${h[1]}</b><small>${h[0]} monedas · ${i <= cur ? h[2] : i === cur + 1 ? "Rumbo aquí" : "Por descubrir"}</small></div>
      </div>`).join("")}
    </div>
    <h2 class="med-t">Medallas</h2>
    <div class="medallas">${MEDALLAS.map(m => { const ok = m[3](s); return `<div class="medalla ${ok ? "ok" : ""}"><span>${m[0]}</span><b>${m[1]}</b><small>${m[2]}</small></div>`; }).join("")}</div>
    <p class="mapa-nota">Cada cosa que le cuentas es una moneda de oro, y cada película que veis juntos, tres.</p>`;
}
let toastT = null;
function toast(msg){
  const t = $("#toast"); t.innerHTML = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3800);
}
function premios(antes, despues){
  const h0 = hitoIdx(antes.oro), h1 = hitoIdx(despues.oro);
  if (h1 > h0) return toast(`<b>¡Nuevo destino!</b> Habéis llegado a ${HITOS[h1][1]}`);
  const m = MEDALLAS.find(m => !m[3](antes) && m[3](despues));
  if (m) return toast(`<b>${m[0]} ¡Nueva medalla!</b> ${m[1]}`);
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
  if (t.id === "cofre") { renderMapa(); $("#mapa").hidden = false; return; }
  if (t.id === "mapa-close") { $("#mapa").hidden = true; return; }
  if (t.dataset.done) {
    const antes = stats();
    const kind = t.dataset.done, k = doneKey(kind);
    done[k] = done[k] || {};
    done[k][kind] = !done[k][kind];
    store.set("done", done);
    t.classList.toggle("is-done", done[k][kind]);
    t.textContent = doneText(kind, done[k][kind]);
    updateStars(); updateCofre();
    if (done[k][kind]) premios(antes, stats());
    return;
  }
  if (t.classList.contains("viewer") || t.classList.contains("close")) $("#viewer").hidden = true;
});

// Deslizar a los lados para cambiar de pestaña
let sx = null, sy = null;
const order = () => [...document.querySelectorAll(".tab")].filter(b => !b.hidden).map(b => b.dataset.tab);
$("#main").addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
$("#main").addEventListener("touchend", e => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  sx = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    const o = order(), i = o.indexOf(tab) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < o.length) showTab(o[i]);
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
