/**
 * Clasificación por texto de los tickets con squad VACÍO en Jira (módulo ESM puro, sin red). Pruebas en
 * fallback-texto.test.mjs. Orden: MOTOR Avalúos → Arrendamiento (criterio SAI) → keywords de confianza media (2024-2025)
 * → keywords estrictas → mención de Pymes. "Cuotas al día" por texto exige contexto fuerte (`mencionaCuotasAlDia`).
 */
import { SIN_IDENTIFICAR, derivarTribuSquadPorProducto, mencionaCuotasAlDia } from './squads.mjs';
import { productoPorMencionPymes } from './pymes.mjs';
import { esMotorAvaluos } from './motor-avaluos.mjs';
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
  return null;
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
    const media = anio <= 2025 ? identificarProductoConfianzaMedia(texto) : null;
    producto = media && !(media === 'Arrendamiento' && fueraDeCriterio) ? media : null;
    if (!producto) {
      const general = identificarProductoGeneral(texto);
      if (general === 'Arrendamiento' && fueraDeCriterio) return null;
      producto = general;
    }
    producto = productoPorMencionPymes(producto, textos);
  }
  if (!producto) return { producto: SIN_IDENTIFICAR, tribu: SIN_IDENTIFICAR, squad: SIN_IDENTIFICAR, plataforma };
  if (producto === 'Vida') return { producto, tribu: SIN_IDENTIFICAR, squad: SIN_IDENTIFICAR, plataforma };
  const { tribu, squad } = derivarTribuSquadPorProducto(producto, texto);
  return { producto: squad === SIN_IDENTIFICAR ? SIN_IDENTIFICAR : producto, tribu, squad, plataforma };
}
