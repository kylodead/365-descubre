// ─────────────────────────────────────────────
//  CONFIGURACIÓN
// ─────────────────────────────────────────────
window.CONFIG = {
  nombre: "Aniol",
  // Fecha de nacimiento (AAAA-MM-DD). La edad y el nivel de los textos se calculan solos.
  nacimiento: "2021-03-29",
  // Primer día del calendario. A partir de aquí, cada día tiene su ficha fija y nunca se repite.
  // No lo cambies una vez empezado: movería todo el calendario.
  inicio: "2026-12-11",
  // Cuántos días hacia atrás se pueden repasar con las flechas
  diasAtras: 30
};

// Las fichas van en tandas (archivos de /data). Cada tanda nueva se añade AL FINAL del calendario,
// así lo que ya ha salido no cambia nunca. No se edita ni se reordena una tanda ya publicada.
window.DATA = { canciones: [], cuadros: [], curiosidades: [], peliculas: [] };
window.addChunk = (tipo, id, items) => window.DATA[tipo].push({ id, items });
