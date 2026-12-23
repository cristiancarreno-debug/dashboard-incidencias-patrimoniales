/**
 * Detección de Pymes por texto en CUALQUIER parte del ticket (módulo ESM puro). Pruebas en pymes.test.mjs.
 * Se usa solo como último recurso en tickets con squad vacío cuyo producto no se pudo determinar por otras señales.
 * Se ignoran las líneas de plantilla del formulario, los correos y las URLs/dominios (un dominio o firma con
 * "pymes" no cuenta). La línea "Indicar aplicación afectada" sí cuenta, aunque sea parte de la plantilla.
 */
import { mencionaPymes } from './squads.mjs';
import { limpiarDescripcion, aplicacionAfectada, normalizarTexto } from './exclusiones.mjs';
/** Dominios sin esquema (p. ej. "www.pymes.co", "pymes.com.co"). */
const DOMINIO = /\b(?:[a-z0-9-]+\.)+(?:com|co|net|org|edu|gov|io|info|biz)(?:\.[a-z]{2})?\b/g;
/**
 * Quita correos, URLs y dominios de un texto ya normalizado.
 * @param {string} texto Texto normalizado.
 * @returns {string} Texto sin correos, URLs ni dominios.
 */
const sinContacto = texto => texto.replace(/\S+@\S+|https?:\/\/\S+/g, ' ').replace(DOMINIO, ' ');
/**
 * Indica si el ticket menciona "pymes"/"pyme" (palabra completa) en el summary, la categoría cf[10409], la aplicación
 * afectada, la descripción o los comentarios, ignorando plantilla, correos y URLs.
 * @param {{summary?:string,categoria?:string,descripcion?:string,comentarios?:string}} textos Textos del ticket en
 *   texto plano (descripción y comentarios con un bloque por línea).
 * @returns {boolean} true si hay mención válida.
 */
export function ticketMencionaPymes({ summary = '', categoria = '', descripcion = '', comentarios = '' } = {}) {
  const afectada = aplicacionAfectada(descripcion);
  const cuerpo = `${limpiarDescripcion(descripcion)}\n${limpiarDescripcion(comentarios)}`;
  return [summary, categoria, afectada, cuerpo].some(t => mencionaPymes(sinContacto(normalizarTexto(t))));
}
/**
 * Producto final tras la salvaguarda de Pymes: solo se asigna "Pymes" cuando el producto no se pudo determinar por
 * otras señales (producto vacío); un producto ya detectado nunca se cambia.
 * @param {string|null} productoActual Producto detectado por las demás señales (null si no hubo).
 * @param {object} textos Textos del ticket (ver ticketMencionaPymes).
 * @returns {string|null} Producto final.
 */
export function productoPorMencionPymes(productoActual, textos) {
  return productoActual || (ticketMencionaPymes(textos) ? 'Pymes' : null);
}
