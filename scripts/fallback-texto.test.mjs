/**
 * Pruebas unitarias de fallback-texto.mjs y del contexto fuerte de Cuotas al día. Ejecutar: npm test (node --test).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificarSinSquadPorTexto, identificarProductoConfianzaMedia, identificarProductoGeneral } from './fallback-texto.mjs';
import { mencionaCuotasAlDia, determinarProductoDentroDeSquad, SIN_IDENTIFICAR } from './squads.mjs';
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
