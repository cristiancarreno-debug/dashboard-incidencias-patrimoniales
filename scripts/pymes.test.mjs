/**
 * Pruebas de pymes.mjs. Ejecutar: npm test (node --test). Textos sintéticos sin datos personales.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ticketMencionaPymes, productoPorMencionPymes } from './pymes.mjs';
import { derivarTribuSquadPorProducto } from './squads.mjs';
const PLANTILLA = ['**Datos Contacto:**', 'Nombres y Apellidos: Persona Prueba', 'Correo electrónico: persona@pymes.com', '**Segundo filtro**', 'Indicar aplicación afectada: SIMON'].join('\n');
test('mención solo en el cuerpo (descripción) cuenta y deriva a Pymes / "Agro, Transporte y Pymes" / Empresas', () => {
  const descripcion = `${PLANTILLA}\n**Reporte**: la cotización de Pymes no deja emitir`;
  assert.equal(ticketMencionaPymes({ summary: 'INC-SOFTWARE-SIMON', descripcion }), true);
  assert.deepEqual(derivarTribuSquadPorProducto('Pymes'), { tribu: 'Empresas', squad: 'Agro, Transporte y Pymes' });
});
test('cuenta en summary, categoría, aplicación afectada y comentarios', () => {
  assert.equal(ticketMencionaPymes({ summary: 'Falla PYMES' }), true);
  assert.equal(ticketMencionaPymes({ categoria: 'Aplicaciones Empresariales - Pyme' }), true);
  assert.equal(ticketMencionaPymes({ descripcion: 'Indicar aplicación afectada: Tronador Pymes\nReporte' }), true);
  assert.equal(ticketMencionaPymes({ comentarios: 'Se valida con el equipo de pymes' }), true);
});
test('"pymes" en correo, URL o dominio no cuenta', () => {
  assert.equal(ticketMencionaPymes({ descripcion: `${PLANTILLA}\n**Reporte**: error al emitir` }), false);
  assert.equal(ticketMencionaPymes({ descripcion: 'Reporte: ver https://portal.pymes.example/x y escribir a ana@pymes.co' }), false);
  assert.equal(ticketMencionaPymes({ descripcion: 'Reporte: visitar www.pymes.com.co' }), false);
  assert.equal(ticketMencionaPymes({ comentarios: 'Firma: soporte@pymes.com' }), false);
});
test('líneas de plantilla no cuentan; sin subcadenas', () => {
  assert.equal(ticketMencionaPymes({ descripcion: 'Nombres y Apellidos: Pymes SA\nCiudad: Cali' }), false);
  for (const t of ['Pymesx', 'olympymes', 'Autos', '']) assert.equal(ticketMencionaPymes({ summary: t }), false, t);
  assert.equal(ticketMencionaPymes(), false);
});
test('salvaguarda: con producto ya detectado la mención de Pymes en el cuerpo no cambia nada', () => {
  const textos = { summary: 'INC-SOFTWARE-SIMON', descripcion: 'Reporte: el cliente también tiene pólizas de Pymes' };
  assert.equal(productoPorMencionPymes('Hogar', textos), 'Hogar');
  assert.equal(productoPorMencionPymes('All Risk', textos), 'All Risk');
  assert.equal(productoPorMencionPymes(null, textos), 'Pymes');
  assert.equal(productoPorMencionPymes(null, { descripcion: 'Reporte: error' }), null);
});
