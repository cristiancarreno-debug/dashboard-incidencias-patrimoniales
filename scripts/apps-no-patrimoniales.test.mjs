/**
 * Pruebas unitarias de apps-no-patrimoniales.mjs (textos sintéticos). Ejecutar: npm test (node --test).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { appNoPatrimonial, APPS_NO_PATRIMONIALES, APPS_SOLO_SIN_IDENTIFICAR } from './apps-no-patrimoniales.mjs';
import { normalizarTexto } from './exclusiones.mjs';
const idDe = (summary, extra = {}) => appNoPatrimonial({ summary: normalizarTexto(summary), categoria: normalizarTexto(extra.categoria), afectada: normalizarTexto(extra.afectada) })?.id ?? null;
test('apps libres: el nombre cuenta en cualquier parte del summary (sin tildes ni mayúsculas, guiones o espacios)', () => {
  const casos = {
    'INC-SOFTWARE-Portales ARL': 'portales-arl', 'falla Sisalud': 'sisalud', 'falla Línea Médica': 'linea-medica',
    'Error RIPS en carga': 'rips', 'INC-SOFTWARE-Securitas': 'securitas', 'Revisión SARLAFT_ Reportes': 'sarlaft',
    'INC-SOFTWARE-Google Workspace': 'google-workspace', 'cuenta G-Suite bloqueada': 'google-workspace',
    'INC-SOFTWARE-PURE CLOUD': 'pure-cloud', 'caída de PureCloud': 'pure-cloud', 'Conexión Genesys': 'genesys',
    'INC-SOFTWARE-Bizagi': 'bizagi', 'usuarios con acceso a Go AnyWhere': 'goanywhere', 'Bloqueo de usuario - Multiclaves': 'multiclaves',
    'INC-SOFTWARE-Smartbot': 'smartbot', 'INC-SOFTWARE-Imagine': 'imagine', 'facturas en Saghi': 'saghi',
    'INC-SOFTWARE-SunSystems': 'sunsystems', 'INC-SOFTWARE-E-MASIVOS': 'e-masivos', 'INC-SOFTWARE-EMASIVOS': 'e-masivos',
    'INC-SOFTWARE-Magneto': 'magneto', 'falla en reportería de Autorizaciones Web': 'autorizaciones-web', 'INC-SOFTWARE-ESAGO': 'esago',
  };
  for (const [summary, id] of Object.entries(casos)) assert.equal(idDe(summary), id, summary);
});
test('apps contextuales: cuentan en summary de incidente de software, en la aplicación afectada o en la categoría', () => {
  const casos = {
    'INC-SOFTWARE-ARL': 'arl', 'INC - Falla ARL - MASIVO': 'arl', 'INC-SOFTWARE-SIMON WEB EMISION-TRONADOR ARL': 'arl', 'INC-SOFTWARE-CAI WEB': 'cai',
    'INC-SOFTWARE-IDM': 'idm', 'INC-SOFTWARE-BIRC': 'birc', 'INC-SOFTWARE-Huella-MASTER': 'huella', 'INC-SOFTWARE-JIRA': 'jira',
    'INC-SOFTWARE-Navegadores - Chrome': 'chrome', 'INC-SOFTWARE-Pago en Línea': 'pago-en-linea', 'NC-SOFTWARE-Pago en Linea': 'pago-en-linea',
    'INC-SOFTWARE-Tronador Tesorería': 'tronador-tesoreria', 'INC-SOFTWARE-Finanseguros-CH': 'finanseguros', 'DRP-INC-SOFTWARE-Securitas pensiones': 'securitas',
    'INC-SOFTWARE-Accionistas': 'accionistas', 'INC-SOFTWARE-Conglomerado': 'conglomerado', 'INC-SOFTWARE-Centralizador': 'centralizador',
    'INC-SOFTWARE-Davivienda': 'davivienda', 'INC-SOFTWARE-Q&A': 'q&a',
  };
  for (const [summary, id] of Object.entries(casos)) assert.equal(idDe(summary), id, summary);
  assert.equal(idDe('Error', { afectada: 'CAI' }), 'cai');
  assert.equal(idDe('Error', { categoria: 'Aplicaciones Empresariales - Jira' }), 'jira');
  assert.equal(idDe('Error', { afectada: 'Huella' }), 'huella');
});
test('apps contextuales: el texto libre NO cuenta (Jira, ARL, CAI, IDM, BIRC, Huella, Chrome, Pago en Línea)', () => {
  const libres = [
    'Error en Jira No se envía Solicitud de transferencia', 'Reapertura jira MDSB-769295', 'no puede usar pagina para arl', 'Novedad Ingreso CAI',
    'Error al abrir Simon en Chrome', 'Falla en el pago en línea de la póliza SOAT', 'no me permite guardar bitácoras en huella',
    'ERROR EN LA CONSULTA DE LOS PDF EN EL BIRC', 'Error cotizador autos davivienda', 'Revisar IDM del usuario',
    'ERROR LISTADO EMISION ARRENDAMIENTO CUENTA 4102 - JIRA MDSB-660076',
  ];
  for (const summary of libres) assert.equal(idDe(summary), null, summary);
});
test('palabra completa: "ARL", "CAI", "IDM", "RIPS" no coinciden dentro de otras palabras', () => {
  for (const summary of ['INC-SOFTWARE-CARLOS', 'INC-SOFTWARE-PARLAMENTO', 'INC-SOFTWARE-CAIDA', 'INC-SOFTWARE-IDMX', 'Error TRIPS', 'INC-SOFTWARE-Imaginex', 'INC-SOFTWARE-Huellas digitales ARLA']) {
    assert.equal(idDe(summary), null, summary);
  }
});
test('productos y aplicaciones de Patrimoniales no coinciden', () => {
  for (const summary of ['INC-SOFTWARE-SIMON - Cotizadores', 'INC-SOFTWARE-TRONADOR CIA 3', 'INC-SOFTWARE-Póliza Digital', 'INC-SOFTWARE-Oficina Virtual', 'INC-SOFTWARE-SAI WEB', 'Pago de póliza Autos', 'INC-SOFTWARE-Decenal']) {
    assert.equal(idDe(summary), null, summary);
  }
});
test('lista cerrada: ids únicos y apps solo-Sin identificar existentes en la lista', () => {
  const ids = APPS_NO_PATRIMONIALES.map(a => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of APPS_SOLO_SIN_IDENTIFICAR) assert.ok(ids.includes(id), id);
});
