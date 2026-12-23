/**
 * Script de extracción de datos de Jira para el Dashboard de Incidencias Patrimoniales.
 * Lógica: el Squad es el valor HIJO de customfield_27826 (la tribu se deriva del squad). Squads fuera de la lista se excluyen.
 * Keywords solo para el producto dentro del squad o, si el squad está vacío, para el fallback producto → squad.
 * La lógica pura vive en squads.mjs y exclusiones.mjs (con pruebas en squads.test.mjs y exclusiones.test.mjs).
 */

import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  SIN_IDENTIFICAR, normalizarSquad, tribuDeSquad, resolverSquad,
  derivarTribuSquadPorProducto, determinarProductoDentroDeSquad, squadParaPymesSinHijo,
} from './squads.mjs';
import { MOTIVO, motivoExclusion, adfATextoPlano } from './exclusiones.mjs';
import { productoPorMencionPymes } from './pymes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const JIRA_BASE_URL = 'https://jirasegurosbolivar.atlassian.net';
const JIRA_EMAIL = process.env.JIRA_EMAIL;
const JIRA_API_TOKEN = process.env.JIRA_API_TOKEN;

if (!JIRA_EMAIL || !JIRA_API_TOKEN) {
  console.error('ERROR: JIRA_EMAIL y JIRA_API_TOKEN deben estar configurados.');
  process.exit(1);
}

const AUTH_HEADER = `Basic ${Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64')}`;

/** Determina plataforma */
function determinarPlataforma(summary) {
  const s = (summary || '').toLowerCase();
  if (s.includes('tronador banca') || s.includes('banca + movilidad')) return 'Tronador Banca';
  if (s.includes('tronador cia 3') || s.includes('tronador contingencia')) return 'Tronador CIA 3';
  if (s.includes('tronador batch') || s.includes('tronador')) return 'Tronador';
  if (s.includes('simon web emision') || s.includes('simon web ventas') || s.includes('simon web reaseguros') || s.includes('simon web siniestros') || s.includes('simon web cia')) return 'Simon WEB';
  if (s.includes('simon') && (s.includes('cotizador') || s.includes('cotizadores'))) return 'Simon Cotizadores';
  if (s.includes('simon - soat') || s.includes('simon-soat') || s.includes('simon soat')) return 'Simon Cotizadores';
  if (s.includes('simon - cumplimiento') || s.includes('simon-cumplimiento')) return 'Simon Cotizadores';
  if (s.includes('simon web')) return 'Simon WEB';
  if (s.includes('simon')) return 'Simon Cotizadores';
  if (s.includes('sai web') || s.includes('sai ')) return 'SAI';
  if (s.includes('sios')) return 'SIOS';
  if (s.includes('arcgis')) return 'Arcgis';
  if (s.includes('jelpit')) return 'Jelpit Conjuntos';
  if (s.includes('obra al día') || s.includes('obra al dia')) return 'Obra al día';
  if (s.includes('construplan') || s.includes('constructor')) return 'Plataforma Constructor';
  if (s.includes('planificador agr')) return 'Plataforma Agro';
  if (s.includes('poliza digital') || s.includes('póliza digital')) return 'Póliza Digital';
  if (s.includes('biometría') || s.includes('biometria')) return 'Biometría Facial';
  if (s.includes('datamart') || s.includes('libertador')) return 'Datamart';
  if (s.includes('recaudo') || s.includes('pago en línea') || s.includes('pago en linea')) return 'Portal de Pagos';
  if (s.includes('comisiones')) return 'Comisiones';
  if (s.includes('facturación') || s.includes('facturacion') || s.includes('renovación') || s.includes('renovacion')) return 'Tronador';
  if (s.includes('reaseguro')) return 'Tronador';
  return 'Tronador'; // Default: la mayoría de incidencias genéricas son de Tronador
}

/** Extrae texto de ADF */
function extractTextFromADF(adf) {
  if (!adf) return '';
  if (typeof adf === 'string') return adf;
  let text = '';
  if (adf.text) text += adf.text;
  if (adf.content && Array.isArray(adf.content)) {
    for (const node of adf.content) { text += extractTextFromADF(node) + ' '; }
  }
  return text;
}

/** Conteo de incidencias excluidas por tener un squad fuera de la lista (valor → cantidad) */
const excluidosPorSquad = new Map();

/** Conteo de incidencias excluidas por las reglas de exclusiones.mjs (motivo → cantidad) y sus keys */
const excluidosPorMotivo = new Map(Object.values(MOTIVO).map(m => [m, []]));

/**
 * Aplica las reglas de exclusión (PIPOL, CIA 2, Oracle IPM/Stelent, Portal Avalúos/Tienda Seguros/Cien Cuadras, Sin identificar 2024, equipos/accesos 2025-26) a una incidencia ya clasificada.
 * @param {object} issue Issue de Jira (aporta la descripción, que no viaja en el JSON publicado).
 * @param {object|null} inc Incidencia clasificada o null si ya se excluyó antes.
 * @returns {object|null} La incidencia o null si se excluye.
 */
function aplicarExclusiones(issue, inc) {
  if (!inc) return null;
  const cat = issue.fields.customfield_10409;
  const categoria = [cat?.value, cat?.child?.value].filter(Boolean).join(' - ');
  const motivo = motivoExclusion(inc, { descripcion: adfATextoPlano(issue.fields.description), categoria });
  if (!motivo) return inc;
  excluidosPorMotivo.get(motivo).push(inc.key);
  return null;
}

/** Registra en el log los conteos excluidos por cada motivo (y las keys de equipos/accesos para auditar el criterio). */
function registrarExclusiones() {
  const etiquetas = {
    [MOTIVO.SIN_IDENTIFICAR_2024]: 'Sin identificar 2024',
    [MOTIVO.EQUIPOS_ACCESOS]: 'Sin identificar 2025-26 de equipos/accesos',
    [MOTIVO.PIPOL]: 'PIPOL / SOFTWARE PIPOL',
    [MOTIVO.CIA2]: 'CIA 2 (salud y vida)',
    [MOTIVO.APPS_OTRA_TRIBU]: 'Oracle IPM / Stelent (otra tribu)',
    [MOTIVO.APPS_SIN_TRIBU]: 'Portal Avalúos / Tienda Seguros / Cien Cuadras (sin tribu)',
  };
  for (const [motivo, keys] of excluidosPorMotivo) console.log(`  Excluidas por ${etiquetas[motivo]}: ${keys.length}`);
  const equipos = excluidosPorMotivo.get(MOTIVO.EQUIPOS_ACCESOS);
  if (equipos.length > 0) console.log(`  Keys descartadas por equipos/accesos: ${equipos.join(', ')}`);
}

/**
 * Construye el registro clasificado final.
 * @param {object} issue Issue de Jira.
 * @param {{producto:string,tribu:string,squad:string,plataforma:string}} datos Resultado de clasificación.
 * @returns {object} Incidencia clasificada (sin edad/rango, se calculan en main).
 */
function construirIncidencia(issue, datos) {
  const f = issue.fields;
  return {
    key: issue.key, summary: f.summary || '', status: f.status?.name || '',
    assignee: f.assignee?.displayName || null,
    createdDate: f.created, resolvedDate: f.resolutiondate || null,
    producto: datos.producto, tribu: datos.tribu, squad: datos.squad, plataforma: datos.plataforma,
    grupoAsignacion: f.customfield_10439?.value || 'Sin asignar',
    jiraUrl: `${JIRA_BASE_URL}/browse/${issue.key}`,
  };
}

/**
 * Extrae los textos relevantes del issue (summary, descripción, comentarios, ítem cf[10409]).
 * @param {object} fields Campos del issue.
 * @returns {{summary:string, cuerpo:string, itemConfig:string}} Textos extraídos.
 */
function extraerTextos(fields) {
  const summary = fields.summary || '';
  let description = '';
  if (typeof fields.description === 'string') description = fields.description;
  else if (fields.description && typeof fields.description === 'object') description = extractTextFromADF(fields.description);
  let commentText = '';
  for (const c of fields.comment?.comments || []) {
    if (c.body) commentText += ' ' + extractTextFromADF(c.body);
  }
  const itemConfig = fields.customfield_10409?.child?.value || fields.customfield_10409?.value || '';
  return { summary, cuerpo: `${description} ${commentText}`, itemConfig };
}

/**
 * Indica si el issue debe descartarse por estado o Grupo Asignación (solo 2026+).
 * @param {object} fields Campos del issue.
 * @returns {boolean} true si se excluye.
 */
function excluidoPorEstadoOGrupo(fields) {
  const GRUPOS_VALIDOS = new Set(['Tribu de Desarrollo', 'Especialistas N1', 'Analítica', 'Mesa Soporte Tecnológico Validaciones']);
  const status = (fields.status?.name || '').toLowerCase();
  if (status === 'cancelado' || status === 'cancelada') return true;
  const grupo = fields.customfield_10439?.value || null;
  const anio = fields.created ? new Date(fields.created).getFullYear() : 2024;
  return anio >= 2026 && !!grupo && !GRUPOS_VALIDOS.has(grupo);
}

/**
 * Lee el squad informado en Jira: valor hijo de la respuesta o, si no viene, el squad
 * con el que la consulta por cascadeOption pre-etiquetó el issue.
 * @param {object} issue Issue de Jira.
 * @returns {{padre:string|null, hijo:string|null}} Valores padre/hijo de customfield_27826.
 */
function leerPadreHijo(issue) {
  const campo = issue.fields.customfield_27826;
  return { padre: campo?.value || null, hijo: campo?.child?.value || preTaggedSquads.get(issue.key) || null };
}

/**
 * Clasifica un issue con squad válido informado: tribu derivada del squad y producto por keywords dentro del squad.
 * Si Jira solo informa el padre "Empresas" (sin hijo) y el producto es Pymes, el squad es "Agro, Transporte y Pymes".
 * @param {object} issue Issue de Jira.
 * @param {string} squadResuelto Squad canónico resuelto.
 * @param {boolean} hijoVacio true si cf[27826] no trae hijo.
 * @returns {object} Incidencia clasificada.
 */
function clasificarConSquad(issue, squadResuelto, hijoVacio) {
  const { summary, cuerpo, itemConfig } = extraerTextos(issue.fields);
  const producto = determinarProductoDentroDeSquad(squadResuelto, `${summary} ${cuerpo} ${itemConfig}`);
  const squad = squadParaPymesSinHijo(squadResuelto, producto, hijoVacio);
  return construirIncidencia(issue, { producto, tribu: tribuDeSquad(squad), squad, plataforma: determinarPlataforma(summary) });
}

/**
 * Textos del ticket donde puede mencionarse Pymes (summary, categoría/ítem cf[10409], aplicación afectada,
 * descripción y comentarios). La detección (ignora plantilla, correos y URLs) está en `pymes.mjs`.
 * @param {object} fields Campos del issue.
 * @returns {object} Textos en texto plano.
 */
function textosPymes(fields) {
  const cat = fields.customfield_10409;
  const comentarios = (fields.comment?.comments || []).map(c => adfATextoPlano(c.body)).join('\n');
  return {
    summary: fields.summary, categoria: [cat?.value, cat?.child?.value].filter(Boolean).join(' '),
    descripcion: adfATextoPlano(fields.description), comentarios,
  };
}
/**
 * Clasifica un issue con squad VACÍO: detecta producto por keywords (fases existentes) y lo asocia
 * al squad por defecto. Sin asociación → "Sin identificar" (se muestra, no se excluye).
 * Se conserva la exclusión de Arrendamiento fuera del criterio SAI 2024-2025.
 * @param {object} issue Issue de Jira.
 * @returns {object|null} Incidencia clasificada o null si se excluye.
 */
function clasificarSinSquad(issue) {
  const { summary, cuerpo } = extraerTextos(issue.fields);
  const anio = issue.fields.created ? new Date(issue.fields.created).getFullYear() : 2024;
  const texto = `${summary} ${cuerpo}`.toLowerCase();
  const fueraDeCriterio = anio <= ARRENDAMIENTO_CRITERIO_HASTA_ANIO && !arrendamientoKeys.has(issue.key);
  let producto = null;
  let plataforma = determinarPlataforma(summary);
  if (anio <= ARRENDAMIENTO_CRITERIO_HASTA_ANIO && arrendamientoKeys.has(issue.key)) {
    producto = 'Arrendamiento';
    plataforma = 'SAI';
  } else {
    const media = anio <= 2025 ? identificarProductoConfianzaMedia(texto) : null;
    producto = media && !(media === 'Arrendamiento' && fueraDeCriterio) ? media : null;
    if (!producto) {
      const general = identificarProductoGeneral(texto);
      if (general === 'Arrendamiento' && fueraDeCriterio) return null;
      producto = general;
    }
    producto = productoPorMencionPymes(producto, textosPymes(issue.fields));
  }
  if (!producto) return construirIncidencia(issue, { producto: SIN_IDENTIFICAR, tribu: SIN_IDENTIFICAR, squad: SIN_IDENTIFICAR, plataforma });
  if (producto === 'Vida') return construirIncidencia(issue, { producto, tribu: SIN_IDENTIFICAR, squad: SIN_IDENTIFICAR, plataforma });
  const { tribu, squad } = derivarTribuSquadPorProducto(producto, texto);
  return construirIncidencia(issue, { producto: squad === SIN_IDENTIFICAR ? SIN_IDENTIFICAR : producto, tribu, squad, plataforma });
}

/**
 * CLASIFICACIÓN:
 * 1. Estado cancelado o Grupo Asignación 2026 no válido → excluir.
 * 2. Squad (hijo de cf[27826]) con valor fuera de la lista → excluir (no se reclasifica por keywords).
 * 3. Squad válido → tribu derivada del squad; keywords solo para el producto dentro del squad.
 * 4. Squad vacío → fallback por producto/keywords → squad por defecto, o "Sin identificar".
 * @param {object} issue Issue de Jira.
 * @returns {object|null} Incidencia clasificada o null si se excluye.
 */
function clasificar(issue) {
  if (excluidoPorEstadoOGrupo(issue.fields)) return null;
  const { padre, hijo } = leerPadreHijo(issue);
  const squad = resolverSquad(padre, hijo);
  if (squad.estado === 'excluido') {
    excluidosPorSquad.set(squad.valor, (excluidosPorSquad.get(squad.valor) || 0) + 1);
    return null;
  }
  if (squad.estado === 'valido') return clasificarConSquad(issue, squad.squad, !hijo);
  return clasificarSinSquad(issue);
}

/**
 * Fallback confianza MEDIA: para 2024 donde la tribu generalmente está vacía.
 * Usa keywords más amplios que el fallback estricto.
 */
function identificarProductoConfianzaMedia(texto) {
  // Excluir producto Vida (no es de patrimoniales)
  if (texto.includes('protección de crédito') || texto.includes('proteccion de credito') || texto.includes('protección de credito') || texto.includes('proteccion de crédito') || texto.includes('vida deudor') || texto.includes('vida deudores')) return 'Vida';
  if (texto.includes('equipo electr') || texto.includes('equipo electrónico') || texto.includes('equipo electronico') || texto.includes('prod 200') || texto.includes('producto 200')) return 'Equipo Electrónico';
  if (texto.includes('all risk') || texto.includes('allrisk') || texto.includes('prod 76') || texto.includes('producto 76')) return 'All Risk';
  if (texto.includes('soat') || texto.includes('recaudo electr')) return 'SOAT';
  if (texto.includes('autos') || texto.includes('auto ') || texto.includes('cotizadores autos') || texto.includes('cotizador autos') || texto.includes('tronador banca') || texto.includes('banca + movilidad') || texto.includes('ventadigitalautos')) return 'Autos';
  if (texto.includes('hogar') || texto.includes('cotizadores hogar')) return 'Hogar';
  if (texto.includes('cumplimiento') || texto.includes('simon - cumplimiento')) return 'Cumplimiento';
  if (texto.includes('pymes') || texto.includes('pyme') || texto.includes('jelpit pymes')) return 'Pymes';
  if (texto.includes('agro') || texto.includes('agrícola') || texto.includes('agricola') || texto.includes('planificador agr')) return 'Agro';
  if (texto.includes('transporte') || texto.includes('prod 40')) return 'Transporte';
  if (texto.includes('maquinaria') || texto.includes('prod 152') || texto.includes('producto:152') || texto.includes('producto 152') || texto.includes('multiriesgo')) return 'Maquinaria';
  if (texto.includes('decenal') || texto.includes('anticipo') || texto.includes('seccion ii') || texto.includes('sección ii') || texto.includes('todo riesgo construc')) return 'Decenal';
  if (texto.includes('zonas comunes') || texto.includes('copropiedades')) return 'Zonas comunes';
  if (texto.includes('obra al día') || texto.includes('obra al dia')) return 'Obra al día';
  if (texto.includes('cuotas al día') || texto.includes('cuotas al dia') || texto.includes('jelpit conjuntos') || texto.includes('construplan') || texto.includes('constructor')) return 'Cuotas al día';
  if (texto.includes('arrendamiento') || texto.includes('sai web') || texto.includes('sai ') || texto.includes('libertador') || texto.includes('sios')) return 'Arrendamiento';
  return null;
}

/**
 * Fallback: identifica producto por keywords cuando NO hay tribu de Jira.
 * Más estricto - solo clasifica si hay alta confianza.
 */
function identificarProductoGeneral(texto) {
  // Excluir producto Vida (no es de patrimoniales)
  if (texto.includes('protección de crédito') || texto.includes('proteccion de credito') || texto.includes('protección de credito') || texto.includes('proteccion de crédito') || texto.includes('vida deudor') || texto.includes('vida deudores')) return 'Vida';
  // Keywords específicos (alta confianza)
  if (texto.includes('all risk') || texto.includes('allrisk') || texto.includes('prod 76') || texto.includes('producto 76')) return 'All Risk';
  if (texto.includes('cotizadores autos') || texto.includes('cotizador autos')) return 'Autos';
  if (texto.includes('simon - soat') || texto.includes('simon-soat') || texto.includes('soat falabella') || texto.includes('ventasoatdigital')) return 'SOAT';
  if (texto.includes('cotizadores hogar') || texto.includes('cotizador hogar')) return 'Hogar';
  if (texto.includes('simon - cumplimiento') || texto.includes('simon-cumplimiento')) return 'Cumplimiento';
  if (texto.includes('cotizadores pymes') || texto.includes('pymes + digital') || texto.includes('tranquilidad pymes')) return 'Pymes';
  if (texto.includes('cotizadores agro') || texto.includes('planificador agrícola') || texto.includes('planificador agricola')) return 'Agro';
  if (texto.includes('jelpit conjuntos cuotas') || texto.includes('jelpit conjuntos recaudo')) return 'Cuotas al día';
  if (texto.includes('jelpit pymes')) return 'Pymes';
  if (texto.includes('obra al día') || texto.includes('obra al dia')) return 'Obra al día';
  if (texto.includes('ventadigitalautos')) return 'Autos';
  if (texto.includes('tronador banca + movilidad') || texto.includes('tronador banca +movilidad')) return 'Autos';
  if (texto.includes('sai web') || texto.includes('sai ')) return 'Arrendamiento';
  if (texto.includes('sios')) return 'Arrendamiento';
  if (texto.includes('recaudo electrónico soat') || texto.includes('recaudo electronico soat')) return 'SOAT';

  // No se puede determinar con confianza
  return null;
}

// ============ JIRA API ============

function jiraRequest(urlPath) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, JIRA_BASE_URL);
    const options = {
      hostname: url.hostname, path: url.pathname + url.search, method: 'GET',
      headers: { 'Authorization': AUTH_HEADER, 'Accept': 'application/json' },
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 400) reject(new Error(`Jira ${res.statusCode}: ${data.slice(0, 300)}`));
        else resolve(JSON.parse(data));
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function fetchWithJQL(jql) {
  const fields = 'summary,status,assignee,created,resolutiondate,customfield_10409,customfield_27826,description,customfield_10439,comment';
  const maxResults = 100;
  let allIssues = [];
  let nextPageToken = null;
  do {
    const encodedJql = encodeURIComponent(jql);
    let url = `/rest/api/3/search/jql?jql=${encodedJql}&fields=${fields}&maxResults=${maxResults}`;
    if (nextPageToken) url += `&nextPageToken=${encodeURIComponent(nextPageToken)}`;
    const response = await jiraRequest(url);
    const issues = response.issues || [];
    allIssues = allIssues.concat(issues);
    nextPageToken = response.nextPageToken || null;
    if (issues.length === 0) break;
  } while (nextPageToken);
  return allIssues;
}

const SQUAD_FIELD_ID = 'customfield_27826';

/**
 * Opciones hijo candidatas si Jira no permite descubrir las opciones del campo (permisos).
 * Incluye las variantes de escritura conocidas; solo se consultan las que normalizan a un squad válido.
 */
const OPCIONES_HIJO_ESTATICAS = [
  ['Vivienda', 'Decenal y Maquinaria'], ['Vivienda', 'Decenal, Maquinaria'], ['Vivienda', 'Decenal y maquinaria'],
  ['Vivienda', 'Hogar'], ['Vivienda', 'Copropiedades'], ['Vivienda', 'Masivos Digitales'], ['Vivienda', 'Vivienda'],
  ['Vivienda', 'Obra al día, Cuotas al día'],
  ['Empresas', 'Decenal y Maquinaria'], ['Empresas', 'Decenal, Maquinaria'], ['Empresas', 'Masivos Digitales'],
  ['Movilidad', 'Movilidad'], ['Movilidad', 'Flex'],
  ['Empresas', 'Empresas'], ['Empresas', 'Cumplimiento'], ['Empresas', 'Agro y Transporte'],
  ['Empresas', 'Agro, Transporte y Pymes'], ['Empresas', 'Pymes, Agro y Transporte'], ['Empresas', 'Pymes'],
  ['Arrendamiento', 'Arrendamiento - SAI'], ['Arrendamiento', 'Arrendamiento – SAI'],
];

/** Map de issue key → squad canónico pre-etiquetado por la consulta cascadeOption(padre, hijo) */
const preTaggedSquads = new Map();

/**
 * Descubre pares [padre, hijo] vía la API de contextos/opciones del campo (requiere permiso de administración).
 * @returns {Promise<Array<[string,string]>>} Pares padre/hijo (vacío si no hay permiso o no hay hijos).
 */
async function descubrirViaContextos() {
  const ctxs = await jiraRequest(`/rest/api/3/field/${SQUAD_FIELD_ID}/context`);
  const pares = [];
  for (const ctx of ctxs.values || []) {
    const res = await jiraRequest(`/rest/api/3/field/${SQUAD_FIELD_ID}/context/${ctx.id}/option?maxResults=1000`);
    const opciones = res.values || [];
    const padres = new Map(opciones.filter(o => !o.optionId).map(o => [o.id, o.value]));
    for (const o of opciones.filter(o => o.optionId && !o.disabled)) {
      if (padres.has(o.optionId)) pares.push([padres.get(o.optionId), o.value]);
    }
  }
  return pares;
}

/**
 * Descubre pares [padre, hijo] vía createmeta del proyecto (solo requiere permiso de crear incidencias).
 * @returns {Promise<Array<[string,string]>>} Pares padre/hijo.
 */
async function descubrirViaCreatemeta() {
  const tipos = await jiraRequest('/rest/api/3/issue/createmeta/MDSB/issuetypes');
  const incidente = (tipos.issueTypes || tipos.values || []).find(t => t.name === 'Incident');
  if (!incidente) return [];
  const meta = await jiraRequest(`/rest/api/3/issue/createmeta/MDSB/issuetypes/${incidente.id}`);
  const campo = (meta.fields || meta.values || []).find(f => f.fieldId === SQUAD_FIELD_ID || f.key === SQUAD_FIELD_ID);
  const pares = [];
  for (const padre of campo?.allowedValues || []) {
    for (const hijo of padre.children || []) pares.push([padre.value, hijo.value]);
  }
  return pares;
}

/**
 * Descubre en runtime las opciones hijo del campo Tribu/Squad: contextos → createmeta → lista estática.
 * @returns {Promise<{pares:Array<[string,string]>, origen:string}>} Pares padre/hijo y su origen.
 */
async function descubrirOpcionesHijo() {
  for (const [origen, fn] of [['contextos', descubrirViaContextos], ['createmeta', descubrirViaCreatemeta]]) {
    try {
      const pares = await fn();
      if (pares.length > 0) return { pares, origen };
    } catch (err) {
      console.warn(`  ⚠️ Descubrimiento por ${origen} no disponible: ${err.message.slice(0, 80)}`);
    }
  }
  return { pares: OPCIONES_HIJO_ESTATICAS, origen: 'lista estática de candidatos' };
}

/**
 * Separa las opciones descubiertas en válidas (normalizan a un squad) y descartadas (fuera de la lista).
 * @param {Array<[string,string]>} pares Pares padre/hijo.
 * @returns {{validas:Array<{padre:string,hijo:string,squad:string}>, descartadas:string[]}} Resultado.
 */
function filtrarOpcionesValidas(pares) {
  const validas = [];
  const descartadas = [];
  for (const [padre, hijo] of pares) {
    const squad = normalizarSquad(hijo);
    if (squad) validas.push({ padre, hijo, squad });
    else descartadas.push(`${padre} → ${hijo}`);
  }
  return { validas, descartadas };
}

/**
 * Consulta por cascadeOption(padre, hijo) cada opción válida y pre-etiqueta los issues con el squad canónico.
 * @param {string} baseFilter JQL base.
 * @param {Set<string>} seenKeys Keys ya vistas.
 * @param {object[]} allIssues Acumulador de issues.
 * @returns {Promise<void>}
 */
async function consultarSquadsHijo(baseFilter, seenKeys, allIssues) {
  const { pares, origen } = await descubrirOpcionesHijo();
  const { validas, descartadas } = filtrarOpcionesValidas(pares);
  console.log(`  Opciones hijo de Jira (${origen}): ${pares.length}; válidas: ${validas.length}`);
  if (descartadas.length > 0) console.log(`  Opciones descartadas (fuera de la lista de squads): ${[...new Set(descartadas)].join('; ')}`);
  for (const op of validas) {
    const jql = `${baseFilter} AND cf[27826] in cascadeOption("${op.padre}", "${op.hijo}") AND created >= "2024-01-01" ORDER BY created DESC`;
    try {
      const issues = await fetchWithJQL(jql);
      for (const issue of issues) {
        if (!seenKeys.has(issue.key)) { seenKeys.add(issue.key); allIssues.push(issue); }
        preTaggedSquads.set(issue.key, op.squad);
      }
      console.log(`  ${op.padre} → ${op.hijo} [${op.squad}]: ${issues.length} issues`);
    } catch (err) {
      console.warn(`  ⚠️ ${op.padre}/${op.hijo}: ${err.message.slice(0, 80)}`);
    }
    await new Promise(r => setTimeout(r, 300));
  }
}

/**
 * Criterio de Arrendamiento (aplicación SAI) para 2024-2025, cuando la Tribu/Squad de Jira está vacía.
 * Reproduce el informe de referencia: summary con SAI, Arrendamiento, Libertador o SIOS,
 * o Categoría/Ítem = Aplicaciones Empresariales → SAI, SAI WEB o SIOS.
 */
const ARRENDAMIENTO_CRITERIO_JQL = [
  'summary ~ "SAI"', 'summary ~ "arrendamiento"', 'summary ~ "libertador"', 'summary ~ "SIOS"',
  'cf[10409] in cascadeOption("Aplicaciones Empresariales", "SAI")',
  'cf[10409] in cascadeOption("Aplicaciones Empresariales", "SAI WEB")',
  'cf[10409] in cascadeOption("Aplicaciones Empresariales", "SIOS")',
].join(' OR ');
/** Último año en que aplica el criterio de Arrendamiento por texto/ítem (2026+ usa Tribu/Squad de Jira) */
const ARRENDAMIENTO_CRITERIO_HASTA_ANIO = 2025;
/** Keys de issues que cumplen el criterio de Arrendamiento */
const arrendamientoKeys = new Set();

async function fetchAllIncidencias() {
  const baseFilter = `project = MDSB AND issuetype = Incident AND status != "Cancelado"`;
  const seenKeys = new Set();
  let allIssues = [];

  // FASE 1: Queries por squad hijo específico (pre-etiquetado preciso)
  console.log('Fase 1: Descubriendo y consultando Squads hijo (cf[27826])...');
  await consultarSquadsHijo(baseFilter, seenKeys, allIssues);
  console.log(`  Subtotal Fase 1 (squad hijo): ${allIssues.length}`);

  // FASE 2: Queries por tribu padre (captura issues que no tienen hijo definido)
  console.log('Fase 2: Consultando por Tribu padre (complemento)...');
  const tribuQueries = [
    'Movilidad', 'Vivienda', 'Empresas', 'Arrendamiento',
    'Copropiedades', 'Hogar', 'Pymes', 'Cumplimiento',
    'Agro y Transporte', 'Decenal y Maquinaria',
  ];

  for (let i = 0; i < tribuQueries.length; i += 2) {
    const batch = tribuQueries.slice(i, i + 2);
    const conditions = batch.map(t => `cf[27826] in cascadeOption("${t}")`).join(' OR ');
    const jql = `${baseFilter} AND (${conditions}) AND created >= "2024-01-01" ORDER BY created DESC`;
    try {
      const issues = await fetchWithJQL(jql);
      let newCount = 0;
      for (const issue of issues) {
        if (!seenKeys.has(issue.key)) { seenKeys.add(issue.key); allIssues.push(issue); newCount++; }
      }
      if (newCount > 0) console.log(`  ${batch.join(', ')}: +${newCount} nuevas`);
    } catch (err) {
      console.warn(`  ⚠️ ${err.message.slice(0, 100)}`);
      for (const t of batch) {
        try {
          const issues = await fetchWithJQL(`${baseFilter} AND cf[27826] in cascadeOption("${t}") AND created >= "2024-01-01" ORDER BY created DESC`);
          for (const issue of issues) { if (!seenKeys.has(issue.key)) { seenKeys.add(issue.key); allIssues.push(issue); } }
        } catch (e) { console.warn(`    ⚠️ ${e.message.slice(0, 60)}`); }
      }
    }
    await new Promise(r => setTimeout(r, 300));
  }
  console.log(`  Subtotal Fase 1+2: ${allIssues.length}`);

  // FASE 3: Complementar con categoría/ítem (ampliada)
  console.log('Fase 3: Complementando con Categoría/Ítem...');
  const catQueries = [
    // Aplicaciones Fuerza Ventas (completa)
    `${baseFilter} AND cf[10409] in cascadeOption("Aplicaciones Fuerza Ventas") AND created >= "2024-01-01" ORDER BY created DESC`,
    // Aplicaciones Empresariales (completa - antes solo traíamos ítems específicos)
    `${baseFilter} AND cf[10409] in cascadeOption("Aplicaciones Empresariales") AND created >= "2024-01-01" ORDER BY created DESC`,
  ];
  for (const jql of catQueries) {
    try {
      const issues = await fetchWithJQL(jql);
      let n = 0;
      for (const issue of issues) { if (!seenKeys.has(issue.key)) { seenKeys.add(issue.key); allIssues.push(issue); n++; } }
      if (n > 0) console.log(`  +${n} nuevas de Categoría/Ítem`);
    } catch (err) { console.error(`  ❌ ${err.message.slice(0, 100)}`); }
    await new Promise(r => setTimeout(r, 300));
  }
  console.log(`  Subtotal Fase 1+2+3: ${allIssues.length}`);

  // FASE 4: Queries por keywords en summary (captura tickets con tribu vacía)
  console.log('Fase 4: Buscando por keywords en summary (tribu vacía)...');
  const keywordQueries = [
    { keyword: 'cumplimiento', producto: 'Cumplimiento' },
    { keyword: 'cuotas al día', producto: 'Cuotas al día' },
    { keyword: 'cuotas al dia', producto: 'Cuotas al día' },
    { keyword: 'obra al día', producto: 'Obra al día' },
    { keyword: 'obra al dia', producto: 'Obra al día' },
    { keyword: 'pymes', producto: 'Pymes' },
    { keyword: 'agro', producto: 'Agro' },
    { keyword: 'decenal', producto: 'Decenal' },
    { keyword: 'maquinaria', producto: 'Maquinaria' },
    { keyword: 'arrendamiento', producto: 'Arrendamiento' },
    { keyword: 'hogar', producto: 'Hogar' },
    { keyword: 'SOAT', producto: 'SOAT' },
    { keyword: 'construplan', producto: 'Cuotas al día' },
    { keyword: 'constructor', producto: 'Cuotas al día' },
    { keyword: 'zonas comunes', producto: 'Zonas comunes' },
    { keyword: 'all risk', producto: 'All Risk' },
    { keyword: 'equipo electrónico', producto: 'Equipo Electrónico' },
    { keyword: 'multiriesgo', producto: 'Maquinaria' },
    { keyword: 'anticipo', producto: 'Decenal' },
  ];
  for (const kw of keywordQueries) {
    const jql = `${baseFilter} AND summary ~ "${kw.keyword}" AND created >= "2024-01-01" ORDER BY created DESC`;
    try {
      const issues = await fetchWithJQL(jql);
      let n = 0;
      for (const issue of issues) {
        if (!seenKeys.has(issue.key)) {
          seenKeys.add(issue.key);
          allIssues.push(issue);
          n++;
        }
      }
      if (n > 0) console.log(`  "${kw.keyword}": +${n} nuevas`);
    } catch (err) { /* ignore */ }
    await new Promise(r => setTimeout(r, 200));
  }

  // FASE 5: Arrendamiento (SAI) 2024-2025 con el criterio del informe de referencia
  console.log('Fase 5: Consultando Arrendamiento (SAI) 2024-2025...');
  try {
    const jql = `${baseFilter} AND (${ARRENDAMIENTO_CRITERIO_JQL}) AND created >= "2024-01-01" AND created < "${ARRENDAMIENTO_CRITERIO_HASTA_ANIO + 1}-01-01" ORDER BY created DESC`;
    const issues = await fetchWithJQL(jql);
    let n = 0;
    for (const issue of issues) {
      arrendamientoKeys.add(issue.key);
      if (!seenKeys.has(issue.key)) { seenKeys.add(issue.key); allIssues.push(issue); n++; }
    }
    console.log(`  Arrendamiento: ${issues.length} issues (+${n} nuevas)`);
  } catch (err) {
    console.error(`  ❌ Arrendamiento: ${err.message.slice(0, 100)}`);
  }
  console.log(`\nTotal: ${allIssues.length} incidencias extraídas.`);
  console.log(`Pre-etiquetadas por squad hijo: ${preTaggedSquads.size}`);
  return allIssues;
}

// ============ MAIN ============

async function main() {
  try {
    const rawIssues = await fetchAllIncidencias();
    const incidencias = rawIssues.map(issue => aplicarExclusiones(issue, clasificar(issue))).filter(Boolean).filter(inc => {
      // Excluir producto Vida (no es de patrimoniales)
      if (inc.producto === 'Vida') return false;
      // Excluir Jelpit Conjuntos
      if (inc.plataforma === 'Jelpit Conjuntos') return false;
      // SAI solo para Arrendamiento
      if (inc.plataforma === 'SAI' && inc.producto !== 'Arrendamiento') return false;
      return true;
    });

    // Calcular edad
    const now = new Date();
    for (const inc of incidencias) {
      const created = new Date(inc.createdDate);
      const resolved = inc.resolvedDate ? new Date(inc.resolvedDate) : null;
      inc.edadDias = Math.max(0, Math.floor(((resolved || now).getTime() - created.getTime()) / (1000 * 60 * 60 * 24)));
      if (resolved) {
        const dias = inc.edadDias;
        if (dias === 0) inc.rangoResolucion = 'Mismo día';
        else if (dias <= 2) inc.rangoResolucion = '1-2 días';
        else if (dias <= 7) inc.rangoResolucion = '3-7 días';
        else if (dias <= 14) inc.rangoResolucion = '1-2 semanas';
        else if (dias <= 28) inc.rangoResolucion = '2-4 semanas';
        else inc.rangoResolucion = 'Más de 4 semanas';
      } else {
        inc.rangoResolucion = null;
      }
    }

    const output = { lastUpdated: new Date().toISOString(), totalRaw: rawIssues.length, totalClasificadas: incidencias.length, incidencias };
    const outputPath = path.join(__dirname, '..', 'public', 'data', 'incidencias.json');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));

    registrarExclusiones();
    for (const [valor, n] of excluidosPorSquad) console.log(`  Excluidas por squad fuera de lista "${valor}": ${n}`);
    console.log(`\n✅ ${incidencias.length} incidencias clasificadas de ${rawIssues.length} consultadas`);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
