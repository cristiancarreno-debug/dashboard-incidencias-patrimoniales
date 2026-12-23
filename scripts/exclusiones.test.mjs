/**
 * Pruebas unitarias de exclusiones.mjs. Ejecutar: npm test (node --test).
 * Las descripciones son sintéticas (sin datos personales) y reproducen la estructura del formulario de la mesa.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIN_IDENTIFICAR } from './squads.mjs';
import { MOTIVO, motivoExclusion, esPipol, esCia2, contieneCia2, esOracleIpmStelent, esAppSinTribu, esAppBatch, adfATextoPlano, anioCreacion, limpiarDescripcion } from './exclusiones.mjs';

const SIN = { producto: SIN_IDENTIFICAR, tribu: SIN_IDENTIFICAR, squad: SIN_IDENTIFICAR };
const CLASIFICADA = { producto: 'Autos', tribu: 'Movilidad', squad: 'Movilidad' };
const PLANTILLA = [
  '**Datos Contacto:**', 'Nombres y Apellidos: Persona Prueba', 'Correo electrónico: persona@example.com',
  '**Segundo filtro**', 'Tipo de aplicación: APP_WEB', 'Indicar aplicación afectada: SIMON TEXTO TRONADOR',
  'Se realizan pruebas desde otro equipo para descartar. Sí o No: No', 'Se realiza mantenimiento al navegador. Sí o No: si',
].join('\n');

const PYG_DESCARGA = `${PLANTILLA}\n**Procedimientos Adicionales Relacionar la transacción (paso a paso ) en la cual se genera el error.**funcionario indica que cuando descarga el PYG no le abre de forma correcta\n**Procedimientos**\nse toma equipo remoto\nse realiza configuración de permisos de escritura desde temp`;
const PYG_ACCESO = `${PLANTILLA}\n**Reporte**: No puedo abrir en tronador PYG de los clientes, y como director comercial debo tener acceso para analizar solicitudes de descuentos en pólizas de salud, vida y autos, ya que me genera el siguiente aviso de error:\nSe toma equipo en remoto, se realiza soporte básico al equipo, pero la falla persiste.`;
const NEGOCIO = `${PLANTILLA}\n**Reporte**: “error en tesorería“ La póliza multirriesgo fue anulada desde inicio de vigencia y la factura quedó con valor errado.`;

const inc = (extra) => ({ key: 'MDSB-1', summary: 'INC-SOFTWARE-TRONADOR', createdDate: '2026-03-17T08:55:44.293-0500', grupoAsignacion: 'Tribu de Desarrollo', ...CLASIFICADA, ...extra });

test('ejemplo MDSB-1004245 (PYG no abre) se descarta por equipos/accesos', () => {
  const i = inc({ ...SIN, summary: 'INC-SOFTWARE- Error WUT-105 — CP999100 Tronador   P&G' });
  assert.equal(motivoExclusion(i, { descripcion: PYG_DESCARGA }), MOTIVO.EQUIPOS_ACCESOS);
});

test('ejemplo MDSB-1016069 (no puedo abrir PYG, requiere acceso) se descarta aunque mencione pólizas', () => {
  const i = inc({ ...SIN, createdDate: '2026-04-06T18:02:02.636-0500', summary: 'WUT-118: El archivo de Application Server no existe-Tronador P&G' });
  assert.equal(motivoExclusion(i, { descripcion: PYG_ACCESO }), MOTIVO.EQUIPOS_ACCESOS);
});

test('Sin identificar 2025/2026 de proceso de negocio se conserva', () => {
  for (const createdDate of ['2025-06-01T10:00:00.000-0500', '2026-02-01T10:00:00.000-0500']) {
    assert.equal(motivoExclusion(inc({ ...SIN, createdDate }), { descripcion: NEGOCIO }), null);
  }
});

test('la plantilla del formulario no dispara equipos/accesos en un ticket de negocio', () => {
  assert.equal(motivoExclusion(inc({ ...SIN }), { descripcion: PLANTILLA }), null);
  assert.ok(!limpiarDescripcion(PLANTILLA).includes('equipo'));
});

test('correos y URLs de contacto no cuentan como señal (p. ej. gmail.com)', () => {
  const descripcion = `${PLANTILLA}\ncontacto@gmail.com\nhttps://example.com/gmail/login\nSe presenta error 95 al imprimir el avalúo.`;
  assert.equal(motivoExclusion(inc({ ...SIN }), { descripcion }), null);
});

test('un término de negocio veta el descarte aunque haya señal de acceso', () => {
  const descripcion = `${PLANTILLA}\nNo puedo abrir la cotización, error al emitir la póliza.`;
  assert.equal(motivoExclusion(inc({ ...SIN }), { descripcion }), null);
});

test('el grupo Gestor de Usuarios descarta si no hay términos de negocio', () => {
  const i = inc({ ...SIN, grupoAsignacion: 'Gestor de Usuarios' });
  assert.equal(motivoExclusion(i, { descripcion: 'Usuario se comunica informando que no puede ingresar a la aplicación.' }), MOTIVO.EQUIPOS_ACCESOS);
});

test('Sin identificar creada en 2024 se excluye, incluso con contenido de negocio', () => {
  const i = inc({ ...SIN, createdDate: '2024-11-26T16:24:51.605-0500' });
  assert.equal(motivoExclusion(i, { descripcion: NEGOCIO }), MOTIVO.SIN_IDENTIFICAR_2024);
});

test('Sin identificar solo en producto o solo en squad también cuenta', () => {
  const created = { createdDate: '2024-05-02T09:00:00.000-0500' };
  assert.equal(motivoExclusion(inc({ ...created, producto: SIN_IDENTIFICAR }), {}), MOTIVO.SIN_IDENTIFICAR_2024);
  assert.equal(motivoExclusion(inc({ ...created, squad: SIN_IDENTIFICAR }), {}), MOTIVO.SIN_IDENTIFICAR_2024);
});

test('una incidencia 2024 ya identificada no se excluye', () => {
  assert.equal(motivoExclusion(inc({ createdDate: '2024-05-02T09:00:00.000-0500' }), { descripcion: NEGOCIO }), null);
});

test('una incidencia identificada de 2025/2026 con señal de acceso no se descarta (la regla es solo para Sin identificar)', () => {
  assert.equal(motivoExclusion(inc({}), { descripcion: PYG_ACCESO }), null);
});

test('PIPOL y SOFTWARE PIPOL se excluyen de cualquier año y clasificación', () => {
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-PIPOL-CH' }), {}), MOTIVO.PIPOL);
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-Pipol-CH', createdDate: '2024-01-10T10:00:00.000-0500' }), {}), MOTIVO.PIPOL);
  assert.equal(motivoExclusion(inc({ summary: 'Falla en el ingreso a pipol' }), {}), MOTIVO.PIPOL);
  const descripcion = 'Tipo de aplicación: APP_WEB\nIndicar aplicación afectada: SOFTWARE PIPOL\nCantidad de usuarios afectados: 1';
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-OTRO', ...SIN }), { descripcion }), MOTIVO.PIPOL);
});

test('PIPOL tiene prioridad sobre Sin identificar 2024', () => {
  assert.equal(motivoExclusion(inc({ ...SIN, summary: 'INC-SOFTWARE-PIPOL-CH', createdDate: '2024-02-01T10:00:00.000-0500' }), {}), MOTIVO.PIPOL);
});

test('palabras parecidas a PIPOL no se excluyen', () => {
  for (const summary of ['INC-SOFTWARE-PIPOLINO', 'Error en TIPOL de póliza', 'Pipolar reporte', 'ESPIPOL']) {
    assert.equal(esPipol({ summary }, ''), false, summary);
  }
  assert.equal(esPipol({ summary: 'INC-SOFTWARE-TRONADOR' }, 'Indicar aplicación afectada: SIMON WEB\nmenciona pipol en el cuerpo'), false);
});

test('adfATextoPlano conserva una línea por bloque', () => {
  const adf = { type: 'doc', content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Indicar aplicación afectada: PIPOL' }, { type: 'hardBreak' }, { type: 'text', text: 'Otra línea' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Reporte' }] },
  ] };
  assert.deepEqual(adfATextoPlano(adf).split('\n').filter(Boolean), ['Indicar aplicación afectada: PIPOL', 'Otra línea', 'Reporte']);
  assert.equal(adfATextoPlano(null), '');
});

test('anioCreacion usa el año de la fecha de Jira', () => {
  assert.equal(anioCreacion('2024-12-31T23:30:00.000-0500'), 2024);
  assert.equal(anioCreacion(undefined), null);
});

const CLAVE_ASESOR = [
  '**Datos de contacto**', 'Nombres y Apellidos: Persona Prueba', 'Código vendedor con el que se autentica en Simón: No indica.',
  '**Reporte**', 'El usuario se comunica con la mesa de ayuda debido a que presenta inconvenientes con la clave de asesor, indicando que no le permite acceder o utilizar correctamente el servicio de **SIMON Servicio**.',
  'Se recopilan los datos del asesor y se procede a escalar el caso.', '**Datos del asesor:**', 'Código de asesor: 12345',
].join('\n');
test('ejemplo MDSB-1074973 (clave de asesor) se descarta aunque el summary diga "Cotizadores"', () => {
  const i = inc({ ...SIN, createdDate: '2026-07-08T11:14:58.610-0500', summary: 'INC-SOFTWARE-SIMON - Cotizadores ' });
  assert.equal(motivoExclusion(i, { descripcion: CLAVE_ASESOR }), MOTIVO.EQUIPOS_ACCESOS);
});
test('nombres de módulo en el summary (Cotizadores, SIMON WEB EMISION) no vetan; el proceso de negocio sí', () => {
  const acceso = 'No puedo ingresar, olvidé mi contraseña.';
  assert.equal(motivoExclusion(inc({ ...SIN, summary: 'INC-SOFTWARE-SIMON WEB EMISION-TRONADOR' }), { descripcion: acceso }), MOTIVO.EQUIPOS_ACCESOS);
  assert.equal(motivoExclusion(inc({ ...SIN, summary: 'INC-SOFTWARE-SIMON - Cotizadores' }), { descripcion: `${acceso}\nError al cotizar la póliza.` }), null);
  assert.equal(motivoExclusion(inc({ ...SIN, summary: 'INC-SOFTWARE-SIMON - Cotizadores' }), { descripcion: `${acceso}\nLa cotización queda en blanco.` }), null);
});
test('CIA 2 se reconoce con variantes de espacios, guion y mayúsculas', () => {
  for (const t of ['CIA 2', 'cia2', 'CIA-2', 'CIA  2', 'Cia_2', 'TRONADOR CIA 2', 'Aplicaciones Empresariales - TRONADOR CIA 2', 'CIA 2-3', 'CIA 2 Y 3']) {
    assert.equal(contieneCia2(t), true, t);
  }
});
test('CIA 2 no coincide con CIA 3, CIA 20 ni subcadenas', () => {
  for (const t of ['TRONADOR CIA 3', 'CIA 20', 'CIA 23', 'ASOCIA 2', 'ASOCIA2', 'CIA 2A', 'CIA', 'MAGICIA 2', '', null, undefined]) {
    assert.equal(contieneCia2(t), false, String(t));
  }
});
test('CIA 2 se excluye de cualquier año y clasificación según categoría, summary o aplicación afectada', () => {
  const categoria = 'Aplicaciones Empresariales - TRONADOR CIA 2';
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-TRONADOR PYG' }), { categoria }), MOTIVO.CIA2);
  assert.equal(motivoExclusion(inc({ ...SIN, summary: 'INC-SOFTWARE-TRONADOR PYG' }), { categoria }), MOTIVO.CIA2);
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-TRONADOR CIA 2', createdDate: '2024-03-01T10:00:00.000-0500' }), {}), MOTIVO.CIA2);
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-OTRO' }), { descripcion: 'Indicar aplicación afectada: TRONADOR CIA2\nReporte: error' }), MOTIVO.CIA2);
});
test('CIA 2: TRONADOR CIA 3 y menciones en el cuerpo se conservan', () => {
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-TRONADOR CIA 3' }), { categoria: 'Aplicaciones Empresariales - TRONADOR CIA 3' }), null);
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-TRONADOR' }), { descripcion: 'Indicar aplicación afectada: TRONADOR\nReporte: pasó igual que en CIA 2' }), null);
  assert.equal(esCia2({ summary: 'INC-SOFTWARE-ASOCIA 2' }, '', 'Aplicaciones Empresariales'), false);
});
test('CIA 2 tiene prioridad sobre Sin identificar 2024 y PIPOL tiene prioridad sobre CIA 2', () => {
  assert.equal(motivoExclusion(inc({ ...SIN, summary: 'TRONADOR CIA 2', createdDate: '2024-02-01T10:00:00.000-0500' }), {}), MOTIVO.CIA2);
  assert.equal(motivoExclusion(inc({ summary: 'PIPOL CIA 2' }), {}), MOTIVO.PIPOL);
});
const ACCESO_PYG = [
  '**Reporte**: recibí el acceso a PYG hace poco y sigue presentando error. Recibí el acceso a PYG, sin embargo al realizar el proceso como indica el instructivo y querer visualizar el archivo o descargarlo presento error.',
].join('\n');
test('ejemplo MDSB-1158803 (recibí el acceso a PYG) se descarta por accesos sin depender de CIA 2', () => {
  const i = inc({ ...SIN, createdDate: '2026-06-10T09:00:00.000-0500', summary: 'RECIBI EL ACCESO A PYG HACE POCO Y SIGUE PRESENTANDO ERROR' });
  assert.equal(motivoExclusion(i, { descripcion: `${PLANTILLA}\n${ACCESO_PYG}` }), MOTIVO.EQUIPOS_ACCESOS);
  assert.equal(motivoExclusion(i, { descripcion: `${PLANTILLA}\n${ACCESO_PYG}`, categoria: 'Aplicaciones Empresariales - TRONADOR CIA 2' }), MOTIVO.CIA2);
});
test('señales de acceso a PYG: solo la descarga/visualización también basta; un error de negocio las veta', () => {
  const i = inc({ ...SIN, summary: 'INC-SOFTWARE-TRONADOR' });
  assert.equal(motivoExclusion(i, { descripcion: 'Presento error al visualizar el archivo del PYG.' }), MOTIVO.EQUIPOS_ACCESOS);
  assert.equal(motivoExclusion(i, { descripcion: 'Al descargar el PYG sale error y no abre.' }), MOTIVO.EQUIPOS_ACCESOS);
  assert.equal(motivoExclusion(i, { descripcion: 'Recibí el acceso, pero la factura de la póliza anulada sale con valor errado.' }), null);
});
test('Oracle IPM / Stelent / Stellent: variantes y MDSB-1113280', () => {
  for (const t of ['INC-SOFTWARE-Oracle IPM - Stelent-CH', 'Oracle IPM', 'ORACLE-IPM', 'INC-SOFTWARE-STELENT', 'Stellent no funciona', 'stéllent']) {
    assert.equal(esOracleIpmStelent({ summary: t }, ''), true, t);
  }
  const i = inc({ ...SIN, summary: 'Stellent no funciona al tratar de consultar' });
  assert.equal(motivoExclusion(i, { categoria: 'Aplicaciones Empresariales - Oracle IPM - Stelent' }), MOTIVO.APPS_OTRA_TRIBU);
  assert.equal(motivoExclusion(i, {}), MOTIVO.APPS_OTRA_TRIBU);
});
test('Oracle IPM / Stelent se excluye de cualquier año y clasificación (Cumplimiento, Pymes, Autos)', () => {
  for (const clasif of [{ producto: 'Cumplimiento', tribu: 'Empresas', squad: 'Cumplimiento' }, { producto: 'Pymes', tribu: 'Empresas', squad: 'Pymes' }, CLASIFICADA]) {
    for (const createdDate of ['2024-03-01T10:00:00.000-0500', '2025-08-01T10:00:00.000-0500', '2026-02-01T10:00:00.000-0500']) {
      assert.equal(motivoExclusion(inc({ ...clasif, createdDate, summary: 'INC-SOFTWARE-Oracle IPM - Stelent' }), {}), MOTIVO.APPS_OTRA_TRIBU);
    }
  }
});
test('IPM suelto solo cuenta en la categoría o junto a Oracle; sin subcadenas', () => {
  assert.equal(esOracleIpmStelent({ summary: 'Error IPM al cotizar' }, ''), false);
  assert.equal(esOracleIpmStelent({ summary: 'INC-SOFTWARE-TRONADOR' }, '', 'Aplicaciones Empresariales - IPM'), true);
  for (const t of ['SIPMA', 'IPMX', 'Stelenta', 'Oracle Forms', 'Estellent']) assert.equal(esOracleIpmStelent({ summary: t }, ''), false, t);
  assert.equal(esOracleIpmStelent({ summary: 'INC-SOFTWARE-TRONADOR' }, '', 'Aplicaciones Empresariales'), false);
  assert.equal(motivoExclusion(inc({ summary: 'X' }), { descripcion: 'Indicar aplicación afectada: Oracle IPM\nReporte' }), MOTIVO.APPS_OTRA_TRIBU);
});
test('CIA 2 y CIA 3 a la vez se excluyen', () => {
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-TRONADOR CIA 2 y CIA 3' }), {}), MOTIVO.CIA2);
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-TRONADOR' }), { categoria: 'Aplicaciones Empresariales - TRONADOR CIA 3', descripcion: 'Indicar aplicación afectada: TRONADOR CIA 2 - CIA 3' }), MOTIVO.CIA2);
});
test('Portal Avalúos, Tienda Seguros y Cien Cuadras se excluyen de cualquier año y clasificación', () => {
  for (const summary of ['INC-SOFTWARE-Portal Avalúos', 'INC-SOFTWARE-Portal Avaluos', 'INC-SOFTWARE-PORTAL  AVALUOS', 'INC-SOFTWARE-Portal-Avalúos', 'Portal_Avaluos', 'INC-SOFTWARE-TIENDA SEGUROS', 'Falla Tienda seguros', 'INC-SOFTWARE-Tienda Seguros Digital-MASTER', 'INC-SOFTWARE-Cien Cuadras', 'INC-SOFTWARE-100 Cuadras']) {
    for (const createdDate of ['2024-03-01T10:00:00.000-0500', '2026-02-01T10:00:00.000-0500']) {
      assert.equal(motivoExclusion(inc({ summary, createdDate }), {}), MOTIVO.APPS_SIN_TRIBU, summary);
      assert.equal(motivoExclusion(inc({ ...SIN, summary, createdDate }), {}), MOTIVO.APPS_SIN_TRIBU, summary);
    }
  }
  assert.equal(motivoExclusion(inc({ summary: 'X' }), { categoria: 'Aplicaciones Empresariales - Portal Avalúos' }), MOTIVO.APPS_SIN_TRIBU);
  assert.equal(motivoExclusion(inc({ summary: 'X' }), { descripcion: 'Indicar aplicación afectada: Tienda Seguros\nReporte' }), MOTIVO.APPS_SIN_TRIBU);
});
test('Avalúos, Tienda Seguros y Cien Cuadras: sin subcadenas ni palabras comunes', () => {
  for (const t of ['MOTOR- Avalúos', 'INC-SOFTWARE-Avalúos', 'Avaluos', 'Portal Avalúo', 'Portalavaluos', 'Portal Avaluosa', 'No se puede cargar el avalúo', 'Imprimir avalúo', 'Ciencuadras', 'Mi tienda de seguros Hogar', 'Tienda', 'Seguros', 'Cuadras', 'Reavaluos', 'Avaluosa', 'Cien cuadrasX']) {
    assert.equal(esAppSinTribu({ summary: t }, ''), false, t);
  }
  assert.equal(esAppSinTribu({ summary: 'INC-SOFTWARE-TRONADOR' }, 'Indicar aplicación afectada: SIMON\nel cliente compró en Tienda Seguros'), false);
});
test('"MOTOR- Avalúos" (MDSB-655784, Vivienda) y "Avalúos" suelto se conservan; Portal Avalúos se excluye', () => {
  const vivienda = { producto: 'Hogar', tribu: 'Vivienda', squad: 'Vivienda' };
  assert.equal(motivoExclusion(inc({ ...vivienda, summary: 'MOTOR- Avalúos' }), { categoria: 'Aplicaciones Empresariales - MOTOR- Avalúos' }), null);
  assert.equal(motivoExclusion(inc({ ...vivienda, summary: 'Avalúos' }), { descripcion: 'Indicar aplicación afectada: Avalúos\nReporte' }), null);
  assert.equal(motivoExclusion(inc({ ...vivienda, summary: 'Portal Avalúos' }), {}), MOTIVO.APPS_SIN_TRIBU);
});
test('prioridad: PIPOL y CIA 2 antes que apps de otra tribu; Oracle IPM antes que sin tribu', () => {
  assert.equal(motivoExclusion(inc({ summary: 'PIPOL Stelent' }), {}), MOTIVO.PIPOL);
  assert.equal(motivoExclusion(inc({ summary: 'CIA 2 Stelent' }), {}), MOTIVO.CIA2);
  assert.equal(motivoExclusion(inc({ summary: 'Stelent Tienda Seguros' }), {}), MOTIVO.APPS_OTRA_TRIBU);
});

test('app-batch: excluye "SIMON TEXTO TRONADOR BATCH" de cualquier año y clasificación (MDSB-1074793)', () => {
  const desc = 'Tipo de aplicación: APP_DESKTOP\nIndicar aplicación afectada: SIMON TEXTO TRONADOR BATCH\nCantidad de usuarios afectados: 1';
  const summary = 'TRONADOR BATCH  AJDESTE1 CB508153 Refacturación Libranzas';
  for (const createdDate of ['2024-03-01T10:00:00.000-0500', '2025-06-01T10:00:00.000-0500', '2026-07-08T09:16:34.386-0500']) {
    assert.equal(motivoExclusion(inc({ ...CLASIFICADA, summary, createdDate }), { descripcion: desc }), MOTIVO.APP_BATCH);
    assert.equal(motivoExclusion(inc({ ...SIN, summary, createdDate }), { descripcion: desc }), MOTIVO.APP_BATCH);
  }
});
test('app-batch: variantes de mayúsculas, tildes, espacios y guiones', () => {
  for (const app of ['simon texto tronador batch', 'Simon  Texto   Tronador  Batch ', 'SIMON-TEXTO-TRONADOR-BATCH', 'SIMON_TEXTO_TRONADOR_BATCH', 'SIMÓN TEXTO TRONADOR BATCH']) {
    assert.equal(esAppBatch({ summary: 'X' }, `Indicar aplicación afectada: ${app}\nReporte`), true, app);
  }
  assert.equal(motivoExclusion(inc({ summary: 'INC-SOFTWARE-SIMON TEXTO TRONADOR BATCH' }), {}), MOTIVO.APP_BATCH);
  assert.equal(motivoExclusion(inc({ summary: 'X' }), { categoria: 'Aplicaciones - Simon Texto Tronador Batch' }), MOTIVO.APP_BATCH);
});
test('app-batch: NO excluye "SIMON TEXTO TRONADOR" sin BATCH ni otras aplicaciones SIMON (MDSB-1158803)', () => {
  for (const app of ['SIMON TEXTO TRONADOR', 'SIMON TEXTO TRONADOR BATCHES', 'SIMON WEB EMISION', 'SIMON', 'SIMON TEXTO BATCH', 'TRONADOR BATCH']) {
    assert.equal(esAppBatch({ summary: 'X' }, `Indicar aplicación afectada: ${app}\nReporte`), false, app);
    assert.equal(motivoExclusion(inc({ ...CLASIFICADA, summary: 'Error en cotización' }), { descripcion: `Indicar aplicación afectada: ${app}` }), null, app);
  }
  assert.equal(motivoExclusion(inc({ ...CLASIFICADA, summary: 'X' }), { descripcion: PLANTILLA }), null);
});
