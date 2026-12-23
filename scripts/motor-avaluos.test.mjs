/**
 * Pruebas unitarias de motor-avaluos.mjs. Ejecutar: npm test (node --test).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { esMotorAvaluos } from './motor-avaluos.mjs';

test('reconoce MOTOR Avalúos en sus variantes (summary)', () => {
  for (const s of ['INC-SOFTWARE-MOTOR- Avalúos', 'MOTOR Avaluos falla', 'motor-avaluos', 'Motor de Avalúos', 'MOTOR_AVALUOS', 'MOTOR  -  AVALÚOS']) {
    assert.equal(esMotorAvaluos({ summary: s }), true, s);
  }
});
test('reconoce MOTOR Avalúos en categoría y aplicación afectada', () => {
  assert.equal(esMotorAvaluos({ categoria: 'Aplicaciones Empresariales - MOTOR Avalúos' }), true);
  assert.equal(esMotorAvaluos({ descripcion: 'Indicar aplicación afectada: Motor de Avalúos\nOtro' }), true);
});
test('no reconoce Portal Avalúos, Avalúos suelto ni subcadenas', () => {
  for (const s of ['Portal Avalúos', 'INC-SOFTWARE-PORTAL AVALUOS', 'Avalúos', 'motorista avaluos', 'motor avaluosx']) {
    assert.equal(esMotorAvaluos({ summary: s }), false, s);
  }
  assert.equal(esMotorAvaluos({ descripcion: 'motor avaluos mencionado en el cuerpo' }), false);
});
