// Datos de la liga para el navegador: liga.json (nombre, categoría FAB, equipo destacado por
// defecto) y los grupos reales de la temporada (season.json, que genera scripts/semilla.py
// a partir del calendario de Afición FAB).
const leer = ruta => fetch(ruta).then(r => r.ok ? r.json() : null).catch(() => null);
const [liga, season] = await Promise.all([leer('./liga.json'), leer('./season.json')]);
export const LIGA = liga || {};
/** Claves de grupo («UNICO», o «A», «B»… si la liga tiene varios). */
export const GRUPOS = Object.keys(season?.groups || {}); // orden de semilla.py: fase regular primero
export const NOMBRES_GRUPO = season?.groupNames || {};
/** true si la liga tiene un solo grupo: entonces no se muestran filtros ni etiquetas de grupo. */
export const UN_GRUPO = GRUPOS.length <= 1;
/** «Grupo único», «Grupo A»… */
export const nombreGrupo = g => NOMBRES_GRUPO[g] || 'Grupo ' + g;
/** « · grupo A» para añadir a un texto, o nada si solo hay un grupo. */
export const enGrupo = g => UN_GRUPO || !g ? '' : ' · ' + nombreGrupo(g).toLowerCase();
export const esGrupo = g => GRUPOS.includes(g);
