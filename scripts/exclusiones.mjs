/**
 * Reglas de exclusión del análisis (lógica PARTICULAR de este dashboard y de su automatización periódica).
 * Módulo ESM puro, sin acceso a red ni a variables de entorno. Pruebas en exclusiones.test.mjs.
 *
 * Motivos de exclusión (se evalúan en este orden, el primero que aplique gana):
 * 1. PIPOL: las aplicaciones "SOFTWARE PIPOL" / "PIPOL" no las administra la tribu (cualquier año y clasificación).
 *    Fuente de verdad: el summary ("INC-SOFTWARE-PIPOL-CH") y la línea "Indicar aplicación afectada: …" de la descripción
 *    (formulario de la mesa). Jira no tiene un campo estructurado de aplicación: la categoría/ítem cf[10409] vale
 *    "Aplicaciones Empresariales" para todos los tickets. Coincidencia por palabra completa, sin tildes ni mayúsculas.
 * 2. Sin identificar creada en 2024 (producto, tribu o squad "Sin identificar").
 * 3. Sin identificar creada en 2025/2026 cuyo tema es de equipos o accesos y no de un proceso de negocio.
 */
import { SIN_IDENTIFICAR } from './squads.mjs';

/** Motivos de exclusión. */
export const MOTIVO = Object.freeze({
  PIPOL: 'pipol',
  SIN_IDENTIFICAR_2024: 'sin-identificar-2024',
  EQUIPOS_ACCESOS: 'equipos-accesos',
});

/** Grupos de asignación cuyo trabajo es de cuentas/accesos o seguridad de TI (señal estructurada). */
export const GRUPOS_EQUIPOS_ACCESOS = Object.freeze(['gestor de usuarios', 'seguridad ti']);

/** Señales del procedimiento de la mesa de ayuda sobre el equipo o la cuenta del usuario. */
const SENALES_PROCEDIMIENTO = [
  /\btom\w*\s+(?:el\s+|del\s+)?equipo\b/, /\bequipo\s+(?:en\s+)?remoto\b/,
  /\bsoporte\s+(?:basico\s+)?(?:al|del)\s+(?:equipo|navegador)\b/, /\bpermisos?\s+de\s+escritura\b/,
  /\bcarpeta\s+temp\b/, /\bautogestion\b/,
  /\bdesbloque\w*\s+(?:de\s+)?(?:(?:la|el|su)\s+)?(?:usuario|cuenta|contrasena|clave)\b/,
  /\b(?:cambio|restablec\w*|reseteo|restauracion)\s+(?:de\s+)?(?:la\s+)?(?:contrasena|clave)\b/,
  /\bactualiz\w*\s+(?:el\s+)?navegador\b/,
];

/** Señales en el reporte del usuario: acceso, credenciales, equipos y herramientas de oficina. */
const SENALES_USUARIO = [
  /\bno\s+(?:puedo|puede|logro|logra|es\s+posible|me\s+permite|le\s+permite)\s+(?:abrir|ingresar|acceder|entrar|iniciar\s+sesion)\b/,
  /\bno\s+(?:le\s+|me\s+)?abre\b/,
  /\b(?:sin|no\s+(?:tiene|tengo|cuenta\s+con))\s+(?:acceso|permisos?)\b/,
  /\b(?:debo|debe|necesito|requiero|solicito|solicitar|asignar|otorgar)\s+(?:tener\s+)?(?:acceso|permisos?)\b/,
  /\b(?:contrasena|clave)\b/, /\b(?:usuario|cuenta)\s+bloquead[oa]\b/, /\bbloqueo\s+de\s+(?:cuenta|usuario)\b/,
  /\bvpn\b/, /\b(?:impresora|computador|portatil|laptop|teclado|disco\s+duro|equipo\s+de\s+computo)\b/,
  /\blicencia\b/, /\b(?:outlook|gmail|g\s*suite|buzon)\b/,
];

/** Términos que indican un error en un proceso de negocio: vetan el descarte (se conserva el ticket). */
const SENALES_NEGOCIO = [
  /\b(?:anulad\w*|anulacion\w*|cancelad\w*|cancelador\w*|factura\w*|endoso\w*|tesoreria|deuda|emision|emitir|emiti\w*)\b/,
  /\b(?:recaudo|recaud\w*|cotiza\w*|renovacion\w*|renovar|siniestro\w*|comision\w*|reaseguro\w*|prima|cartera)\b/,
  /\b(?:liquidacion|conciliacion|ramo|expediente\w*|parametrizacion)\b/,
];

/** Encabezados del formulario de la mesa (sin dos puntos). */
const ENCABEZADO_PLANTILLA = /^(?:datos\s+(?:de\s+)?contacto|segundo\s+filtro|reporte|procedimientos?)\W*$/;
/** Etiquetas del formulario y datos de contacto: línea "etiqueta … : valor". */
const ETIQUETA_PLANTILLA = new RegExp(
  '^(?:nombres\\s+y\\s+apellidos|documento|correo|telefono|direccion|ciudad|ubicacion|placa|id|contrasena|login|loguin|proveedor|'
  + 'tipo\\s+de\\s+aplicacion|indicar\\s+aplicacion|cantidad\\s+de\\s+usuarios|se\\s+adjuntan|se\\s+confirma|confirmar\\s+url|'
  + 'se\\s+realiza\\w*\\s+(?:pruebas|mantenimiento)|ultima\\s+vez|cuando\\s+fue|esta\\s+ingresando|ha\\s+sido\\s+notificado|'
  + 'han\\s+modificado|codigo\\s+vendedor|indagar)\\b[^:\\n]{0,120}:'
);
/** Instrucción fija del formulario que a veces comparte línea con el texto del usuario. */
const INSTRUCCION_PLANTILLA = /procedimientos\s+adicionales\s*\(?\s*relacionar\s+la\s+transaccion[^.]*\.?/g;

/**
 * Normaliza un texto: minúsculas y sin tildes.
 * @param {string|null|undefined} texto Texto original.
 * @returns {string} Texto normalizado.
 */
export function normalizarTexto(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const BLOQUES_ADF = new Set(['paragraph', 'heading', 'listItem', 'tableRow', 'codeBlock', 'blockquote']);

/**
 * Convierte la descripción de Jira (ADF o texto) a texto plano conservando los saltos de línea de cada bloque.
 * @param {object|string|null|undefined} nodo Nodo ADF, texto o vacío.
 * @returns {string} Texto plano con una línea por bloque.
 */
export function adfATextoPlano(nodo) {
  if (!nodo) return '';
  if (typeof nodo === 'string') return nodo;
  if (nodo.type === 'hardBreak') return '\n';
  let texto = nodo.text || nodo.attrs?.text || '';
  for (const hijo of nodo.content || []) texto += adfATextoPlano(hijo);
  return BLOQUES_ADF.has(nodo.type) ? `${texto}\n` : texto;
}

/**
 * Quita de la descripción las líneas de plantilla y contacto (datos personales, preguntas fijas de la mesa),
 * además de correos y URLs (un dominio como gmail.com no es una señal).
 * @param {string} descripcion Descripción en texto plano.
 * @returns {string} Descripción normalizada (sin tildes, en minúsculas) y sin líneas de plantilla.
 */
export function limpiarDescripcion(descripcion) {
  return normalizarTexto(descripcion).replace(/\\?\*/g, '').replace(INSTRUCCION_PLANTILLA, '')
    .replace(/\S+@\S+|https?:\/\/\S+/g, ' ').split('\n')
    .map(linea => linea.trim())
    .filter(linea => linea && !ENCABEZADO_PLANTILLA.test(linea) && !ETIQUETA_PLANTILLA.test(linea))
    .join('\n');
}

/**
 * Indica si el texto contiene la palabra completa "pipol" (no subcadenas como "pipolino").
 * @param {string} texto Texto a revisar.
 * @returns {boolean} true si hay coincidencia.
 */
function contienePipol(texto) {
  return /(?:^|[^a-z0-9])pipol(?:[^a-z0-9]|$)/.test(normalizarTexto(texto));
}

/**
 * Indica si el ticket es de la aplicación PIPOL / SOFTWARE PIPOL (summary o aplicación afectada del formulario).
 * @param {{summary?:string}} inc Incidencia clasificada.
 * @param {string} descripcion Descripción en texto plano.
 * @returns {boolean} true si corresponde a PIPOL.
 */
export function esPipol(inc, descripcion) {
  const afectada = /indicar\s+aplicacion\s+afectada\s*:([^\n]*)/.exec(normalizarTexto(descripcion))?.[1] ?? '';
  return contienePipol(inc.summary) || contienePipol(afectada);
}

/**
 * Indica si la incidencia quedó "Sin identificar" en producto, tribu o squad.
 * @param {{producto?:string,tribu?:string,squad?:string}} inc Incidencia clasificada.
 * @returns {boolean} true si alguno de los tres es "Sin identificar".
 */
export function esSinIdentificar(inc) {
  return [inc.producto, inc.tribu, inc.squad].includes(SIN_IDENTIFICAR);
}

/**
 * Año de creación según la fecha de Jira (los 4 primeros dígitos, sin depender de la zona horaria del runner).
 * @param {string|null|undefined} creada Fecha ISO de creación.
 * @returns {number|null} Año o null si no hay fecha válida.
 */
export function anioCreacion(creada) {
  const anio = Number(/^(\d{4})-/.exec(creada ?? '')?.[1]);
  return Number.isFinite(anio) && anio > 0 ? anio : null;
}

/**
 * Indica si el texto cumple alguna de las expresiones.
 * @param {RegExp[]} patrones Expresiones sobre texto normalizado.
 * @param {string} texto Texto normalizado.
 * @returns {boolean} true si alguna coincide.
 */
const coincideAlguna = (patrones, texto) => patrones.some(p => p.test(texto));

/**
 * Indica si el ticket trata de equipos o accesos y NO de un error de proceso de negocio.
 * Señales: grupo de asignación de cuentas/seguridad, o texto (summary + descripción sin plantilla) con señales del
 * procedimiento de la mesa o del reporte del usuario. Cualquier término de proceso de negocio veta el descarte.
 * @param {{summary?:string,grupoAsignacion?:string|null}} inc Incidencia clasificada.
 * @param {string} descripcion Descripción en texto plano.
 * @returns {boolean} true si se debe descartar por equipos/accesos.
 */
export function esEquiposOAccesos(inc, descripcion) {
  const texto = normalizarTexto(`${inc.summary ?? ''}\n${limpiarDescripcion(descripcion)}`);
  if (coincideAlguna(SENALES_NEGOCIO, texto)) return false;
  const grupo = normalizarTexto(inc.grupoAsignacion).trim();
  return GRUPOS_EQUIPOS_ACCESOS.includes(grupo)
    || coincideAlguna(SENALES_PROCEDIMIENTO, texto) || coincideAlguna(SENALES_USUARIO, texto);
}

/**
 * Determina si una incidencia ya clasificada se excluye del análisis y por qué motivo.
 * @param {object} inc Incidencia clasificada (summary, createdDate, producto, tribu, squad, grupoAsignacion).
 * @param {{descripcion?:string}} [contexto] Descripción en texto plano (no viaja en el JSON publicado).
 * @returns {string|null} Motivo (ver MOTIVO) o null si se conserva.
 */
export function motivoExclusion(inc, contexto = {}) {
  const descripcion = contexto.descripcion ?? '';
  if (esPipol(inc, descripcion)) return MOTIVO.PIPOL;
  if (!esSinIdentificar(inc)) return null;
  const anio = anioCreacion(inc.createdDate);
  if (anio === 2024) return MOTIVO.SIN_IDENTIFICAR_2024;
  if ((anio === 2025 || anio === 2026) && esEquiposOAccesos(inc, descripcion)) return MOTIVO.EQUIPOS_ACCESOS;
  return null;
}
