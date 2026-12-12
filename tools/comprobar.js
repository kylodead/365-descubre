// Comprueba el contenido: campos, duplicados y hasta qué fecha llega el calendario.
// Uso: node tools/comprobar.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const ctx = { window: {} }; ctx.window.window = ctx.window; vm.createContext(ctx);
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => f !== "app.js");
for (const f of scripts) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8").replace(/\bwindow\./g, "window.").replace(/^addChunk/mg, "window.addChunk"), ctx, { filename: f });
const C = ctx.window.CONFIG, D = ctx.window.DATA;
const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\(.*?\)/g, "").replace(/^(el|la|los|las|the|un|una)\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();
const REQ = { canciones: ["t","a","y","g","h","x","p"], cuadros: ["t","a","y","h","b","x","p"], curiosidades: ["c","t","h","x","p"], peliculas: ["t","d","y","w","h","b","x","p"] };
const KEY = { canciones: s => norm(s.t) + "|" + norm(s.a), cuadros: s => String(s.w || ('c:' + s.c)).toLowerCase().trim(), curiosidades: s => norm(s.t), peliculas: s => (norm(s.o || "") || norm(s.t)) + "|" + s.y };
let errores = 0;
const [y, m, d] = C.inicio.split("-").map(Number), start = new Date(Date.UTC(y, m - 1, d));
const fecha = n => new Date(start.getTime() + (n - 1) * 864e5).toISOString().slice(0, 10);
for (const tipo of Object.keys(REQ)) {
  const seen = new Map(), all = D[tipo].flatMap(ch => ch.items.map(it => [ch.id, it]));
  const ids = new Set();
  for (const ch of D[tipo]) { if (ids.has(ch.id)) { console.log(`✗ tanda repetida ${ch.id}`); errores++; } ids.add(ch.id); }
  for (const [id, it] of all) {
    if (tipo === "cuadros" && !it.w && !it.c) { console.log(`✗ cuadro sin imagen (w o c): "${it.t}"`); errores++; }
    for (const k of REQ[tipo]) if (!it[k]) { console.log(`✗ ${tipo} ${id} "${it.t}": falta ${k}`); errores++; }
    const k = KEY[tipo](it);
    if (seen.has(k)) { console.log(`✗ ${tipo} duplicado: "${it.t}" (${id}) = "${seen.get(k).t}"`); errores++; }
    else seen.set(k, it);
    if (tipo === "cuadros") { const k2 = "t:" + norm(it.t) + "|" + norm(it.a); if (seen.has(k2)) { console.log(`✗ cuadro duplicado por título: "${it.t}"`); errores++; } seen.set(k2, it); }
  }
  let dias = all.length;
  if (tipo === "canciones") {
    const g = ["clasica","historica","indie"].map(x => all.filter(([, s]) => s.g === x).length);
    console.log(`  canciones por género: clásica ${g[0]} · pop/rock ${g[1]} · indie ${g[2]}`);
  }
  if (tipo === "peliculas") {
    // Cine: una sesión por fin de semana (sábado) y por cada festivo nacional entre semana
    const easter = y => { const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451); return Date.UTC(y,Math.floor((h+l-7*m+114)/31)-1,((h+l-7*m+114)%31)+1); };
    const FIX = ["1-1","1-6","5-1","8-15","10-12","11-1","12-6","12-8","12-25"];
    const hol = t => FIX.includes(`${t.getUTCMonth()+1}-${t.getUTCDate()}`) || +t === easter(t.getUTCFullYear()) - 2*864e5;
    let t = new Date(start), n = 0, last = null;
    while (n < all.length) { const w = t.getUTCDay(); if (w === 6 || (w === 0 && +t === +start) || (w >= 1 && w <= 5 && hol(t))) { n++; last = new Date(t); } t = new Date(+t + 864e5); }
    const fin = last.getUTCDay() === 6 ? new Date(+last + 864e5) : last;
    console.log(`peliculas: ${all.length} películas → cubre hasta el ${fin.toISOString().slice(0, 10)}`);
  } else console.log(`${tipo}: ${all.length} fichas → cubre hasta el ${fecha(dias)}`);
}
console.log(errores ? `\n${errores} problema(s)` : "\nTodo correcto: sin duplicados.");
process.exit(errores ? 1 : 0);
