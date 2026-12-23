export type Producto =
  | 'Autos' | 'SOAT' | 'Hogar' | 'Cumplimiento'
  | 'Obra al día' | 'Cuotas al día' | 'Zonas comunes'
  | 'Pymes' | 'Decenal' | 'Agro' | 'Arrendamiento'
  | 'Transporte' | 'Maquinaria' | 'All Risk' | 'Equipo Electrónico'
  | 'Sin identificar';
export type Tribu =
  | 'Movilidad'
  | 'Vivienda'
  | 'Empresas'
  | 'Arrendamiento'
  | 'Sin identificar';
export type Squad =
  | 'Decenal y Maquinaria' | 'Hogar' | 'Copropiedades'
  | 'Masivos Digitales' | 'Vivienda' | 'Obra al día, Cuotas al día'
  | 'Movilidad' | 'Flex'
  | 'Empresas' | 'Cumplimiento' | 'Agro y Transporte'
  | 'Agro, Transporte y Pymes' | 'Pymes'
  | 'Arrendamiento - SAI'
  | 'Sin identificar';
export type RangoResolucion =
  | 'Mismo día'
  | '1-2 días'
  | '3-7 días'
  | '1-2 semanas'
  | '2-4 semanas'
  | 'Más de 4 semanas';

export interface IncidenciaClasificada {
  key: string;
  summary: string;
  status: string;
  assignee: string | null;
  createdDate: string;
  resolvedDate: string | null;
  producto: Producto;
  tribu: Tribu;
  squad: Squad;
  plataforma: string;
  edadDias: number;
  rangoResolucion: RangoResolucion | null;
  grupoAsignacion: string;
  jiraUrl: string;
}

export interface MetricaMensual {
  mes: string;
  abiertas: number;
  cerradas: number;
  pendientes: number;
}

export interface MetricaAnual {
  anio: number;
  totalCreadas: number;
  totalCerradas: number;
  porcentajeCierre: number;
  promedioDiasAtencion: number;
  incidenciaMasAntigua: number;
}

export interface ConcentracionPlataforma {
  plataforma: string;
  cantidad: number;
  porcentaje: number;
}

export interface DistribucionRango {
  rango: RangoResolucion;
  cantidad: number;
  porcentaje: number;
}

export interface PlataformaMensual {
  mes: string;
  plataforma: string;
  cantidad: number;
}

export interface FiltrosIncidencias {
  tribus?: string[];
  squads?: string[];
  productos?: string[];
  plataformas?: string[];
  fechaDesde?: string;
  fechaHasta?: string;
}
