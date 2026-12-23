/**
 * Pruebas unitarias de squads.mjs. Ejecutar: npm test (node --test).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarSquad, tribuDeSquad, resolverSquad, derivarTribuSquadPorProducto,
  determinarProductoDentroDeSquad, SQUAD_TRIBU, mencionaPymes, squadParaPymesSinHijo,
} from './squads.mjs';

test('variantes de Decenal y Maquinaria se unifican', () => {
  for (const v of ['Decenal, Maquinaria', 'Decenal y maquinaria', 'DECENAL Y MAQUINARIA', ' maquinaria y decenal ']) {
    assert.equal(normalizarSquad(v), 'Decenal y Maquinaria', v);
  }
});

test('combinados de Empresas se unifican sin importar orden', () => {
  for (const v of ['Pymes, Agro y Transporte', 'agro, transporte y pymes', 'Agro, Transporte y Pymes']) {
    assert.equal(normalizarSquad(v), 'Agro, Transporte y Pymes', v);
  }
  assert.equal(normalizarSquad('Transporte y Agro'), 'Agro y Transporte');
  assert.equal(normalizarSquad('Cuotas al día, Obra al día'), 'Obra al día, Cuotas al día');
});

test('Arrendamiento - SAI es válido y admite guiones/espacios equivalentes', () => {
  for (const v of ['Arrendamiento - SAI', 'arrendamiento – sai', 'Arrendamiento—SAI', 'Arrendamiento-SAI']) {
    assert.equal(normalizarSquad(v), 'Arrendamiento - SAI', v);
  }
  assert.equal(tribuDeSquad('Arrendamiento - SAI'), 'Arrendamiento');
});

test('Arrendamiento - Plataformas digitales y Arrendamiento a secas se excluyen', () => {
  assert.equal(normalizarSquad('Arrendamiento – Plataformas digitales'), null);
  assert.equal(normalizarSquad('Arrendamiento - Plataformas digitales'), null);
  assert.equal(normalizarSquad('Arrendamiento'), null);
  assert.deepEqual(resolverSquad('Arrendamiento', 'Arrendamiento – Plataformas digitales'),
    { estado: 'excluido', valor: 'Arrendamiento – Plataformas digitales' });
});

test('El Libertador y otros squads fuera de lista se excluyen', () => {
  assert.equal(normalizarSquad('El Libertador'), null);
  assert.equal(resolverSquad('Empresas', 'El Libertador').estado, 'excluido');
  assert.equal(resolverSquad('COREX', null).estado, 'excluido');
});

test('Flex -> Movilidad y producto Autos/SOAT por keywords', () => {
  assert.equal(normalizarSquad('FLEX'), 'Flex');
  assert.equal(tribuDeSquad('Flex'), 'Movilidad');
  assert.equal(determinarProductoDentroDeSquad('Flex', 'falla cotizador'), 'Autos');
  assert.equal(determinarProductoDentroDeSquad('Flex', 'error en SOAT'), 'SOAT');
});

test('squad vacío usa fallback por producto o Sin identificar', () => {
  assert.deepEqual(resolverSquad(null, null), { estado: 'vacio' });
  assert.deepEqual(derivarTribuSquadPorProducto('Autos'), { tribu: 'Movilidad', squad: 'Movilidad' });
  assert.deepEqual(derivarTribuSquadPorProducto('All Risk'), { tribu: 'Empresas', squad: 'Empresas' });
  assert.deepEqual(derivarTribuSquadPorProducto('Arrendamiento'), { tribu: 'Arrendamiento', squad: 'Arrendamiento - SAI' });
  assert.deepEqual(derivarTribuSquadPorProducto('Sin identificar'), { tribu: 'Sin identificar', squad: 'Sin identificar' });
});

test('padre tribu sin hijo cuenta como squad homónimo; Masivos Digitales y Decenal pasan a Vivienda', () => {
  assert.deepEqual(resolverSquad('Vivienda', null), { estado: 'valido', squad: 'Vivienda' });
  assert.equal(tribuDeSquad('Masivos Digitales'), 'Vivienda');
  assert.equal(tribuDeSquad(normalizarSquad('Decenal, Maquinaria')), 'Vivienda');
});

test('producto dentro del squad: Masivos Digitales, Vivienda, Empresas y Vida', () => {
  assert.equal(determinarProductoDentroDeSquad('Masivos Digitales', 'cotizador hogar'), 'Hogar');
  assert.equal(determinarProductoDentroDeSquad('Masivos Digitales', 'tienda seguros'), 'Sin identificar');
  assert.equal(determinarProductoDentroDeSquad('Masivos Digitales', 'vida deudor'), 'Vida');
  assert.equal(determinarProductoDentroDeSquad('Vivienda', 'obra al día falla'), 'Obra al día');
  assert.equal(determinarProductoDentroDeSquad('Vivienda', 'tronador'), 'Sin identificar');
  assert.equal(determinarProductoDentroDeSquad('Empresas', 'all risk'), 'All Risk');
  assert.equal(determinarProductoDentroDeSquad('Agro, Transporte y Pymes', 'pymes'), 'Pymes');
});

test('todo squad válido tiene tribu y producto resoluble', () => {
  for (const squad of Object.keys(SQUAD_TRIBU)) {
    assert.ok(tribuDeSquad(squad));
    assert.ok(determinarProductoDentroDeSquad(squad, 'x'));
  }
});
test('mencionaPymes: palabra completa, sin tildes ni mayúsculas, sin subcadenas', () => {
  for (const t of ['TRONADOR CIA 3-PYMES', 'SIMON - Cotizadores Tranquilidad Pymes', 'pyme', 'PYMES+digital', 'Pymes y Hogar']) assert.equal(mencionaPymes(t), true, t);
  for (const t of ['Pymesx', 'olympymes', 'Autos', '', null]) assert.equal(mencionaPymes(t), false, String(t));
});
test('squad vacío con Pymes inferido por texto → "Agro, Transporte y Pymes" (tribu Empresas)', () => {
  assert.deepEqual(derivarTribuSquadPorProducto('Pymes'), { tribu: 'Empresas', squad: 'Agro, Transporte y Pymes' });
  assert.deepEqual(derivarTribuSquadPorProducto('Agro'), { tribu: 'Empresas', squad: 'Agro y Transporte' });
});
test('padre "Empresas" sin hijo y producto Pymes → squad "Agro, Transporte y Pymes"; el resto no cambia', () => {
  const squad = resolverSquad('Empresas', null).squad;
  const producto = determinarProductoDentroDeSquad(squad, 'inc-software-tronador cia 3-pymes');
  assert.equal(producto, 'Pymes');
  assert.equal(squadParaPymesSinHijo(squad, producto, true), 'Agro, Transporte y Pymes');
  assert.equal(tribuDeSquad('Agro, Transporte y Pymes'), 'Empresas');
  assert.equal(squadParaPymesSinHijo('Empresas', 'All Risk', true), 'Empresas');
  assert.equal(squadParaPymesSinHijo('Empresas', 'Pymes', false), 'Empresas');
  assert.equal(squadParaPymesSinHijo('Hogar', 'Pymes', true), 'Hogar');
  assert.equal(squadParaPymesSinHijo('Pymes', 'Pymes', true), 'Pymes');
});
