/**
 * Aplicación "MOTOR Avalúos" (módulo ESM puro). Sus tickets son de la tribu Vivienda, squad Hogar, producto Hogar
 * cuando el squad de Jira viene vacío. Pruebas en motor-avaluos.test.mjs.
 */
import { normalizarTexto, aplicacionAfectada } from './exclusiones.mjs';
/** Frases "MOTOR Avalúos", "MOTOR- Avalúos", "Motor de Avalúos" (espacios, guiones o guiones bajos entre palabras). */
const PATRON_MOTOR_AVALUOS = /(?:^|[^a-z0-9])motor[\s_-]+(?:de[\s_-]+)?avaluos(?![a-z0-9])/;
/**
 * Indica si el ticket es de la aplicación MOTOR Avalúos: summary, categoría cf[10409] (padre e hijo) o línea
 * "Indicar aplicación afectada: …". Exige la frase completa: "Portal Avalúos" o "Avalúos" suelto no cuentan.
 * @param {{summary?:string,categoria?:string,descripcion?:string}} textos Textos del ticket en texto plano.
 * @returns {boolean} true si corresponde a MOTOR Avalúos.
 */
export function esMotorAvaluos({ summary = '', categoria = '', descripcion = '' } = {}) {
  return [summary, categoria, aplicacionAfectada(descripcion)].some(t => PATRON_MOTOR_AVALUOS.test(normalizarTexto(t)));
}
