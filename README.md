# Aniol descubre

Webapp para iPhone, **para papá**: cada día una chuleta con **una canción**, **un cuadro** y **una curiosidad** para contarle a Aniol. Él no usa la app: la usas tú como apoyo para la conversación.

## Publicarla en GitHub Pages (una sola vez)

1. En GitHub, crea un repositorio nuevo (por ejemplo `aniol-descubre`), público.
2. Sube **todo el contenido de esta carpeta** (incluido el archivo oculto `.nojekyll`). Desde la web: *Add file → Upload files* y arrastra los archivos y las carpetas `data`, `fonts`, `icons` y `tools`.
3. En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
4. Al minuto tendrás la dirección: `https://TU-USUARIO.github.io/aniol-descubre/`.
5. En el iPhone ábrela en **Safari → botón Compartir → Añadir a pantalla de inicio**.

Cada ficha tiene: **Cuéntale** (la historia, escrita para que se la puedas leer o contar tal cual), **Pregúntale**, un dato extra y, en las curiosidades, algo **para hacer juntos**. Con "Ya se lo he contado" llevas la cuenta.

## Cómo funciona: un calendario que no se repite nunca

- El calendario empieza el **11 de diciembre de 2026** (`inicio` en `config.js`). El día 1 muestra la ficha 1, el día 2 la ficha 2… **Ninguna ficha sale dos veces.**
- Todo el contenido va dentro de la app (carpeta `data`). No depende de ningún servicio externo, salvo Wikipedia para las imágenes y Spotify para escuchar.
- **La edad de Aniol** se calcula sola (`nacimiento` en `config.js`) y cambia cómo se muestran las fichas:
  - Hasta 6 años: qué contarle, qué preguntarle y un dato para ti por si tira del hilo.
  - 7–8 años: añade el año de cada obra y el dato pasa a ser "cuéntale también".
  - 9 años o más: además, enlaces para investigar (Wikipedia, YouTube).
- El 29 de marzo sale una felicitación de cumpleaños.
- **Monedas, mapa y medallas**:
  - Cada cosa que marcas como contada vale 1 moneda de oro, y cada película vista, 3.
  - Arriba a la derecha está el contador. Si lo pulsas, se abre el **mapa de tesoros**: 20 destinos (Playa de las Conchas, Isla de la Música, Ciudad Perdida… hasta El Gran Tesoro de Aniol, con 5.000 monedas), la racha de días seguidos y 16 medallas.
  - Cuando llegas a un destino nuevo o ganas una medalla, sale un aviso.
  - Todo se calcula con las marcas de «contado» que guarda el iPhone.
- **Cine en casa**: los fines de semana y los festivos nacionales aparece una cuarta pestaña, **Cine**, con una película de culto para ver con Aniol, adecuada a su edad: cartel, qué contarle antes, en qué fijarse, de qué hablar después, un dato de cinéfilo y, si hace falta, un aviso («Ojo, papá»). La película es la misma el sábado y el domingo; cada festivo entre semana (Navidad, Reyes, Viernes Santo…) tiene la suya. Botones para buscar dónde verla (JustWatch) y su ficha en FilmAffinity.
- Arriba, una ruta del tesoro marca en qué día va el año de Aniol (de un cumpleaños al siguiente: 365 días, o 366 si hay 29 de febrero). La X es su próximo cumpleaños.
- Estética de mapa del tesoro. Las fuentes (IM Fell English y Alegreya, licencia OFL) van dentro de la carpeta `fonts`, así que se ven bien también sin conexión.
- Funciona sin conexión una vez abierta.

## Contenido y tandas

El contenido va en **tandas**, una por archivo. Cada tanda nueva se pone **al final** del calendario: lo que ya ha salido no cambia.

| Año | Tandas | Canciones | Cuadros | Curiosidades |
|---|---|---|---|---|
| 1 (dic-2026 → dic-2027) | 1 y 2 | 451 | 367 | 399 |
| 2 (dic-2027 → dic-2028) | 3 y 4 | 290 | 364 | 343 |
| 3 (dic-2028 → dic-2029) | canciones 4 · cuadros 5 y 6 · curiosidades 5 y 6 | 355 | 365 | 354 |
| 4 (dic-2029 → dic-2030) | canciones 5 · cuadros 7 y 8 · curiosidades 7 y 8 | 365 | 365 | 365 |
| 5 (dic-2030 → dic-2031) | canciones 6 · cuadros 9 y 10 · curiosidades 9 y 10 | 365 | 365 | 365 |
| **Total** | | **1.826** (hasta 10-dic-2031) | **1.826** (hasta 10-dic-2031) | **1.826** (hasta 10-dic-2031) |

Cine en casa: `data/peliculas-1.js` a `peliculas-5.js`, una por año (60, 61, 60, 59 y 59 películas): **299 películas**, hasta el 8-dic-2031. Van en orden, sin barajar, para que las de Navidad caigan en Navidad.

Desde el año 3, las tres listas terminan el mismo día. `tools/reserva/` está vacía: las canciones sobrantes del año 3 se usaron en el año 4.

**Objetivo cumplido: 5 años** (1.826 fichas de cada tipo, del 11-dic-2026 al 10-dic-2031). Los años bisiestos están contados: el calendario va día a día, así que el 29 de febrero de 2028 tiene su ficha como cualquier otro día. Para seguir más allá, basta con añadir tandas nuevas.

Reglas para añadir una tanda:
1. Crear un archivo nuevo, por ejemplo `data/cuadros-3.js`, con `addChunk("cuadros", "cuadros-3", [ … ]);`
2. Añadir su línea `<script>` en `index.html`, **debajo** de las demás de su tipo.
3. **No editar ni reordenar** una tanda que ya esté publicada (cambiaría días ya vistos).
4. Comprobar con `node tools/comprobar.js`: avisa de duplicados y dice hasta qué fecha llega cada calendario.

Las imágenes de los cuadros se cargan desde Wikipedia con el campo `w` (título del artículo en inglés). Si no hay artículo propio de la obra, se usa el campo `c`, una búsqueda en Wikimedia Commons; y si nada funciona, la app busca la obra por título y autor en Commons. El botón de Spotify abre la búsqueda de la canción en la app de Spotify.
