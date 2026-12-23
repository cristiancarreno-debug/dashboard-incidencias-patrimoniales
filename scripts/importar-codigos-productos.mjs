/**
 * Genera `scripts/data/productos-codigos.json` (mapas `productos` y `ramos`) a partir del CSV de la hoja de productos.
 * Uso: node scripts/importar-codigos-productos.mjs [<hoja.csv>] [<equivalencias.json>] [--salida <archivo>]
 * Por defecto lee `scripts/data/productos-hoja.csv` (codigo_producto,codigo_seccion,nombre_producto,seccion) y
 * `scripts/data/equivalencias-productos.json` ({ "productos": { "<producto>": [códigos] }, "ramos": { ... } }).
 * Las filas inválidas, los códigos de la tabla que no existen en la hoja y los conflictos se informan y NO se escriben;
 * con cualquiera de ellos el proceso termina con código 2 sin tocar el archivo. Los códigos de la hoja sin producto
 * (sin mapeo) solo se listan. La lógica pura está en codigos-productos.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { construirMapaCodigos, parsearCsv } from './codigos-productos.mjs';
const RUTA_HOJA = new URL('./data/productos-hoja.csv', import.meta.url);
const RUTA_EQUIVALENCIAS = new URL('./data/equivalencias-productos.json', import.meta.url);
const RUTA_MAPA = new URL('./data/productos-codigos.json', import.meta.url);
/**
 * Ordena un mapa por código numérico.
 * @param {Record<string,string>} mapa Mapa código → producto.
 * @returns {Record<string,string>} Mapa ordenado.
 */
const ordenar = mapa => Object.fromEntries(Object.entries(mapa).sort(([a], [b]) => Number(a) - Number(b)));
/**
 * Ejecuta la importación según los argumentos de línea de comandos.
 * @param {string[]} argv Argumentos (sin node ni el script).
 * @returns {number} Código de salida.
 */
function ejecutar(argv) {
  const iSalida = argv.indexOf('--salida');
  const salida = iSalida >= 0 ? argv[iSalida + 1] : RUTA_MAPA;
  const posicionales = argv.filter((a, i) => !a.startsWith('--') && i !== iSalida + 1);
  const [rutaHoja = RUTA_HOJA, rutaEquivalencias = RUTA_EQUIVALENCIAS] = posicionales;
  const r = construirMapaCodigos(parsearCsv(readFileSync(rutaHoja, 'utf8')), JSON.parse(readFileSync(rutaEquivalencias, 'utf8')));
  for (const f of r.invalidas) console.error(`Fila inválida: ${JSON.stringify(f)}`);
  for (const d of r.desconocidos) console.error(`Código ${d.codigo} (${d.mapa}) de la tabla no existe en la hoja`);
  for (const c of r.conflictos) console.error(`Conflicto en ${c.mapa} ${c.codigo}: ${c.productos.join(' vs ')}`);
  if (r.invalidas.length || r.desconocidos.length || r.conflictos.length) return 2;
  writeFileSync(salida, `${JSON.stringify({ productos: ordenar(r.mapas.productos), ramos: ordenar(r.mapas.ramos) }, null, 2)}\n`);
  console.log(`✅ ${Object.keys(r.mapas.productos).length} códigos de producto y ${Object.keys(r.mapas.ramos).length} de ramo escritos en ${salida}`);
  console.log(`Sin mapeo (no asignan producto) — productos: ${r.sinMapeo.productos.join(', ')}; ramos: ${r.sinMapeo.ramos.join(', ')}`);
  return 0;
}
process.exitCode = ejecutar(process.argv.slice(2));
