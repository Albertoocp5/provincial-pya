# 🏀 Provincial Córdoba · Peñarroya

Estadística avanzada del **Senior Provincial Masculino de la delegación de Córdoba** (Federación Andaluza de Baloncesto), temporada 2026/2027, con los datos oficiales de Afición FAB. Es la liga en la que juega el **CP Peñarroya-Pueblonuevo**, que sale destacado por defecto (cada usuario puede elegir otro equipo).

Publicada en https://albertoocp5.github.io/provincial-pya/.

Es el mismo proyecto que [n1-andalucia](https://github.com/Albertoocp5/n1-andalucia) (Primera Nacional N1), adaptado a la liga provincial.

## La liga

| | |
|---|---|
| Competición FAB | «CAMPEONATOS PROVINCIALES 26-27» · categoría Senior Masculino · Delegación de Córdoba |
| Formato | Fase regular, grupo único, 9 equipos a doble vuelta: 18 jornadas y 72 partidos (cada jornada descansa un equipo) |
| Equipos | CB Fernán Núñez, Ciudad de Córdoba, CD Maristas Córdoba, Come Pizza Montilla, **CP Peñarroya-Pueblonuevo**, Enchufe Solar UCAL Lucena, Petrovap Promesas Pozoblanco, San José Baloncesto Priego y UDB Encinarejo |

Todo lo que depende de la liga está en [`web-en-progreso/web/liga.json`](web-en-progreso/web/liga.json): nombre de la web, categoría, competición y delegación que se buscan en Afición FAB, el equipo destacado por defecto y el nombre del equipo ficticio de descanso («DESCANSA»). Los grupos, los equipos y el calendario **no están fijados en el código**: `scripts/semilla.py` los genera del calendario oficial en cada actualización.

La web se actualiza sola desde GitHub Actions: descarga el calendario, las actas y el jugada a jugada, recalcula la estadística y vuelve a publicar, también durante los partidos en directo.

## Qué ofrece

Al entrar se elige un modo, que se puede cambiar en cualquier momento desde el menú:

- **Aficionado**: resultados, directo, clasificación, líderes y tu equipo, de un vistazo.
- **Analista**: todas las métricas, quintetos, mapas de tiro, comparador, simulador y jugada a jugada.

| Página | Qué hay |
|---|---|
| Inicio (`index.html`) | Jornadas (con el equipo que descansa) y bloque «En directo». Cada partido tiene pestañas Resumen, Acta, Jugada a jugada y Avanzado, el mejor del partido (★ MVP, cuando ha terminado) y botón Compartir. El directo consulta Afición FAB desde el navegador |
| Clasificación (`clasificacion.html`) | Clasificación, racha y estadística de equipo |
| Líderes (`lideres.html`) | Líderes por estadística, en totales, por partido o por 40 minutos |
| Estadística avanzada (`avanzada.html`) | Pestañas Equipos, Jugadores, Quintetos, Mapas de tiro, Final apretado, Simulador y Glosario |
| Ficha de jugador (`jugador.html?id=`) | Percentiles frente a la liga (anotación, tiro real, creación, rebote, defensa, uso e impacto), impacto en pista, mapa de tiro, final apretado, partido a partido y jugadores parecidos |
| Ficha de equipo (`equipo.html?n=`) | Cuatro factores, ratings, plantilla, quintetos y proyección del simulador |
| Comparador (`comparar.html`) | Jugadores o equipos frente a frente |
| Laboratorio (`liga.html`) | Volumen y acierto de la liga, clasificación por jornada y pronósticos publicados |

Además:

- **Tu equipo**: por defecto el CP Peñarroya-Pueblonuevo. Al entrar (o con «☆ Hacer mi equipo» en cualquier ficha) se puede elegir otro equipo favorito, que queda destacado en toda la web y cuyo partido sale el primero en el directo. Se guarda en el navegador.
- **Métricas**: posesiones, OffRtg, DefRtg y Net, ritmo, eFG%, TS%, TOV%, ORB%, FT rate, AST%, USG%, +/- y ratings en pista, final apretado (últimos 5 minutos con ±5 puntos) y parciales de 8-0 o más. Todas las definiciones están en el Glosario y en explicaciones emergentes.
- **Simulador de clasificación**: ratings por diferencia de puntos, ajustados por rival y pista, y 10.000 simulaciones Monte Carlo de los partidos que quedan.
- **Mapas de tiro** con las coordenadas de Afición FAB pasadas a medidas FIBA.
- Escudos de los equipos, fotos de los jugadores y modo claro u oscuro.

## Cómo funciona

```
┌────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│ Afición FAB│───▶│  Recolector  │───▶│  Validación  │───▶│  Web local   │───▶│ Web estática │
│ (servidor  │    │ recolectar.py│    │ cargar-fab.py│    │ Worker en    │    │   docs/ en   │
│ federación)│    │   Python     │    │ avanzadas.py │    │ Node.js 22   │    │ GitHub Pages │
└────────────┘    └──────────────┘    └──────────────┘    └──────────────┘    └──────────────┘
```

0. **Configuración.** `web-en-progreso/web/liga.json` dice qué competición buscar en Afición FAB.
1. **Recolector, sin emulador.** `captura-app/recolectar.py` hace por internet las mismas consultas que la app de Afición FAB al servidor de la federación. Abre una sesión de invitado propia (se guarda en `captura-app/.sesion-fab.json`, nunca en el repositorio), pide el calendario y baja el acta y el jugada a jugada de los partidos nuevos, de los que cambian de marcador y de los que están en juego. Lo deja todo en `datos-fab-vivo/`.
2. **Semilla de la temporada.** `web-en-progreso/scripts/semilla.py` genera `web/season.json` (grupos, equipos, partidos con un identificador estable y descansos) a partir del calendario descargado.
3. **Validación e importación.** `web-en-progreso/scripts/cargar-fab.py` comprueba equipos, jornadas, marcadores y que los puntos cuadren, y carga calendario, actas y jugadas en la web. `scripts/avanzadas.py` calcula ratings, percentiles, quintetos, final apretado y mapas de tiro.
4. **Web local.** `web-en-progreso/dev/serve.mjs` ejecuta el Worker compilado (`server.mjs`, `fab.mjs`, `actas.mjs`) con un almacenamiento en disco y sirve la web en `http://localhost:8788`.
5. **Versión estática.** `web-en-progreso/dev/exportar.mjs` recorre la web local y guarda cada página, recurso y respuesta de la API como archivo en `docs/`, con un pequeño traductor que hace que la API funcione sin servidor.
6. **Actualización automática.** `.github/workflows/actualizar.yml` repite la cadena en los servidores de GitHub y sube los cambios de `datos-fab-vivo/` y `docs/`. Mientras haya partidos en juego, sigue publicando el directo cada ~5 minutos.

## Arranque rápido

```bash
# Requisitos: Python ≥ 3.10, Node.js ≥ 22 y curl. No hace falta instalar librerías.

cd web-en-progreso
node scripts/build.mjs                 # compila el Worker en dist/server/index.js
python3 scripts/semilla.py ../datos-fab-vivo   # grupos y partidos desde el calendario FAB
node dev/serve.mjs --seed              # terminal 1, http://localhost:8788

./actualizar.sh                        # terminal 2, desde la raíz: descarga, valida, carga y calcula
```

`--seed` reinicia el almacenamiento local (vacío al empezar la liga; `estado-web-publicada/` lo genera `semilla.py`); úsalo solo la primera vez. Después basta `node dev/serve.mjs`. La web local usa el puerto **8788** para poder tenerla abierta a la vez que la de N1 (8787).

`actualizar.sh` descarga los datos, regenera la semilla, arranca la web local si está parada, carga los datos, recalcula la estadística avanzada y regenera `docs/`. Deja un registro en `registros/`.

Para sacar los datos desde otra máquina, qué copiar y qué no, y cómo programar la actualización, sirve la guía de N1: [Como-sacar-datos-FAB-otra-maquina.pdf](https://github.com/Albertoocp5/n1-andalucia/blob/main/Como-sacar-datos-FAB-otra-maquina.pdf) (cambia el puerto a 8788).

## Estructura

```
captura-app/            Recolector de Afición FAB sin emulador
├── fab_api.py          Cliente del servicio FAB (sesión de invitado y key rotatoria)
├── recolectar.py       Descarga calendario, actas y jugada a jugada
└── hay_directo.py      Dice si hay partidos en juego (para seguir en directo)
datos-fab-vivo/         Datos actuales: calendario, partidos/ y medios/ (escudos y fotos)
docs/                   Web estática publicada en GitHub Pages (se genera, no se edita a mano)
estado-web-publicada/   Estado inicial para sembrar la web local (lo genera semilla.py)
web-en-progreso/        La web actual
├── web/                Páginas, estilos y JavaScript del navegador; liga.json y config.js
├── server.mjs, fab.mjs, actas.mjs   Worker: API, importación de datos y actas
├── scripts/            semilla.py, build.mjs, cargar-fab.py, avanzadas.py, importar-fab.py
└── dev/                serve.mjs, exportar.mjs, bucket.mjs, simular-directo.py
.github/workflows/      actualizar.yml, la actualización automática
actualizar.sh           Actualización completa en una sola orden
```

## Documentación

| Documento | Para qué |
|---|---|
| [`web-en-progreso/web/liga.json`](web-en-progreso/web/liga.json) | Qué liga se sigue y qué equipo sale destacado por defecto |
| [n1-andalucia](https://github.com/Albertoocp5/n1-andalucia) | Proyecto original (Primera Nacional N1), con su documentación de traspaso |
| Pestaña Glosario de `avanzada.html` | Definición de cada métrica |

## Comandos

```bash
./actualizar.sh                                          # actualización completa
cd web-en-progreso && python3 scripts/semilla.py ../datos-fab-vivo   # regenera grupos, equipos y partidos
python3 captura-app/recolectar.py datos-fab-vivo --todo  # vuelve a descargar todos los partidos terminados
cd web-en-progreso && python3 scripts/cargar-fab.py ../datos-fab-vivo   # solo valida, sin cargar
cd web-en-progreso && node dev/exportar.mjs ../docs      # regenera la web estática
python3 web-en-progreso/dev/simular-directo.py <id-partido>   # simula un directo contra la web local
```

## Actualización automática

`.github/workflows/actualizar.yml` se ejecuta (hora de Madrid, invierno):

- los lunes a las 08:00;
- viernes, sábado y domingo, cada media hora de 11:00 a 23:00;
- de lunes a jueves, cada media hora de 18:00 a 22:00;
- al subir cambios de código a `main` (no de datos, `docs/`, la semilla ni `.md`);
- a mano, desde Actions → «Run workflow».

Si hay partidos en juego, la ejecución se queda en marcha y publica el directo cada ~5 minutos, hasta unas 5 horas. La sesión de invitado de Afición FAB se conserva en la caché de Actions. GitHub Pages publica la rama `main`, carpeta `/docs`.

## Tecnologías

- **Python 3** (solo biblioteca estándar): recolector, validación y estadística avanzada.
- **Node.js 22**: Worker con la API, servidor local y exportación estática.
- **HTML, CSS y JavaScript** sin frameworks en el navegador.
- **GitHub Actions** para la actualización y **GitHub Pages** para la publicación.

## Autor

[Albertoocp5](https://github.com/Albertoocp5)
