/**
 * Códigos de producto/ramo de la póliza → producto del dashboard (módulo ESM puro salvo la lectura del JSON de datos).
 * Hay DOS mapas en `scripts/data/productos-codigos.json`: `productos` (COD_PRODUCTO) y `ramos` (COD_SECC), cada uno
 * `{ "<codigo>": "<producto del dashboard>" }`. Los regenera `scripts/importar-codigos-productos.mjs` a partir del CSV de la
 * hoja de productos (`scripts/data/productos-hoja.csv`) y la tabla `scripts/data/equivalencias-productos.json`.
 * Los códigos sin equivalencia no están en el mapa (no asignan producto). Pruebas en codigos-productos.test.mjs.
 *
 * Valor especial "excluir": el código es de un producto fuera de Patrimoniales; el fallback lo trata como el producto
 * excluido ('Vida'), que `fetch-jira-data.mjs` descarta.
 */
import { readFileSync } from 'node:fs';
/** Productos del dashboard que un código puede tomar. */
export const PRODUCTOS_DASHBOARD = Object.freeze([
  'Autos', 'SOAT', 'Hogar', 'Cuotas al día', 'Obra al día', 'Zonas comunes', 'Decenal', 'Maquinaria', 'Pymes',
  'Cumplimiento', 'Agro', 'Transporte', 'All Risk', 'Equipo Electrónico', 'Arrendamiento',
]);
/** Marca de la tabla de equivalencias y del mapa para productos que no son de Patrimoniales. */
export const MARCA_EXCLUIR = 'excluir';
/** Producto con el que el fallback devuelve un código marcado "excluir" (el que ya se descarta aguas abajo). */
export const PRODUCTO_EXCLUIDO = 'Vida';
/**
 * Valida un mapa código → producto: códigos numéricos y productos del dashboard o "excluir".
 * @param {Record<string,string>} mapa Mapa de códigos.
 * @returns {Record<string,string>} El mismo mapa si es válido.
 * @throws {Error} Si hay un código no numérico o un producto desconocido.
 */
export function validarMapaCodigos(mapa) {
  for (const [codigo, producto] of Object.entries(mapa)) {
    if (!/^\d+$/.test(codigo)) throw new Error(`Código no numérico: "${codigo}"`);
    if (producto !== MARCA_EXCLUIR && !PRODUCTOS_DASHBOARD.includes(producto)) throw new Error(`Producto desconocido para el código ${codigo}: "${producto}"`);
  }
  return mapa;
}
/**
 * Valida los dos mapas ({ productos, ramos }).
 * @param {{productos:Record<string,string>, ramos:Record<string,string>}} mapas Contenido del JSON.
 * @returns {{productos:Record<string,string>, ramos:Record<string,string>}} Los mismos mapas si son válidos.
 * @throws {Error} Si falta un mapa o alguno es inválido.
 */
export function validarMapas(mapas) {
  for (const nombre of ['productos', 'ramos']) {
    if (!mapas?.[nombre]) throw new Error(`Falta el mapa "${nombre}"`);
    validarMapaCodigos(mapas[nombre]);
  }
  return mapas;
}
/**
 * Lee y valida los mapas de códigos.
 * @param {URL|string} [ruta] Ruta del JSON (por defecto `scripts/data/productos-codigos.json`).
 * @returns {{productos:Record<string,string>, ramos:Record<string,string>}} Mapas código → producto.
 */
export function cargarMapaCodigos(ruta = new URL('./data/productos-codigos.json', import.meta.url)) {
  return validarMapas(JSON.parse(readFileSync(ruta, 'utf8')));
}
/** Mapas vigentes (se cargan una vez al importar el módulo). */
export const MAPA_CODIGOS_PRODUCTO = cargarMapaCodigos();
/**
 * Divide un CSV en filas de celdas (comillas dobles, comas o punto y coma dentro de comillas, "" como comilla).
 * El separador (coma o punto y coma) se detecta en la primera línea.
 * @param {string} texto Contenido del CSV.
 * @returns {string[][]} Filas con celdas sin comillas y sin espacios en los extremos; se omiten las filas vacías.
 */
export function parsearCsv(texto) {
  const primera = String(texto).replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0];
  const separador = primera.includes(';') && !primera.includes(',') ? ';' : ',';
  const filas = [];
  let fila = [];
  let celda = '';
  let entreComillas = false;
  const cerrarCelda = () => { fila.push(celda.trim()); celda = ''; };
  const cerrarFila = () => { cerrarCelda(); if (fila.some(c => c !== '')) filas.push(fila); fila = []; };
  const t = String(texto).replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (entreComillas) {
      if (c === '"' && t[i + 1] === '"') { celda += '"'; i++; } else if (c === '"') entreComillas = false; else celda += c;
    } else if (c === '"') entreComillas = true;
    else if (c === separador) cerrarCelda();
    else if (c === '\n') cerrarFila();
    else if (c !== '\r') celda += c;
  }
  cerrarFila();
  return filas;
}
/**
 * Construye los dos mapas a partir de las filas del CSV de la hoja (codigo_producto, codigo_seccion, nombre, seccion) y de
 * la tabla de equivalencias `{ productos: { <producto del dashboard>: [códigos] }, ramos: { ... } }`. Se omite el
 * encabezado (primera fila con código no numérico).
 * @param {string[][]} filas Filas del CSV.
 * @param {{productos:Record<string,Array<number|string>>, ramos:Record<string,Array<number|string>>}} equivalencias Tabla producto → códigos.
 * @returns {{mapas:{productos:Record<string,string>, ramos:Record<string,string>}, invalidas:string[][], desconocidos:Array<{mapa:string,codigo:string}>,
 *   conflictos:Array<{mapa:string,codigo:string,productos:string[]}>, sinMapeo:{productos:string[], ramos:string[]}}}
 *   `invalidas`: filas sin códigos numéricos; `desconocidos`: códigos de la tabla que no existen en la hoja; `conflictos`:
 *   un código asignado a dos productos (se conserva el primero); `sinMapeo`: códigos de la hoja sin producto (informativo).
 */
export function construirMapaCodigos(filas, equivalencias) {
  const existentes = { productos: new Set(), ramos: new Set() };
  const invalidas = [];
  filas.forEach((fila, indice) => {
    const [producto = '', seccion = ''] = fila;
    if (/^\d+$/.test(producto) && /^\d+$/.test(seccion)) { existentes.productos.add(producto); existentes.ramos.add(seccion); } else if (indice > 0) invalidas.push(fila);
  });
  const mapas = { productos: {}, ramos: {} };
  const desconocidos = [];
  const conflictos = [];
  for (const nombreMapa of ['productos', 'ramos']) {
    for (const [producto, codigos] of Object.entries(equivalencias[nombreMapa] ?? {})) {
      for (const c of codigos) {
        const codigo = String(c);
        if (!existentes[nombreMapa].has(codigo)) { desconocidos.push({ mapa: nombreMapa, codigo }); continue; }
        const previo = mapas[nombreMapa][codigo];
        if (previo && previo !== producto) conflictos.push({ mapa: nombreMapa, codigo, productos: [previo, producto] });
        else mapas[nombreMapa][codigo] = producto;
      }
    }
  }
  validarMapas(mapas);
  const sinMapeo = { productos: [...existentes.productos].filter(c => !mapas.productos[c]), ramos: [...existentes.ramos].filter(c => !mapas.ramos[c]) };
  return { mapas, invalidas, desconocidos, conflictos, sinMapeo };
}
