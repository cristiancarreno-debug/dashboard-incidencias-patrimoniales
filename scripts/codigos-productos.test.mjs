/**
 * Pruebas de los mapas código → producto (productos y ramos) y del parser/constructor desde el CSV de la hoja de productos.
 * Ejecutar: npm test (node --test).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAPA_CODIGOS_PRODUCTO, PRODUCTOS_DASHBOARD, cargarMapaCodigos, validarMapaCodigos, validarMapas, parsearCsv, construirMapaCodigos } from './codigos-productos.mjs';
const HOJA = 'codigo_producto,codigo_seccion,nombre_producto,seccion\n40,15,TRANSPORTES AUTOMATICA,TRANSPORTES\n45,15,ESPECIFICAS,TRANSPORTES\n500,33,DESEMPLEO,DESEMPLEO\n923,923,OFERTAS,OFERTAS\n';
const EQUIVALENCIAS = { productos: { Transporte: [40, 45], Hogar: [923] }, ramos: { Transporte: [15], Hogar: [923] } };
const csvHoja = () => parsearCsv(readFileSync(new URL('./data/productos-hoja.csv', import.meta.url), 'utf8'));
test('los mapas vigentes son válidos y reproducen las equivalencias acordadas', () => {
  assert.deepEqual(cargarMapaCodigos(), MAPA_CODIGOS_PRODUCTO);
  validarMapas(MAPA_CODIGOS_PRODUCTO);
  const { productos, ramos } = MAPA_CODIGOS_PRODUCTO;
  assert.equal(Object.keys(productos).length, 71);
  assert.equal(Object.keys(ramos).length, 15);
  for (const [c, p] of [[103, 'Hogar'], [445, 'Cuotas al día'], [486, 'Cumplimiento'], [65, 'Decenal'], [237, 'Equipo Electrónico'], [150, 'All Risk'], [321, 'SOAT'], [154, 'Maquinaria'], [777, 'Pymes'], [99, 'Zonas comunes'], [110, 'Agro'], [910, 'Transporte']]) assert.equal(productos[c], p, `producto ${c}`);
  for (const [c, p] of [[23, 'Hogar'], [37, 'Cumplimiento'], [81, 'Decenal'], [65, 'Decenal'], [3, 'Equipo Electrónico'], [5, 'All Risk'], [321, 'SOAT'], [8, 'Maquinaria'], [39, 'Agro'], [11, 'Agro'], [2, 'Transporte']]) assert.equal(ramos[c], p, `ramo ${c}`);
  for (const c of [500, 501, 506, 507, 230, 213, 248, 755, 790, 120, 136, 36, 335, 336, 356, 116]) assert.equal(productos[c], undefined, `producto ${c} sin mapeo`);
  for (const c of [14, 66, 10, 33, 7, 12, 36, 335, 336, 356, 16]) assert.equal(ramos[c], undefined, `ramo ${c} sin mapeo`);
  for (const mapa of [productos, ramos]) for (const p of Object.values(mapa)) assert.ok(PRODUCTOS_DASHBOARD.includes(p), p);
});
test('el JSON vigente coincide con lo que genera la hoja CSV y la tabla de equivalencias', () => {
  const equivalencias = JSON.parse(readFileSync(new URL('./data/equivalencias-productos.json', import.meta.url), 'utf8'));
  const r = construirMapaCodigos(csvHoja(), equivalencias);
  assert.deepEqual([r.invalidas, r.desconocidos, r.conflictos], [[], [], []]);
  assert.deepEqual(r.mapas, MAPA_CODIGOS_PRODUCTO);
});
test('validarMapaCodigos / validarMapas rechazan códigos no numéricos, productos desconocidos y mapas faltantes', () => {
  assert.throws(() => validarMapaCodigos({ A1: 'Autos' }), /no numérico/);
  assert.throws(() => validarMapaCodigos({ 1: 'Bicicletas' }), /desconocido/);
  assert.deepEqual(validarMapaCodigos({ 1: 'excluir', 2: 'Autos' }), { 1: 'excluir', 2: 'Autos' });
  assert.throws(() => validarMapas({ productos: {} }), /ramos/);
});
test('parsearCsv: encabezado, comillas con comas, comillas escapadas, CRLF, BOM, separador ";" y filas vacías', () => {
  assert.deepEqual(parsearCsv('codigo,nombre\n40,"Transporte, mercancías"\n5,"Dice ""Auto"""\n\n'), [['codigo', 'nombre'], ['40', 'Transporte, mercancías'], ['5', 'Dice "Auto"']]);
  assert.deepEqual(parsearCsv('\uFEFFcodigo;nombre\r\n40;Hogar\r\n'), [['codigo', 'nombre'], ['40', 'Hogar']]);
  assert.deepEqual(parsearCsv(' 7 , Autos \n'), [['7', 'Autos']]);
});
test('construirMapaCodigos: genera los dos mapas e informa los códigos de la hoja sin mapeo', () => {
  const r = construirMapaCodigos(parsearCsv(HOJA), EQUIVALENCIAS);
  assert.deepEqual(r.mapas, { productos: { 40: 'Transporte', 45: 'Transporte', 923: 'Hogar' }, ramos: { 15: 'Transporte', 923: 'Hogar' } });
  assert.deepEqual(r.sinMapeo, { productos: ['500'], ramos: ['33'] });
  assert.deepEqual([r.invalidas, r.desconocidos, r.conflictos], [[], [], []]);
});
test('construirMapaCodigos: informa filas inválidas, códigos inexistentes en la hoja y conflictos', () => {
  const filas = parsearCsv(`${HOJA}abc,5,X,Y\n`);
  const r = construirMapaCodigos(filas, { productos: { Transporte: [40, 999], Hogar: [40] }, ramos: {} });
  assert.equal(r.invalidas.length, 1);
  assert.deepEqual(r.desconocidos, [{ mapa: 'productos', codigo: '999' }]);
  assert.deepEqual(r.conflictos, [{ mapa: 'productos', codigo: '40', productos: ['Transporte', 'Hogar'] }]);
  assert.equal(r.mapas.productos[40], 'Transporte');
});
test('construirMapaCodigos rechaza una equivalencia con producto que no es del dashboard', () => {
  assert.throws(() => construirMapaCodigos(parsearCsv(HOJA), { productos: { Bicicletas: [40] }, ramos: {} }), /desconocido/);
});
