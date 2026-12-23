/**
 * Lista CERRADA de aplicaciones que no son de Patrimoniales (módulo ESM puro, sin acceso a red). Pruebas en
 * apps-no-patrimoniales.test.mjs. Las usa `exclusiones.mjs` para el motivo `apps-no-patrimoniales`.
 *
 * Los textos que recibe ya vienen normalizados (minúsculas, sin tildes): summary, categoría/ítem cf[10409] y la
 * línea "Indicar aplicación afectada: …". La coincidencia es por palabra o frase completa, con espacios, guiones o
 * guiones bajos entre palabras; nunca por subcadena ("ARL" no coincide dentro de "CARLOS" ni de "PARLAMENTO").
 *
 * Dos tipos de aplicación:
 * - libre: el nombre es específico y cuenta en el summary, la categoría o la aplicación afectada.
 * - contextual: el nombre también es una palabra común o una sigla ambigua (CAI, IDM, BIRC, ARL, Huella, Jira, Chrome,
 *   Pago en Línea, …). Solo cuenta en la categoría, en la aplicación afectada o en un summary con formato de
 *   incidente de software de la mesa ("INC-SOFTWARE-<APP>", "INC - Falla <APP>"). Un summary en texto libre como
 *   "Error en Jira No se envía…" o "no puede usar página para arl" NO cuenta.
 */
/** Arma la expresión de palabra/frase completa sobre texto normalizado. */
const palabra = patron => new RegExp(`(?:^|[^a-z0-9])(?:${patron})(?![a-z0-9])`);
/** Summary con formato de incidente de la mesa: "INC-SOFTWARE-…", "INC - Falla …", "DRP-INC-SOFTWARE-…", "NC-SOFTWARE-…" (typo). */
const SUMMARY_DE_INCIDENTE = /(?:^|[^a-z0-9])i?nc[\s_-]*(?:so[a-z]*re|incidente|falla|masivo|servicios?)/;
/**
 * @typedef {{id:string, patron:RegExp, contextual:boolean}} AppNoPatrimonial
 */
/** @type {AppNoPatrimonial[]} */
export const APPS_NO_PATRIMONIALES = Object.freeze([
  // Salud / ARL / pensiones
  { id: 'portales-arl', patron: palabra('portales?[\\s_-]+arl'), contextual: false },
  { id: 'arl', patron: palabra('arl'), contextual: true },
  { id: 'sisalud', patron: palabra('sisalud'), contextual: false },
  { id: 'linea-medica', patron: palabra('linea[\\s_-]*medica'), contextual: false },
  { id: 'rips', patron: palabra('rips'), contextual: false },
  { id: 'securitas', patron: palabra('securitas'), contextual: false },
  { id: 'sarlaft', patron: palabra('sarlaft'), contextual: false },
  { id: 'capitalizacion', patron: palabra('capitalizacion'), contextual: true },
  { id: 'pensiones', patron: palabra('pensiones'), contextual: true },
  // TI corporativa
  { id: 'google-workspace', patron: palabra('google[\\s_-]+workspace|g[\\s_-]?suite'), contextual: false },
  { id: 'jira', patron: palabra('jira'), contextual: true },
  { id: 'q&a', patron: palabra('q\\s*&\\s*a'), contextual: true },
  { id: 'chrome', patron: palabra('chrome'), contextual: true },
  { id: 'pure-cloud', patron: palabra('pure[\\s_-]*cloud'), contextual: false },
  { id: 'genesys', patron: palabra('genesys'), contextual: false },
  { id: 'bizagi', patron: palabra('bizagi'), contextual: false },
  { id: 'goanywhere', patron: palabra('go[\\s_-]*anywhere'), contextual: false },
  { id: 'multiclaves', patron: palabra('multiclaves?'), contextual: false },
  { id: 'smartbot', patron: palabra('smartbot'), contextual: false },
  { id: 'huella', patron: palabra('huella'), contextual: true },
  { id: 'imagine', patron: palabra('imagine'), contextual: false },
  // Administrativo / financiero
  { id: 'tronador-tesoreria', patron: palabra('tronador[\\s_-]+tesoreria'), contextual: true },
  { id: 'saghi', patron: palabra('saghi'), contextual: false },
  { id: 'sunsystems', patron: palabra('sun[\\s_-]*systems?'), contextual: false },
  { id: 'birc', patron: palabra('birc'), contextual: true },
  { id: 'finanseguros', patron: palabra('finanseguros'), contextual: true },
  { id: 'e-masivos', patron: palabra('e[\\s_-]?masivos'), contextual: false },
  { id: 'accionistas', patron: palabra('accionistas'), contextual: true },
  { id: 'cai', patron: palabra('cai'), contextual: true },
  { id: 'conglomerado', patron: palabra('conglomerado'), contextual: true },
  { id: 'centralizador', patron: palabra('centralizador'), contextual: true },
  { id: 'pago-en-linea', patron: palabra('pago[\\s_-]+en[\\s_-]+linea'), contextual: true },
  // Otros
  { id: 'magneto', patron: palabra('magneto'), contextual: false },
  { id: 'autorizaciones-web', patron: palabra('autorizaciones[\\s_-]+web'), contextual: false },
  { id: 'esago', patron: palabra('esago'), contextual: false },
  { id: 'davivienda', patron: palabra('davivienda'), contextual: true },
  { id: 'idm', patron: palabra('idm'), contextual: true },
]);
/**
 * Apps con más de 20 incidencias YA CLASIFICADAS en el JSON publicado (cota superior de las clasificadas con squad
 * inferido por texto, porque el JSON no dice si el squad vino de Jira). Para estas la exclusión aplica SOLO a las
 * "Sin identificar"; en las demás aplica también a las clasificadas sin squad informado en Jira.
 * Clasificadas en el JSON de referencia (12.863 incidencias): Pago en Línea 333, Finanseguros 140, ARL 65, Portales ARL 40,
 * Huella 40, Tronador Tesorería 39 y Pure Cloud 30. SARLAFT (20) y el resto quedan en 20 o menos.
 */
export const APPS_SOLO_SIN_IDENTIFICAR = new Set([
  'pago-en-linea', 'tronador-tesoreria', 'arl', 'finanseguros', 'huella', 'portales-arl', 'pure-cloud',
]);
/**
 * Aplicación no patrimonial a la que corresponde el ticket (primera de la lista que coincide).
 * @param {{summary?:string,categoria?:string,afectada?:string}} campos Textos YA normalizados: summary, categoría
 *   cf[10409] (padre e hijo) y valor de la línea "Indicar aplicación afectada".
 * @returns {AppNoPatrimonial|null} La aplicación o null si no corresponde a ninguna.
 */
export function appNoPatrimonial({ summary = '', categoria = '', afectada = '' } = {}) {
  const resumenDeIncidente = SUMMARY_DE_INCIDENTE.test(summary);
  for (const app of APPS_NO_PATRIMONIALES) {
    const enAplicacion = app.patron.test(categoria) || app.patron.test(afectada);
    const enSummary = app.patron.test(summary) && (!app.contextual || resumenDeIncidente);
    if (enAplicacion || enSummary) return app;
  }
  return null;
}
