/**
 * Clasificación por texto de los tickets con squad VACÍO en Jira (módulo ESM puro, sin red). Pruebas en
 * fallback-texto.test.mjs. Orden: MOTOR Avalúos → Arrendamiento (criterio SAI) → keywords de confianza media (2024-2025
 * sobre todo el texto; 2026 solo Hogar/Autos/SOAT sobre el summary) → keywords estrictas y código de producto → mención de
 * Pymes → último recurso (2025-2026: productos inequívocos en todo el ticket y códigos). "Cuotas al día" por texto exige contexto fuerte (`mencionaCuotasAlDia`).
 */
import { SIN_IDENTIFICAR, derivarTribuSquadPorProducto, mencionaCuotasAlDia, PRODUCTOS_POR_SQUAD, PRODUCTO_DEFAULT_SQUAD } from './squads.mjs';
import { productoPorMencionPymes } from './pymes.mjs';
import { esMotorAvaluos } from './motor-avaluos.mjs';
import { MAPA_CODIGOS_PRODUCTO, MARCA_EXCLUIR, PRODUCTO_EXCLUIDO } from './codigos-productos.mjs';
import { aplicacionAfectada, limpiarDescripcion, normalizarTexto } from './exclusiones.mjs';
/**
 * Fallback de confianza MEDIA (2024-2025): keywords más amplias que el fallback estricto.
 * @param {string} texto Texto en minúsculas.
 * @returns {string|null} Producto o null.
 */
export function identificarProductoConfianzaMedia(texto) {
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
  if (mencionaCuotasAlDia(texto)) return 'Cuotas al día';
  if (texto.includes('arrendamiento') || texto.includes('sai web') || texto.includes('sai ') || texto.includes('libertador') || texto.includes('sios')) return 'Arrendamiento';
  return null;
}
/**
 * Keywords de confianza media de Hogar, Autos y SOAT para 2026, SOLO sobre el summary (palabra completa; el resto de
 * productos de la lista media no se extiende a 2026). Orden como en `identificarProductoConfianzaMedia`: SOAT, Autos, Hogar.
 * @param {string|null|undefined} summary Summary del ticket (cualquier capitalización, con o sin tildes).
 * @returns {string|null} 'SOAT', 'Autos', 'Hogar' o null.
 */
export function identificarProductoMediaSummary2026(summary) {
  const t = normalizarTexto(summary);
  if (/(?:^|[^a-z0-9])(?:soat|recaudo\s+electr\w*)(?![a-z0-9])/.test(t)) return 'SOAT';
  if (/(?:^|[^a-z0-9])(?:autos|auto(?![a-z0-9-])|ventadigitalautos|tronador\s+banca|banca\s+\+\s+movilidad)(?![a-z0-9])/.test(t)) return 'Autos';
  if (/(?:^|[^a-z0-9])hogar(?:es)?(?![a-z0-9])/.test(t)) return 'Hogar';
  return null;
}
/**
 * Patrón de un código exacto precedido por una de las palabras indicadas ("prod 40", "ramo: 5", "póliza n° 154").
 * El número debe ser completo: no "prod 400", no "póliza 923-12345" ni "póliza 1000123456".
 * @param {string[]} codigos Códigos válidos.
 * @param {string} palabras Alternativas regex de la palabra que antecede al código.
 * @returns {RegExp} Patrón con el código en el grupo 1.
 */
const patronCodigo = (codigos, palabras) => new RegExp(
  `(?:^|[^a-z0-9])(?:${palabras})\\.?\\s*[:#]?\\s*(?:n[oº°]\\.?\\s*)?(${[...codigos].sort((a, b) => b.length - a.length).join('|')})(?![a-z0-9]|[-./,]\\d)`
);
/**
 * Producto según los códigos de la póliza, con dos mapas: "producto N", "prod N" y "póliza N" usan el mapa de productos
 * (COD_PRODUCTO); "ramo N", "sección N" y "secc N" usan el de ramos (COD_SECC). N debe ser EXACTAMENTE un código del mapa.
 * Gana el código de producto sobre el de ramo. Un código marcado "excluir" devuelve el producto excluido ('Vida').
 * @param {string} texto Texto en minúsculas (con o sin tildes).
 * @param {{productos:Record<string,string>, ramos:Record<string,string>}} [mapas] Por defecto scripts/data/productos-codigos.json.
 * @param {Set<string>|null} [permitidos] Si se informa, solo cuentan los códigos cuyo producto esté en el conjunto.
 * @returns {string|null} Producto o null.
 */
export function identificarProductoPorNumero(texto, mapas = MAPA_CODIGOS_PRODUCTO, permitidos = null) {
  const reglas = [[mapas.productos ?? {}, 'prod(?:ucto)?s?|p[oó]liza'], [mapas.ramos ?? {}, 'ramo|secci[oó]n|secc']];
  for (const [mapa, palabras] of reglas) {
    const validos = Object.entries(mapa).filter(([, producto]) => !permitidos || permitidos.has(producto)).map(([codigo]) => codigo);
    if (validos.length === 0) continue;
    const codigo = patronCodigo(validos, palabras).exec(texto)?.[1];
    if (codigo) return mapa[codigo] === MARCA_EXCLUIR ? PRODUCTO_EXCLUIDO : mapa[codigo];
  }
  return null;
}
/** Palabras de producto que identifican UN producto sin ambigüedad, sobre texto normalizado (sin tildes). */
const PRODUCTOS_ULTIMO_RECURSO = [
  ['SOAT', /(?:^|[^a-z0-9])soat(?![a-z0-9])/], ['All Risk', /(?:^|[^a-z0-9])all[\s_-]*risk(?![a-z0-9])/],
  ['Equipo Electrónico', /equipo\s+electronico/], ['Decenal', /(?:^|[^a-z0-9])decenal(?![a-z0-9])/],
  ['Maquinaria', /(?:^|[^a-z0-9])maquinaria(?![a-z0-9])/], ['Zonas comunes', /zonas\s+comunes/],
  ['Obra al día', /obra\s+al\s+dia/], ['Agro', /planificador\s+agricola|(?:^|[^a-z0-9])agricola(?![a-z0-9])/],
  ['Autos', /poliza(?:s)?\s+(?:de\s+)?autos?(?![a-z0-9])/], ['Hogar', /poliza(?:s)?\s+(?:de\s+)?hogar(?![a-z0-9])/],
  ['Cumplimiento', /poliza(?:s)?\s+(?:de\s+)?cumplimiento(?![a-z0-9])/], ['Transporte', /poliza(?:s)?\s+(?:de\s+)?transportes?(?![a-z0-9])/],
];
/**
 * Último intento antes de excluir por `sin-producto` (2025 y 2026): producto de UNA sola familia mencionada en
 * summary, categoría cf[10409], aplicación afectada, descripción o comentarios (sin plantilla, correos ni URLs), o el
 * código de producto/ramo/póliza del mapa. Si el texto nombra varios productos distintos no se asigna ninguno.
 * @param {{summary?:string,categoria?:string,descripcion?:string,comentarios?:string}} textos Textos del ticket en texto plano.
 * @param {Set<string>|null} [permitidos] Si se informa, solo se consideran esos productos (los de un squad válido).
 * @returns {string|null} Producto o null.
 */
export function identificarProductoUltimoRecurso({ summary = '', categoria = '', descripcion = '', comentarios = '' } = {}, permitidos = null) {
  const texto = [normalizarTexto(summary), normalizarTexto(categoria), aplicacionAfectada(descripcion), limpiarDescripcion(descripcion), limpiarDescripcion(comentarios)].join('\n');
  const productos = new Set(PRODUCTOS_ULTIMO_RECURSO.filter(([, patron]) => patron.test(texto)).map(([producto]) => producto));
  if (mencionaCuotasAlDia(texto)) productos.add('Cuotas al día');
  const candidatos = permitidos ? new Set([...productos].filter(p => permitidos.has(p))) : productos;
  if (candidatos.size === 1) return [...candidatos][0];
  return candidatos.size === 0 ? identificarProductoPorNumero(texto, MAPA_CODIGOS_PRODUCTO, permitidos) : null;
}
/**
 * Fallback estricto: solo clasifica con alta confianza.
 * @param {string} texto Texto en minúsculas.
 * @returns {string|null} Producto o null.
 */
export function identificarProductoGeneral(texto) {
  if (texto.includes('protección de crédito') || texto.includes('proteccion de credito') || texto.includes('protección de credito') || texto.includes('proteccion de crédito') || texto.includes('vida deudor') || texto.includes('vida deudores')) return 'Vida';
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
  return identificarProductoPorNumero(texto);
}
/**
 * Clasifica un ticket con squad vacío por texto.
 * @param {object} p Parámetros.
 * @param {number} p.anio Año de creación.
 * @param {string} p.texto summary + descripción + comentarios en minúsculas.
 * @param {object} p.textos Textos para Pymes/MOTOR (summary, categoria, descripcion, comentarios).
 * @param {boolean} p.esArrendamiento true si el ticket entra en el criterio de Arrendamiento (SAI).
 * @param {boolean} p.fueraDeCriterio true si Arrendamiento no aplica a este ticket (2024-2025 sin criterio).
 * @returns {{producto:string,tribu:string,squad:string,plataforma?:string}|null} Clasificación o null si se excluye.
 */
export function clasificarSinSquadPorTexto({ anio, texto, textos, esArrendamiento, fueraDeCriterio }) {
  let producto = null;
  let plataforma;
  if (esMotorAvaluos(textos)) {
    producto = 'Hogar';
  } else if (esArrendamiento) {
    producto = 'Arrendamiento';
    plataforma = 'SAI';
  } else {
    const media = anio <= 2025 ? identificarProductoConfianzaMedia(texto) : identificarProductoMediaSummary2026(textos?.summary);
    producto = media && !(media === 'Arrendamiento' && fueraDeCriterio) ? media : null;
    if (!producto) {
      const general = identificarProductoGeneral(texto);
      if (general === 'Arrendamiento' && fueraDeCriterio) return null;
      producto = general;
    }
    producto = productoPorMencionPymes(producto, textos);
    if (!producto && anio >= 2025) producto = identificarProductoUltimoRecurso(textos);
  }
  if (!producto) return { producto: SIN_IDENTIFICAR, tribu: SIN_IDENTIFICAR, squad: SIN_IDENTIFICAR, plataforma };
  if (producto === 'Vida') return { producto, tribu: SIN_IDENTIFICAR, squad: SIN_IDENTIFICAR, plataforma };
  const { tribu, squad } = derivarTribuSquadPorProducto(producto, texto);
  return { producto: squad === SIN_IDENTIFICAR ? SIN_IDENTIFICAR : producto, tribu, squad, plataforma };
}
/**
 * Asigna producto a un ticket con squad VÁLIDO en Jira cuyo producto no se determinó: primero el código de producto/ramo
 * y las keywords sobre todos los campos, restringidos a los productos del squad, y si no hay señal el producto por
 * defecto del squad. Los squads sin producto por defecto devuelven null.
 * @param {string} squad Squad canónico.
 * @param {{summary?:string,categoria?:string,descripcion?:string,comentarios?:string}} textos Textos del ticket en texto plano.
 * @returns {string|null} Producto o null si el squad es desconocido.
 */
export function productoParaSquadSinProducto(squad, textos) {
  const permitidos = PRODUCTOS_POR_SQUAD[squad];
  if (!permitidos) return null;
  const todo = [normalizarTexto(textos?.summary), normalizarTexto(textos?.categoria), aplicacionAfectada(textos?.descripcion), limpiarDescripcion(textos?.descripcion), limpiarDescripcion(textos?.comentarios)].join('\n');
  return identificarProductoPorNumero(todo, MAPA_CODIGOS_PRODUCTO, permitidos)
    ?? identificarProductoUltimoRecurso(textos, permitidos)
    ?? PRODUCTO_DEFAULT_SQUAD[squad] ?? null;
}
