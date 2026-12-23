/**
 * Pruebas unitarias de fallback-texto.mjs y del contexto fuerte de Cuotas al día. Ejecutar: npm test (node --test).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificarSinSquadPorTexto, identificarProductoConfianzaMedia, identificarProductoGeneral, identificarProductoPorNumero, identificarProductoMediaSummary2026, identificarProductoUltimoRecurso, productoParaSquadSinProducto } from './fallback-texto.mjs';
import { mencionaCuotasAlDia, determinarProductoDentroDeSquad, SIN_IDENTIFICAR, PRODUCTO_DEFAULT_SQUAD, PRODUCTOS_POR_SQUAD } from './squads.mjs';
import { motivoExclusion } from './exclusiones.mjs';

const clasificar = (summary, extra = {}) => clasificarSinSquadPorTexto({
  anio: 2025, texto: `${summary} ${extra.cuerpo || ''}`.toLowerCase(),
  textos: { summary, categoria: extra.categoria || '', descripcion: extra.descripcion || '', comentarios: '' },
  esArrendamiento: false, fueraDeCriterio: false,
});

test('"constructor" solo ya no asigna Cuotas al día', () => {
  assert.equal(identificarProductoConfianzaMedia('error en el constructor del proceso'), null);
  assert.equal(identificarProductoGeneral('error en el constructor del proceso'), null);
  const r = clasificar('Falla con el constructor');
  assert.equal(r.producto, SIN_IDENTIFICAR);
  assert.equal(r.squad, SIN_IDENTIFICAR);
});
test('palabras débiles sueltas ("conjunto", "administrador") no asignan Cuotas al día', () => {
  for (const t of ['el conjunto de datos', 'usuario administrador', 'jelpit']) assert.equal(mencionaCuotasAlDia(t), false, t);
});
test('contexto fuerte asigna Cuotas al día', () => {
  for (const t of ['cuotas al día', 'Cuotas al dia', 'jelpit conjuntos', 'jelpit para el conjunto', 'jelpit copropiedad',
    'problema de copropiedad', 'administración de conjuntos', 'administracion de propiedad horizontal', 'construplan']) {
    assert.equal(mencionaCuotasAlDia(t), true, t);
  }
  assert.equal(identificarProductoConfianzaMedia('cuotas al día no carga'), 'Cuotas al día');
  assert.equal(identificarProductoConfianzaMedia('jelpit conjuntos no abre'), 'Cuotas al día');
  const r = clasificar('Jelpit Conjuntos no carga');
  assert.deepEqual([r.producto, r.squad, r.tribu], ['Cuotas al día', 'Copropiedades', 'Vivienda']);
});
test('en 2024, "constructor" solo queda Sin identificar y se excluye por la regla existente', () => {
  const r = clasificarSinSquadPorTexto({
    anio: 2024, texto: 'constructor', textos: { summary: 'constructor' }, esArrendamiento: false, fueraDeCriterio: true,
  });
  assert.equal(r.producto, SIN_IDENTIFICAR);
  assert.equal(motivoExclusion({ ...r, summary: 'constructor', createdDate: '2024-05-01T00:00:00.000-0500' }, {}), 'sin-identificar-2024');
});
test('squad Vivienda de Jira: "constructor" suelto no da Cuotas al día; contexto fuerte sí', () => {
  assert.equal(determinarProductoDentroDeSquad('Vivienda', 'error constructor'), SIN_IDENTIFICAR);
  assert.equal(determinarProductoDentroDeSquad('Vivienda', 'falla cuotas al día'), 'Cuotas al día');
});
test('MOTOR Avalúos con "constructor" → Vivienda / Hogar / Hogar', () => {
  const r = clasificar('INC-SOFTWARE-MOTOR- Avalúos', { cuerpo: 'avaluos multiples constructor' });
  assert.deepEqual([r.tribu, r.squad, r.producto], ['Vivienda', 'Hogar', 'Hogar']);
  const d = clasificar('Error', { descripcion: 'Indicar aplicación afectada: Motor de Avalúos', cuerpo: 'cuotas al día' });
  assert.equal(d.producto, 'Hogar');
});
test('Portal Avalúos se excluye y no se clasifica como Hogar', () => {
  const r = clasificar('INC-SOFTWARE-PORTAL AVALUOS');
  assert.notEqual(r.producto, 'Hogar');
  assert.equal(motivoExclusion({ ...r, summary: 'INC-SOFTWARE-PORTAL AVALUOS', createdDate: '2025-05-01T00:00:00.000-0500' }, {}), 'apps-sin-tribu');
});
test('app-batch sigue excluyendo', () => {
  assert.equal(motivoExclusion({ summary: 'INC-SIMON TEXTO TRONADOR BATCH', producto: 'Autos', tribu: 'Movilidad', squad: 'Movilidad', createdDate: '2025-01-01T00:00:00.000-0500' }, {}), 'app-batch');
});

test('código "producto N" con mapeo claro: 40 → Transporte y 923 → Hogar, con palabra completa del número', () => {
  for (const t of ['producto 40', 'prod 40', 'prod. 40', 'producto: 40', 'trasportes producto 40', 'productos 40']) assert.equal(identificarProductoPorNumero(t), 'Transporte', t);
  for (const t of ['prod 923', 'producto 923', 'producto n° 923', 'prod #923']) assert.equal(identificarProductoPorNumero(t), 'Hogar', t);
  for (const t of ['prod 400', 'producto 4', 'producto 9230', 'producto 41', 'ramo 154', 'ramo 40', 'póliza 40-123', 'póliza 40.5', 'reproducto 40']) assert.equal(identificarProductoPorNumero(t), null, t);
});
test('MDSB-977439 (2026): "Póliza Digital … Trasportes Producto 40" → Empresas / Agro y Transporte / Transporte', () => {
  const r = clasificarSinSquadPorTexto({
    anio: 2026, texto: 'inc-software-póliza digital| error impresión endoso 1 trasportes producto 40',
    textos: { summary: 'INC-SOFTWARE-Póliza Digital| Error impresión endoso 1 Trasportes Producto 40' }, esArrendamiento: false, fueraDeCriterio: false,
  });
  assert.deepEqual([r.tribu, r.squad, r.producto], ['Empresas', 'Agro y Transporte', 'Transporte']);
});
test('"PROD 923" sin squad en Jira → Vivienda / Hogar / Hogar (todos los años)', () => {
  for (const anio of [2025, 2026]) {
    const r = clasificarSinSquadPorTexto({
      anio, texto: 'inc-software-tronador cia 3 aumento de prima prod 923', textos: { summary: 'INC-SOFTWARE-TRONADOR CIA 3 Aumento de prima prod 923' },
      esArrendamiento: false, fueraDeCriterio: false,
    });
    assert.deepEqual([r.tribu, r.squad, r.producto], ['Vivienda', 'Hogar', 'Hogar'], String(anio));
  }
});
test('casos que siguen "Sin identificar" por falta de evidencia (sin producto ni código con mapeo)', () => {
  const casos = [
    { summary: 'Revisión de comportamiento SARLAFT_ Reportes', descripcion: 'revisar el comportamiento de los casos según reporte de SARLAFT 4.0 (Reemplazo URL Conocimiento)' },
    { summary: 'Riesgo operativo crítico en servicio commons-prod-java-comunes-poliza_administracion', descripcion: 'soporta funcionalidades críticas para Simón Fuerza de Ventas, MiPymes Digital y Tienda Digital Transaccional. GET /api/v1/cotizacion/pdf toma 38 segundos' },
  ];
  for (const c of casos) {
    const r = clasificarSinSquadPorTexto({
      anio: 2026, texto: `${c.summary} ${c.descripcion}`.toLowerCase(), textos: { summary: c.summary, categoria: 'Aplicaciones Empresariales', descripcion: c.descripcion },
      esArrendamiento: false, fueraDeCriterio: false,
    });
    assert.deepEqual([r.tribu, r.squad, r.producto], [SIN_IDENTIFICAR, SIN_IDENTIFICAR, SIN_IDENTIFICAR], c.summary);
  }
});
const clasificar2026 = (summary, extra = {}) => clasificarSinSquadPorTexto({
  anio: 2026, texto: `${summary} ${extra.cuerpo || ''}`.toLowerCase(),
  textos: { summary, categoria: extra.categoria || '', descripcion: extra.descripcion || '', comentarios: '' },
  esArrendamiento: false, fueraDeCriterio: false,
});
test('2026: keywords de confianza media de Hogar, Autos y SOAT sobre el summary (MDSB-1177125, 1113344, 1182678, 1177123, 1110577, 1094780, 1075856)', () => {
  const casos = [
    ['No permite la descarga de la póliza HOGAR ERROR', 'Hogar', 'Vivienda', 'Hogar'],
    ['Error para emision de polizas hogar por Simon cotizadores', 'Hogar', 'Vivienda', 'Hogar'],
    ['Falla en la URL de mapas para hogar 109', 'Hogar', 'Vivienda', 'Hogar'],
    ['No permite la descarga de la póliza autos ERROR', 'Autos', 'Movilidad', 'Movilidad'],
    ['INC-SOFTWARE-SIMON - COTIZADORES-AUTOS', 'Autos', 'Movilidad', 'Movilidad'],
    ['No tengo la opción para cotizar autos', 'Autos', 'Movilidad', 'Movilidad'],
    ['Error Simón Autos - Envío de Link URL actualización de datos', 'Autos', 'Movilidad', 'Movilidad'],
    ['No abre el recaudo del SOAT', 'SOAT', 'Movilidad', 'Movilidad'],
  ];
  for (const [summary, producto, tribu, squad] of casos) {
    const r = clasificar2026(summary);
    assert.deepEqual([r.producto, r.tribu, r.squad], [producto, tribu, squad], summary);
  }
});
test('2026: la extensión de keywords media es solo del summary y solo de Hogar, Autos y SOAT', () => {
  assert.equal(identificarProductoMediaSummary2026('Error en proceso'), null);
  assert.equal(identificarProductoMediaSummary2026('falla de cumplimiento en el reporte'), null);
  assert.equal(identificarProductoMediaSummary2026('Error en pymes'), null);
  assert.equal(identificarProductoMediaSummary2026('sistema auto-completar'), null);
  assert.equal(identificarProductoMediaSummary2026('autoservicio de clientes'), null);
  assert.equal(identificarProductoMediaSummary2026('El hogareño'), null);
  // "hogar" solo en la descripción no clasifica en 2026 por la lista media (summary-only).
  const r = clasificar2026('Error en el proceso', { descripcion: 'el cliente reporta que la póliza hogar no carga', cuerpo: 'hogar' });
  assert.equal(identificarProductoMediaSummary2026('Error en el proceso'), null);
  assert.equal(r.producto, 'Hogar'); // lo recoge el último recurso ("póliza hogar"), no la lista media
});
test('2025 conserva su lista media completa; 2026 no toma otros productos de la lista media', () => {
  const r2025 = clasificar('Falla en cumplimiento');
  assert.equal(r2025.producto, 'Cumplimiento');
  const r2026 = clasificar2026('Falla en cumplimiento');
  assert.equal(r2026.producto, SIN_IDENTIFICAR);
});
test('Libertador/SAI 2025 sigue en Arrendamiento - SAI (criterio SAI, esArrendamiento)', () => {
  const r = clasificarSinSquadPorTexto({
    anio: 2025, texto: 'inc-software-sai facturación para el libertador', textos: { summary: 'INC-SOFTWARE-SAI Facturación para el Libertador' },
    esArrendamiento: true, fueraDeCriterio: false,
  });
  assert.deepEqual([r.tribu, r.squad, r.producto, r.plataforma], ['Arrendamiento', 'Arrendamiento - SAI', 'Arrendamiento', 'SAI']);
  const incidencia = { ...r, summary: 'INC-SOFTWARE-SAI Facturación para el Libertador', createdDate: '2025-04-01T10:00:00.000-0500', grupoAsignacion: 'Tribu de Desarrollo' };
  assert.equal(motivoExclusion(incidencia, {}), null);
});
test('dos mapas: "producto/prod/póliza N" usan COD_PRODUCTO y "ramo/sección/secc N" usan COD_SECC', () => {
  assert.equal(identificarProductoPorNumero('póliza 154'), 'Maquinaria');
  assert.equal(identificarProductoPorNumero('producto 445'), 'Cuotas al día');
  assert.equal(identificarProductoPorNumero('prod 40'), 'Transporte');
  assert.equal(identificarProductoPorNumero('ramo 39'), 'Agro');
  assert.equal(identificarProductoPorNumero('sección 23'), 'Hogar');
  assert.equal(identificarProductoPorNumero('secc 4'), 'Cumplimiento');
  assert.equal(identificarProductoPorNumero('Falla programa cb701008 ramo 5'), 'All Risk');
  assert.equal(identificarProductoPorNumero('póliza 99'), 'Zonas comunes');
  assert.equal(identificarProductoPorNumero('producto 237'), 'Equipo Electrónico');
  // el número de un mapa no vale para el otro: producto 5 y ramo 154 no existen
  assert.equal(identificarProductoPorNumero('producto 5'), null);
  assert.equal(identificarProductoPorNumero('ramo 154'), null);
});
test('códigos sin mapeo y números que no coinciden exactos no asignan producto', () => {
  for (const t of ['producto 500', 'prod 230', 'póliza 755', 'ramo 14', 'ramo 66', 'ramo 10', 'ramo 50', 'ramo 5x', 'producto 400', 'póliza 1000123456', 'póliza 154-123', 'póliza 9231234567', 'póliza 923-12345', 'póliza 41']) {
    assert.equal(identificarProductoPorNumero(t), null, t);
  }
});
test('mapas inyectables, marca "excluir" y restricción a productos permitidos', () => {
  const mapas = { productos: { 12: 'excluir', 152: 'Maquinaria' }, ramos: { 5: 'Autos' } };
  assert.equal(identificarProductoPorNumero('error ramo 5', mapas), 'Autos');
  assert.equal(identificarProductoPorNumero('error prod 152', mapas), 'Maquinaria');
  assert.equal(identificarProductoPorNumero('error producto 12', mapas), 'Vida');
  assert.equal(identificarProductoPorNumero('ramo 5', { productos: {}, ramos: {} }), null);
  assert.equal(identificarProductoPorNumero('póliza 154', undefined, new Set(['Hogar'])), null);
  assert.equal(identificarProductoPorNumero('póliza 154', undefined, new Set(['Maquinaria'])), 'Maquinaria');
});
test('MDSB-1123806 "póliza 154" (2026, squad vacío) → Vivienda / Decenal y Maquinaria / Maquinaria', () => {
  const summary = 'INC-SOFTWARE-SIMON WEB | Error deducible póliza 154  póliza 1000105019206 endoso 1';
  const r = clasificarSinSquadPorTexto({
    anio: 2026, texto: summary.toLowerCase(), textos: { summary, categoria: 'Aplicaciones Empresariales', descripcion: 'Indicar aplicación afectada: SIMON WEB\nReporte: Deducibles diferente en el PDF vs. Tronador' },
    esArrendamiento: false, fueraDeCriterio: false,
  });
  assert.deepEqual([r.tribu, r.squad, r.producto], ['Vivienda', 'Decenal y Maquinaria', 'Maquinaria']);
});
test('el producto derivado por código lleva su squad por defecto cuando el squad viene vacío', () => {
  const casos = [['producto 445', 'Cuotas al día', 'Copropiedades'], ['producto 99', 'Zonas comunes', 'Copropiedades'], ['ramo 39', 'Agro', 'Agro y Transporte'],
    ['producto 173', 'Pymes', 'Agro, Transporte y Pymes'], ['producto 200', 'Equipo Electrónico', 'Empresas'], ['ramo 5', 'All Risk', 'Empresas'],
    ['ramo 4', 'Cumplimiento', 'Cumplimiento'], ['producto 321', 'SOAT', 'Movilidad'], ['ramo 81', 'Decenal', 'Decenal y Maquinaria'], ['producto 100', 'Transporte', 'Agro y Transporte']];
  for (const [texto, producto, squad] of casos) {
    const r = clasificarSinSquadPorTexto({ anio: 2026, texto: `error ${texto}`, textos: { summary: `Error ${texto}` }, esArrendamiento: false, fueraDeCriterio: false });
    assert.deepEqual([r.producto, r.squad], [producto, squad], texto);
  }
  const sin = clasificarSinSquadPorTexto({ anio: 2026, texto: 'error producto 500 ramo 14', textos: { summary: 'Error producto 500 ramo 14' }, esArrendamiento: false, fueraDeCriterio: false });
  assert.equal(sin.producto, SIN_IDENTIFICAR);
});
test('squad válido sin producto: código/ramo y keywords restringidos al squad; sin señal, producto por defecto del squad', () => {
  const t = summary => ({ summary, categoria: '', descripcion: '', comentarios: '' });
  assert.equal(productoParaSquadSinProducto('Empresas', t('Error en póliza 200')), 'Equipo Electrónico');
  assert.equal(productoParaSquadSinProducto('Empresas', t('Falla ramo 39')), 'Agro');
  assert.equal(productoParaSquadSinProducto('Empresas', t('Falla en la póliza de cumplimiento')), 'Cumplimiento');
  assert.equal(productoParaSquadSinProducto('Empresas', t('Error en proceso')), 'All Risk');
  assert.equal(productoParaSquadSinProducto('Empresas', t('Error en producto 445')), 'All Risk'); // 445 es Cuotas al día: fuera de los productos de Empresas
  assert.equal(productoParaSquadSinProducto('Vivienda', t('Error en producto 445')), 'Cuotas al día');
  assert.equal(productoParaSquadSinProducto('Vivienda', t('Error en proceso')), 'Hogar');
  assert.equal(productoParaSquadSinProducto('Masivos Digitales', t('Error en proceso')), 'Hogar');
  assert.equal(productoParaSquadSinProducto('Agro, Transporte y Pymes', t('Error en proceso')), 'Pymes');
  assert.equal(productoParaSquadSinProducto('Agro, Transporte y Pymes', t('Error ramo 15')), 'Transporte');
  assert.equal(productoParaSquadSinProducto('Squad inexistente', t('Error')), null);
});
test('productos por defecto de cada squad válido', () => {
  const esperado = { 'Movilidad': 'Autos', 'Flex': 'Autos', 'Hogar': 'Hogar', 'Copropiedades': 'Cuotas al día', 'Obra al día, Cuotas al día': 'Cuotas al día',
    'Decenal y Maquinaria': 'Decenal', 'Masivos Digitales': 'Hogar', 'Vivienda': 'Hogar', 'Empresas': 'All Risk', 'Cumplimiento': 'Cumplimiento',
    'Agro y Transporte': 'Agro', 'Agro, Transporte y Pymes': 'Pymes', 'Pymes': 'Pymes', 'Arrendamiento - SAI': 'Arrendamiento' };
  assert.deepEqual(Object.keys(PRODUCTO_DEFAULT_SQUAD).sort(), Object.keys(esperado).sort());
  for (const [squad, producto] of Object.entries(esperado)) {
    assert.equal(PRODUCTO_DEFAULT_SQUAD[squad], producto, squad);
    assert.ok(PRODUCTOS_POR_SQUAD[squad].has(producto), squad);
  }
});
test('último recurso 2025-2026: producto inequívoco en descripción, aplicación afectada o categoría; ambiguo no asigna', () => {
  assert.equal(identificarProductoUltimoRecurso({ summary: 'Error', descripcion: 'Indicar aplicación afectada: Recaudo SOAT\nReporte: falla' }), 'SOAT');
  assert.equal(identificarProductoUltimoRecurso({ summary: 'Error', categoria: 'Aplicaciones Empresariales - Maquinaria' }), 'Maquinaria');
  assert.equal(identificarProductoUltimoRecurso({ summary: 'Error', descripcion: 'la póliza de autos y la póliza de hogar fallan' }), null);
  assert.equal(identificarProductoUltimoRecurso({ summary: 'Error', descripcion: 'Correo: soat@example.com\nNombres y Apellidos: Persona Prueba' }), null);
  assert.equal(identificarProductoUltimoRecurso({ summary: 'Error en producto 40 de la emisión' }), 'Transporte');
  assert.equal(identificarProductoUltimoRecurso({ summary: 'Error en proceso' }), null);
  const r = clasificar2026('INC-SOFTWARE-SIMON WEB', { descripcion: 'Indicar aplicación afectada: SIMON WEB\nReporte: la póliza decenal no imprime', cuerpo: 'la póliza decenal no imprime' });
  assert.deepEqual([r.tribu, r.squad, r.producto], ['Vivienda', 'Decenal y Maquinaria', 'Decenal']);
});
test('2024 no usa el último recurso (la Sin identificar de 2024 se excluye)', () => {
  const r = clasificarSinSquadPorTexto({
    anio: 2024, texto: 'error', textos: { summary: 'Error', descripcion: 'póliza decenal' }, esArrendamiento: false, fueraDeCriterio: true,
  });
  assert.equal(r.producto, SIN_IDENTIFICAR);
});
