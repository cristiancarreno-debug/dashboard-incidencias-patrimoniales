import type { Producto, Tribu, Squad } from '../types';

/** Valor para lo que no se puede asociar a un squad/tribu/producto definido. */
export const SIN_IDENTIFICAR = 'Sin identificar';

/** Squad (canónico, igual que scripts/squads.mjs) → tribu. La tribu siempre se deriva del squad. */
export const SQUAD_TRIBU_MAP: Record<Exclude<Squad, 'Sin identificar'>, Exclude<Tribu, 'Sin identificar'>> = {
  'Decenal y Maquinaria': 'Vivienda',
  'Hogar': 'Vivienda',
  'Copropiedades': 'Vivienda',
  'Masivos Digitales': 'Vivienda',
  'Vivienda': 'Vivienda',
  'Obra al día, Cuotas al día': 'Vivienda',
  'Movilidad': 'Movilidad',
  'Flex': 'Movilidad',
  'Empresas': 'Empresas',
  'Cumplimiento': 'Empresas',
  'Agro y Transporte': 'Empresas',
  'Agro, Transporte y Pymes': 'Empresas',
  'Pymes': 'Empresas',
  'Arrendamiento - SAI': 'Arrendamiento',
};

/** Producto → squad por defecto (cuando Jira no informa squad). */
export const PRODUCTO_SQUAD_MAP: Record<Exclude<Producto, 'Sin identificar'>, Exclude<Squad, 'Sin identificar'>> = {
  'Autos': 'Movilidad',
  'SOAT': 'Movilidad',
  'Hogar': 'Hogar',
  'Obra al día': 'Copropiedades',
  'Cuotas al día': 'Copropiedades',
  'Zonas comunes': 'Copropiedades',
  'Decenal': 'Decenal y Maquinaria',
  'Maquinaria': 'Decenal y Maquinaria',
  'Pymes': 'Pymes',
  'Cumplimiento': 'Cumplimiento',
  'Agro': 'Agro y Transporte',
  'Transporte': 'Agro y Transporte',
  'All Risk': 'Empresas',
  'Equipo Electrónico': 'Empresas',
  'Arrendamiento': 'Arrendamiento - SAI',
};

/** Producto → tribu, derivada del squad por defecto del producto. */
export const PRODUCTO_TRIBU_MAP = Object.fromEntries(
  Object.entries(PRODUCTO_SQUAD_MAP).map(([producto, squad]) => [producto, SQUAD_TRIBU_MAP[squad]]),
) as Record<Exclude<Producto, 'Sin identificar'>, Exclude<Tribu, 'Sin identificar'>>;

export const PRODUCTOS = Object.keys(PRODUCTO_SQUAD_MAP) as Exclude<Producto, 'Sin identificar'>[];

export const TRIBUS: Exclude<Tribu, 'Sin identificar'>[] = [
  'Movilidad', 'Vivienda', 'Empresas', 'Arrendamiento',
];

export const SQUADS = Object.keys(SQUAD_TRIBU_MAP) as Exclude<Squad, 'Sin identificar'>[];

export const PLATAFORMAS = [
  'Simon Cotizadores', 'Simon WEB', 'Tronador', 'SAI',
  'Jelpit Conjuntos', 'Plataforma Constructor', 'Plataforma agro',
  'Estudio Digital', 'Portal de pagos', 'Arcgis', 'Biometría facial',
  'Simon Ventas', 'Obra al día', 'Datamart', 'Sios',
];
