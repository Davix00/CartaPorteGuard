/** Tipos de remolque de c_SubTipoRem: los comunes primero, y cómo se dibuja cada uno. remolques.test compara la lista con el catálogo. */
export type Carroceria = 'caja' | 'redilas' | 'plataforma' | 'contenedor' | 'tanque' | 'tolva';

export interface TipoRemolque {
  clave: string;
  nombre: string;
  comun?: boolean;
  dibujo: Carroceria;
}

const t = (clave: string, nombre: string, dibujo: Carroceria = 'caja', comun = false): TipoRemolque => ({ clave, nombre, dibujo, ...(comun ? { comun } : {}) });

export const REMOLQUES: readonly TipoRemolque[] = [
  t('CTR007', 'Caja seca', 'caja', true),
  t('CTR021', 'Plataforma', 'plataforma', true),
  t('CTR010', 'Chasis portacontenedor', 'contenedor', true),
  t('CTR006', 'Caja refrigerada', 'caja', true),
  t('CTR028', 'Tanque', 'tanque', true),
  t('CTR029', 'Tolva', 'tolva', true),
  t('CTR024', 'Redilas', 'redilas', true),
  t('CTR009', 'Cama baja o cuello ganso', 'plataforma', true),
  t('CTR001', 'Caballete', 'plataforma'),
  t('CTR002', 'Caja'),
  t('CTR003', 'Caja abierta', 'redilas'),
  t('CTR004', 'Caja cerrada'),
  t('CTR005', 'Caja de recolección con cargador frontal'),
  t('CTR008', 'Caja transferencia'),
  t('CTR011', 'Convencional de chasis', 'plataforma'),
  t('CTR012', 'Equipo especial', 'plataforma'),
  t('CTR013', 'Estacas', 'redilas'),
  t('CTR014', 'Góndola madrina', 'redilas'),
  t('CTR015', 'Grúa industrial', 'plataforma'),
  t('CTR016', 'Grúa', 'plataforma'),
  t('CTR017', 'Integral'),
  t('CTR018', 'Jaula', 'redilas'),
  t('CTR019', 'Media redila', 'redilas'),
  t('CTR020', 'Pallet o celdillas', 'redilas'),
  t('CTR022', 'Plataforma con grúa', 'plataforma'),
  t('CTR023', 'Plataforma encortinada'),
  t('CTR025', 'Refrigerador'),
  t('CTR026', 'Revolvedora', 'tanque'),
  t('CTR027', 'Semicaja', 'redilas'),
  t('CTR031', 'Volteo', 'tolva'),
  t('CTR032', 'Volteo desmontable', 'tolva'),
];

export const remolque = (clave: string | undefined) => REMOLQUES.find((r) => r.clave === clave);
