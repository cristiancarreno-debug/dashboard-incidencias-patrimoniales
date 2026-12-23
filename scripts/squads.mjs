/**
 * Lógica pura de Squads/Tribus/Productos del Dashboard de Incidencias Patrimoniales.
 * Sin efectos secundarios ni dependencias de red: la importan `fetch-jira-data.mjs` y las pruebas.
 * Regla: el squad sale del valor HIJO de customfield_27826 y la tribu se deriva del squad.
 */

/** Squads válidos (nombre canónico) → tribu. Cualquier otro squad con valor se excluye. */
export const SQUAD_TRIBU = {
  'Decenal y Maquinaria': 'Vivienda',
  'Hogar': 'Vivienda',
  'Copropiedades': 'Vivienda',
  'Masivos Digitales': 'Vivienda',
  'Vivienda': 'Vivienda',
  'Obra al día, Cuotas al día': 'Vivienda',
  'Movilidad': 'Movilidad',
  'Flex': 'Movilidad',
  'Empresas': 'Empresas',
  'Cumplimiento': 'Empresas',
  'Agro y Transporte': 'Empresas',
  'Agro, Transporte y Pymes': 'Empresas',
  'Pymes': 'Empresas',
  'Arrendamiento - SAI': 'Arrendamiento',
};

/** Valor para lo que no se puede asociar a un squad/tribu/producto definido. */
export const SIN_IDENTIFICAR = 'Sin identificar';

/** Producto → squad por defecto cuando Jira no informa squad. */
export const PRODUCTO_SQUAD_DEFAULT = {
  'Autos': 'Movilidad',
  'SOAT': 'Movilidad',
  'Hogar': 'Hogar',
  'Cuotas al día': 'Copropiedades',
  'Obra al día': 'Copropiedades',
  'Zonas comunes': 'Copropiedades',
  'Decenal': 'Decenal y Maquinaria',
  'Maquinaria': 'Decenal y Maquinaria',
  // Squad vacío con Pymes inferido por texto: el squad canónico es el combinado (no el legado "Pymes").
  'Pymes': 'Agro, Transporte y Pymes',
  'Cumplimiento': 'Cumplimiento',
  'Agro': 'Agro y Transporte',
  'Transporte': 'Agro y Transporte',
  'All Risk': 'Empresas',
  'Equipo Electrónico': 'Empresas',
  'Arrendamiento': 'Arrendamiento - SAI',
};

/** Productos que puede tener cada squad válido (para restringir códigos y keywords cuando el producto no se determinó). */
export const PRODUCTOS_POR_SQUAD = {
  'Decenal y Maquinaria': new Set(['Decenal', 'Maquinaria']),
  'Hogar': new Set(['Hogar']),
  'Copropiedades': new Set(['Cuotas al día', 'Obra al día', 'Zonas comunes']),
  'Masivos Digitales': new Set(['Hogar']),
  'Vivienda': new Set(['Hogar', 'Obra al día', 'Zonas comunes', 'Cuotas al día', 'Decenal', 'Maquinaria']),
  'Obra al día, Cuotas al día': new Set(['Cuotas al día', 'Obra al día', 'Zonas comunes']),
  'Movilidad': new Set(['Autos', 'SOAT']),
  'Flex': new Set(['Autos', 'SOAT']),
  'Empresas': new Set(['Equipo Electrónico', 'All Risk', 'Cumplimiento', 'Pymes', 'Agro', 'Transporte']),
  'Cumplimiento': new Set(['Cumplimiento']),
  'Agro y Transporte': new Set(['Agro', 'Transporte']),
  'Agro, Transporte y Pymes': new Set(['Agro', 'Transporte', 'Pymes']),
  'Pymes': new Set(['Pymes']),
  'Arrendamiento - SAI': new Set(['Arrendamiento']),
};
/** Producto por defecto de cada squad válido cuando no hay código ni keyword que lo determine. */
export const PRODUCTO_DEFAULT_SQUAD = {
  'Movilidad': 'Autos', 'Flex': 'Autos', 'Hogar': 'Hogar', 'Copropiedades': 'Cuotas al día',
  'Obra al día, Cuotas al día': 'Cuotas al día', 'Decenal y Maquinaria': 'Decenal', 'Masivos Digitales': 'Hogar',
  'Vivienda': 'Hogar', 'Empresas': 'All Risk', 'Cumplimiento': 'Cumplimiento', 'Agro y Transporte': 'Agro',
  'Agro, Transporte y Pymes': 'Pymes', 'Pymes': 'Pymes', 'Arrendamiento - SAI': 'Arrendamiento',
};
/** Palabras clave que identifican el producto Vida (se excluye del análisis). */
const KEYWORDS_VIDA = ['protección de crédito', 'proteccion de credito', 'protección de credito', 'proteccion de crédito', 'vida deudor', 'vida deudores'];
const KEYWORDS_DECENAL = ['decenal', 'anticipo', 'seccion ii', 'sección ii', 'todo riesgo construc'];
const KEYWORDS_MAQUINARIA = ['maquinaria', 'prod 152', 'producto:152', 'producto 152', 'multiriesgo'];
const KEYWORDS_AGRO = ['agro', 'agrícola', 'agricola', 'planificador'];
const KEYWORDS_TRANSPORTE = ['transporte', 'prod 40'];

/**
 * Normaliza un texto para comparar: minúsculas, sin tildes, guiones equivalentes,
 * espacios colapsados y trim.
 * @param {string} valor Texto original.
 * @returns {string} Texto normalizado.
 */
export function normalizarTexto(valor) {
  return String(valor ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Convierte un texto en la clave de comparación de un squad: separa por comas y " y ",
 * ordena los términos (el orden es irrelevante en los squads combinados) y los une.
 * @param {string} valor Texto original.
 * @returns {string} Clave de comparación.
 */
export function claveSquad(valor) {
  return normalizarTexto(valor)
    .split(/\s*,\s*|\s+y\s+/)
    .map(t => t.trim())
    .filter(Boolean)
    .sort()
    .join('|');
}

/** Índice clave → nombre canónico. */
const SQUAD_POR_CLAVE = new Map(Object.keys(SQUAD_TRIBU).map(nombre => [claveSquad(nombre), nombre]));

/**
 * Mapea cualquier variante de escritura al squad canónico.
 * @param {string|null|undefined} valor Valor del squad tal como llega de Jira.
 * @returns {string|null} Squad canónico o null si no pertenece a la lista válida.
 */
export function normalizarSquad(valor) {
  if (!valor || !String(valor).trim()) return null;
  return SQUAD_POR_CLAVE.get(claveSquad(valor)) || null;
}

/**
 * Tribu a la que pertenece un squad canónico.
 * @param {string} squad Squad canónico.
 * @returns {string|null} Tribu o null si el squad no es válido.
 */
export function tribuDeSquad(squad) {
  return SQUAD_TRIBU[squad] || null;
}

/**
 * Resuelve el squad a partir del valor de customfield_27826.
 * @param {string|null} padre Valor padre del campo.
 * @param {string|null} hijo Valor hijo (squad) del campo, si la respuesta lo trae.
 * @returns {{estado:'valido', squad:string}|{estado:'vacio'}|{estado:'excluido', valor:string}}
 *   `valido`: squad en la lista; `vacio`: sin squad informado (aplica fallback por producto);
 *   `excluido`: valor lleno fuera de la lista.
 */
export function resolverSquad(padre, hijo) {
  if (hijo && String(hijo).trim()) {
    const squad = normalizarSquad(hijo);
    return squad ? { estado: 'valido', squad } : { estado: 'excluido', valor: hijo };
  }
  if (!padre || !String(padre).trim()) return { estado: 'vacio' };
  const squadPadre = normalizarSquad(padre);
  if (squadPadre) return { estado: 'valido', squad: squadPadre };
  return { estado: 'excluido', valor: padre };
}

/**
 * Indica si el texto menciona Pymes como palabra completa ("pymes", "pyme"; no subcadenas), sin tildes ni mayúsculas.
 * @param {string|null|undefined} texto Texto a revisar (summary, categoría/ítem, aplicación afectada).
 * @returns {boolean} true si hay mención.
 */
export function mencionaPymes(texto) {
  return /(?:^|[^a-z0-9])pymes?(?![a-z0-9])/.test(normalizarTexto(texto));
}
/** Contexto fuerte de Cuotas al día (sobre texto sin tildes): frases propias del producto o del negocio de copropiedades. */
const PATRONES_CUOTAS_FUERTES = [
  /(?:^|[^a-z0-9])cuotas\s+al\s+dia(?![a-z0-9])/,
  /(?:^|[^a-z0-9])jelpit\s+conjuntos?(?![a-z0-9])/,
  /(?:^|[^a-z0-9])construplan(?![a-z0-9])/,
  /(?:^|[^a-z0-9])copropiedad(?:es)?(?![a-z0-9])/,
  /(?:^|[^a-z0-9])administracion\s+de\s+(?:conjuntos?|propiedad(?:es)?\s+horizontal(?:es)?)(?![a-z0-9])/,
  /(?:^|[^a-z0-9])propiedad\s+horizontal(?![a-z0-9])/,
];
/**
 * Indica si el texto da CONTEXTO FUERTE de "Cuotas al día": "cuotas al día", "jelpit conjuntos", "construplan",
 * "jelpit" junto a conjunto/copropiedad, "copropiedad(es)" o administración de conjunto / propiedad horizontal.
 * Palabras sueltas como "constructor", "conjunto" o "administrador" NO bastan.
 * @param {string|null|undefined} texto Texto a revisar (cualquier capitalización, con o sin tildes).
 * @returns {boolean} true si hay contexto fuerte.
 */
export function mencionaCuotasAlDia(texto) {
  const t = String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (PATRONES_CUOTAS_FUERTES.some(p => p.test(t))) return true;
  return /(?:^|[^a-z0-9])jelpit(?![a-z0-9])/.test(t) && /(?:^|[^a-z0-9])(?:conjuntos?|copropiedad(?:es)?)(?![a-z0-9])/.test(t);
}
/**
 * Squad final cuando Jira solo informa el padre "Empresas" (sin hijo) y el producto resulta Pymes: el squad es
 * "Agro, Transporte y Pymes". Con hijo informado (o cualquier otro squad/producto) no cambia nada.
 * @param {string} squad Squad canónico resuelto.
 * @param {string} producto Producto detectado dentro del squad.
 * @param {boolean} hijoVacio true si cf[27826] no trae valor hijo.
 * @returns {string} Squad canónico final.
 */
export function squadParaPymesSinHijo(squad, producto, hijoVacio) {
  return hijoVacio && squad === 'Empresas' && producto === 'Pymes' ? 'Agro, Transporte y Pymes' : squad;
}
/**
 * Deriva tribu y squad desde el producto (solo para squad vacío en Jira).
 * @param {string} producto Producto detectado por keywords.
 * @param {string} [texto] Texto en minúsculas para desambiguar Obra/Cuotas al día.
 * @returns {{tribu:string, squad:string}} Tribu y squad; "Sin identificar" si no se asocia.
 */
export function derivarTribuSquadPorProducto(producto, texto = '') {
  let squad = PRODUCTO_SQUAD_DEFAULT[producto];
  if (!squad) return { tribu: SIN_IDENTIFICAR, squad: SIN_IDENTIFICAR };
  const ambos = /obra al d[ií]a/.test(texto) && /cuotas al d[ií]a/.test(texto);
  if (ambos && squad === 'Copropiedades' && producto !== 'Zonas comunes') squad = 'Obra al día, Cuotas al día';
  return { tribu: SQUAD_TRIBU[squad], squad };
}

/**
 * Indica si el texto contiene alguna de las palabras clave.
 * @param {string} texto Texto en minúsculas.
 * @param {string[]} keywords Palabras clave.
 * @returns {boolean} true si hay coincidencia.
 */
const contiene = (texto, keywords) => keywords.some(k => texto.includes(k));

/**
 * Producto dentro de un squad de Copropiedades (o su variante combinada).
 * @param {string} texto Texto en minúsculas.
 * @returns {string} Producto.
 */
function productoCopropiedades(texto) {
  if (/obra al d[ií]a/.test(texto)) return 'Obra al día';
  if (texto.includes('zonas comunes')) return 'Zonas comunes';
  return 'Cuotas al día';
}

/**
 * Producto dentro de la tribu Vivienda (squad "Vivienda") por keywords.
 * @param {string} texto Texto en minúsculas.
 * @returns {string} Producto o "Sin identificar".
 */
function productoVivienda(texto) {
  if (texto.includes('hogar')) return 'Hogar';
  if (/obra al d[ií]a/.test(texto)) return 'Obra al día';
  if (texto.includes('zonas comunes')) return 'Zonas comunes';
  if (mencionaCuotasAlDia(texto)) return 'Cuotas al día';
  if (contiene(texto, KEYWORDS_DECENAL)) return 'Decenal';
  if (contiene(texto, KEYWORDS_MAQUINARIA)) return 'Maquinaria';
  return SIN_IDENTIFICAR;
}

/**
 * Producto dentro del squad "Empresas" por keywords (no incluye Decenal/Maquinaria, que son de Vivienda).
 * @param {string} texto Texto en minúsculas.
 * @returns {string} Producto o "Sin identificar".
 */
function productoEmpresas(texto) {
  if (contiene(texto, ['equipo electr', 'prod 200', 'producto 200'])) return 'Equipo Electrónico';
  if (contiene(texto, ['all risk', 'allrisk', 'prod 76', 'producto 76'])) return 'All Risk';
  if (texto.includes('cumplimiento')) return 'Cumplimiento';
  if (texto.includes('pymes') || texto.includes('pyme')) return 'Pymes';
  if (contiene(texto, KEYWORDS_AGRO)) return 'Agro';
  if (contiene(texto, KEYWORDS_TRANSPORTE)) return 'Transporte';
  return SIN_IDENTIFICAR;
}

/**
 * Producto dentro del squad combinado "Agro, Transporte y Pymes".
 * @param {string} texto Texto en minúsculas.
 * @returns {string} Producto o "Sin identificar".
 */
function productoAgroTransportePymes(texto) {
  if (texto.includes('pymes') || texto.includes('pyme')) return 'Pymes';
  if (contiene(texto, KEYWORDS_TRANSPORTE)) return 'Transporte';
  if (contiene(texto, KEYWORDS_AGRO)) return 'Agro';
  return SIN_IDENTIFICAR;
}

/** Resolutores de producto por squad canónico (los de producto único devuelven constante). */
const PRODUCTO_POR_SQUAD = {
  'Movilidad': t => (t.includes('soat') ? 'SOAT' : 'Autos'),
  'Flex': t => (t.includes('soat') ? 'SOAT' : 'Autos'),
  'Hogar': () => 'Hogar',
  'Masivos Digitales': t => (t.includes('hogar') ? 'Hogar' : SIN_IDENTIFICAR),
  'Copropiedades': productoCopropiedades,
  'Obra al día, Cuotas al día': productoCopropiedades,
  'Decenal y Maquinaria': t => (contiene(t, KEYWORDS_MAQUINARIA) ? 'Maquinaria' : 'Decenal'),
  'Vivienda': productoVivienda,
  'Pymes': () => 'Pymes',
  'Cumplimiento': () => 'Cumplimiento',
  'Agro y Transporte': t => (contiene(t, KEYWORDS_TRANSPORTE) ? 'Transporte' : 'Agro'),
  'Agro, Transporte y Pymes': productoAgroTransportePymes,
  'Empresas': productoEmpresas,
  'Arrendamiento - SAI': () => 'Arrendamiento',
};

/**
 * Determina el producto DENTRO de un squad válido usando el texto del incidente.
 * Detecta Vida primero (se excluye aguas abajo).
 * @param {string} squad Squad canónico.
 * @param {string} texto Summary + descripción + comentarios + ítem (cualquier capitalización).
 * @returns {string} Producto, "Vida" o "Sin identificar".
 */
export function determinarProductoDentroDeSquad(squad, texto) {
  const t = String(texto || '').toLowerCase();
  if (contiene(t, KEYWORDS_VIDA)) return 'Vida';
  const resolver = PRODUCTO_POR_SQUAD[squad];
  return resolver ? resolver(t) : SIN_IDENTIFICAR;
}
