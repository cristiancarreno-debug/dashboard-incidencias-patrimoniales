/**
 * Pruebas unitarias de exclusiones.mjs. Ejecutar: npm test (node --test).
 * Las descripciones son sintéticas (sin datos personales) y reproducen la estructura del formulario de la mesa.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIN_IDENTIFICAR } from './squads.mjs';
import { MOTIVO, motivoExclusion, esPipol, adfATextoPlano, anioCreacion, limpiarDescripcion } from './exclusiones.mjs';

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
