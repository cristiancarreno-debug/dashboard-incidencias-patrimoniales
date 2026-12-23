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
 * CIA 2 (productos de salud y vida) se evalúa justo después de PIPOL: categoría/ítem cf[10409], summary y la línea
 * "Indicar aplicación afectada: …"; aplica a cualquier año y clasificación.
 * Después de CIA 2 se evalúan dos motivos de aplicaciones que la tribu no administra, también de cualquier año y
 * clasificación y con las mismas fuentes (categoría cf[10409], summary y línea de aplicación afectada):
 * - `apps-otra-tribu`: Oracle IPM / Stelent / Stellent (la lleva otra tribu).
 * - `apps-sin-tribu`: la frase "Portal Avalúos" (no "Avalúos" suelto), Tienda Seguros y Cien Cuadras (aplicaciones sin tribu).
 * - `app-batch`: la frase completa "SIMON TEXTO TRONADOR BATCH" (proceso batch). "SIMON TEXTO TRONADOR" a secas y otras
 *   aplicaciones SIMON NO se excluyen por este motivo.
 * Coincidencia por palabra completa, sin tildes ni mayúsculas (no subcadenas).
 */
import { SIN_IDENTIFICAR } from './squads.mjs';

/** Motivos de exclusión. */
export const MOTIVO = Object.freeze({
  PIPOL: 'pipol',
  CIA2: 'cia2',
  APPS_OTRA_TRIBU: 'apps-otra-tribu',
  APPS_SIN_TRIBU: 'apps-sin-tribu',
  APP_BATCH: 'app-batch',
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
  // Acceso ya otorgado que sigue fallando: "recibí el acceso a PYG", "el acceso a PYG", "acceso a la aplicación".
  /\b(?:recibi|recibio|recibieron|tengo|tiene|dieron|otorgaron)\s+(?:el\s+|mi\s+)?acceso\b/,
  /\b(?:el\s+)?acceso\s+a\s+(?:pyg|p&g|p\s+y\s+g|la\s+aplicacion|el\s+aplicativo|tronador|simon)\b/,
  // Error al abrir, visualizar o descargar el archivo de PYG tras acceder.
  /\b(?:visualiz\w*|descarg\w*|abrir)\s+(?:el\s+|este\s+)?archivo\b/, /\b(?:descargarlo|visualizarlo)\b/,
  /\bpresent\w*\s+(?:un\s+)?error\s+al\s+(?:visualiz\w*|descarg\w*|abrir)\b/,
  /\b(?:pyg|p&g|p\s+y\s+g)\b[^\n]*\b(?:error|falla)\b[^\n]*\b(?:abrir|abre|descarg\w*|visualiz\w*)\b/,
];

/** Términos que indican un error en un proceso de negocio: vetan el descarte (se conserva el ticket). */
const SENALES_NEGOCIO = [
  /\b(?:anulad\w*|anulacion\w*|cancelad\w*|cancelador\w*|factura\w*|endoso\w*|tesoreria|deuda|emision|emitir|emiti\w*)\b/,
  /\b(?:recaudo|recaud\w*|cotizacion\w*|cotizar\w*|renovacion\w*|renovar|siniestro\w*|comision\w*|reaseguro\w*|prima|cartera)\b/,
  /\b(?:liquidacion|conciliacion|ramo|expediente\w*|parametrizacion)\b/,
];

/**
 * Nombres de aplicación o módulo que aparecen en el summary ("INC-SOFTWARE-SIMON - Cotizadores", "SIMON WEB EMISION")
 * y que no son evidencia de un error de negocio: se quitan antes de buscar términos de negocio.
 */
const NOMBRES_APLICACION = /\b(?:simon\s+web\s+(?:emision|ventas|siniestros|reaseguros)|cotizadores?)\b/g;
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
 * Indica si el texto hace referencia a CIA 2: "CIA 2", "CIA2", "CIA-2", "CIA  2" (sin distinguir mayúsculas ni tildes).
 * No coincide con "CIA 3", "CIA 20" ni con subcadenas como "ASOCIA 2" o "CIA 2A".
 * @param {string|null|undefined} texto Texto a revisar.
 * @returns {boolean} true si hay referencia a CIA 2.
 */
export function contieneCia2(texto) {
  return /(?:^|[^a-z0-9])cia[\s_-]*2(?![a-z0-9])/.test(normalizarTexto(texto));
}
/**
 * Indica si el ticket es de CIA 2 (productos de salud y vida, fuera del alcance de la tribu): categoría/ítem de
 * configuración cf[10409], summary o la línea "Indicar aplicación afectada: …" de la descripción.
 * @param {{summary?:string}} inc Incidencia clasificada.
 * @param {string} descripcion Descripción en texto plano.
 * @param {string} [categoria] Categoría / Ítem de Configuración (cf[10409]) con padre e hijo.
 * @returns {boolean} true si corresponde a CIA 2.
 */
export function esCia2(inc, descripcion, categoria = '') {
  const afectada = /indicar\s+aplicacion\s+afectada\s*:([^\n]*)/.exec(normalizarTexto(descripcion))?.[1] ?? '';
  return [categoria, inc.summary, afectada].some(contieneCia2);
}
/**
 * Línea "Indicar aplicación afectada: …" del formulario de la mesa, normalizada.
 * @param {string} descripcion Descripción en texto plano.
 * @returns {string} Valor de la línea o cadena vacía.
 */
export function aplicacionAfectada(descripcion) {
  return /indicar\s+aplicacion\s+afectada\s*:([^\n]*)/.exec(normalizarTexto(descripcion))?.[1] ?? '';
}
/** Oracle IPM / Stelent / Stellent en summary o aplicación afectada ("IPM" suelto solo cuenta junto a Oracle). */
const PATRON_ORACLE_IPM = /(?:^|[^a-z0-9])(?:oracle[\s_-]*ipm|stell?ent)(?![a-z0-9])/;
/** En la categoría cf[10409] el valor "IPM" solo ya identifica la aplicación. */
const PATRON_IPM_CATEGORIA = /(?:^|[^a-z0-9])ipm(?![a-z0-9])/;
/**
 * Aplicaciones sin tribu: la frase "Portal Avalúos" (palabras completas, con espacios, guiones o guiones bajos entre
 * ellas), Tienda Seguros y Cien/100 Cuadras. "Avalúos" suelto NO cuenta (p. ej. "MOTOR- Avalúos" es de Vivienda).
 */
const PATRON_APPS_SIN_TRIBU = new RegExp(
  '(?:^|[^a-z0-9])(?:portal[\\s_-]+avaluos|tienda[\\s_-]+seguros|(?:cien|100)[\\s_-]+cuadras)(?![a-z0-9])'
);
/** Frase completa "SIMON TEXTO TRONADOR BATCH" (espacios, guiones o guiones bajos entre palabras). */
const PATRON_APP_BATCH = /(?:^|[^a-z0-9])simon[\s_-]+texto[\s_-]+tronador[\s_-]+batch(?![a-z0-9])/;
/**
 * Indica si el ticket es de la aplicación "SIMON TEXTO TRONADOR BATCH": categoría cf[10409], summary o línea
 * "Indicar aplicación afectada: …". Exige la frase completa: "SIMON TEXTO TRONADOR" sin BATCH no cuenta.
 * @param {{summary?:string}} inc Incidencia clasificada.
 * @param {string} descripcion Descripción en texto plano.
 * @param {string} [categoria] Categoría / Ítem de Configuración (cf[10409]) con padre e hijo.
 * @returns {boolean} true si corresponde a SIMON TEXTO TRONADOR BATCH.
 */
export function esAppBatch(inc, descripcion, categoria = '') {
  return [categoria, inc.summary, aplicacionAfectada(descripcion)].some(t => PATRON_APP_BATCH.test(normalizarTexto(t)));
}
/**
 * Indica si el ticket es de Oracle IPM / Stelent / Stellent (aplicación que administra otra tribu): categoría
 * cf[10409] (padre e hijo), summary o línea "Indicar aplicación afectada: …".
 * @param {{summary?:string}} inc Incidencia clasificada.
 * @param {string} descripcion Descripción en texto plano.
 * @param {string} [categoria] Categoría / Ítem de Configuración (cf[10409]) con padre e hijo.
 * @returns {boolean} true si corresponde a Oracle IPM / Stelent.
 */
export function esOracleIpmStelent(inc, descripcion, categoria = '') {
  const cat = normalizarTexto(categoria);
  return PATRON_IPM_CATEGORIA.test(cat) || [cat, normalizarTexto(inc.summary), aplicacionAfectada(descripcion)]
    .some(t => PATRON_ORACLE_IPM.test(t));
}
/**
 * Indica si el ticket es de Portal Avalúos, Tienda Seguros o Cien Cuadras (aplicaciones sin tribu): categoría
 * cf[10409], summary o línea "Indicar aplicación afectada: …". "Avalúos" suelto o el singular "avalúo" no cuentan.
 * @param {{summary?:string}} inc Incidencia clasificada.
 * @param {string} descripcion Descripción en texto plano.
 * @param {string} [categoria] Categoría / Ítem de Configuración (cf[10409]) con padre e hijo.
 * @returns {boolean} true si corresponde a una de esas aplicaciones.
 */
export function esAppSinTribu(inc, descripcion, categoria = '') {
  return [categoria, inc.summary, aplicacionAfectada(descripcion)].some(t => PATRON_APPS_SIN_TRIBU.test(normalizarTexto(t)));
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
  const summary = normalizarTexto(inc.summary).replace(NOMBRES_APLICACION, ' ');
  const texto = `${summary}\n${limpiarDescripcion(descripcion).replace(NOMBRES_APLICACION, ' ')}`;
  if (coincideAlguna(SENALES_NEGOCIO, texto)) return false;
  const grupo = normalizarTexto(inc.grupoAsignacion).trim();
  return GRUPOS_EQUIPOS_ACCESOS.includes(grupo)
    || coincideAlguna(SENALES_PROCEDIMIENTO, texto) || coincideAlguna(SENALES_USUARIO, texto);
}

/**
 * Determina si una incidencia ya clasificada se excluye del análisis y por qué motivo.
 * @param {object} inc Incidencia clasificada (summary, createdDate, producto, tribu, squad, grupoAsignacion).
 * @param {{descripcion?:string,categoria?:string}} [contexto] Descripción en texto plano y categoría/ítem cf[10409]
 *   (no viajan en el JSON publicado).
 * @returns {string|null} Motivo (ver MOTIVO) o null si se conserva.
 */
export function motivoExclusion(inc, contexto = {}) {
  const descripcion = contexto.descripcion ?? '';
  if (esPipol(inc, descripcion)) return MOTIVO.PIPOL;
  if (esCia2(inc, descripcion, contexto.categoria)) return MOTIVO.CIA2;
  if (esOracleIpmStelent(inc, descripcion, contexto.categoria)) return MOTIVO.APPS_OTRA_TRIBU;
  if (esAppSinTribu(inc, descripcion, contexto.categoria)) return MOTIVO.APPS_SIN_TRIBU;
  if (esAppBatch(inc, descripcion, contexto.categoria)) return MOTIVO.APP_BATCH;
  if (!esSinIdentificar(inc)) return null;
  const anio = anioCreacion(inc.createdDate);
  if (anio === 2024) return MOTIVO.SIN_IDENTIFICAR_2024;
  if ((anio === 2025 || anio === 2026) && esEquiposOAccesos(inc, descripcion)) return MOTIVO.EQUIPOS_ACCESOS;
  return null;
}
