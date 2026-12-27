/**
 * Catálogos del SAT que la herramienta sí consulta (los demás del Excel no afectan ningún resultado,
 * así que no se ofrecen en el reporte). Si se empieza a usar otro, va aquí.
 */
export const CATALOGOS = [
  { id: 'c_ClaveProdServCP', nombre: 'Claves de productos', ejemplo: '25172003' },
  { id: 'c_MaterialPeligroso', nombre: 'Materiales peligrosos (clave ONU)', ejemplo: '1950' },
  { id: 'c_TipoEmbalaje', nombre: 'Embalajes', ejemplo: '4G' },
  { id: 'c_ConfigAutotransporte', nombre: 'Configuración del vehículo', ejemplo: 'T3S2' },
  { id: 'c_SubTipoRem', nombre: 'Tipos de remolque', ejemplo: 'CTR004' },
  { id: 'c_TipoPermiso', nombre: 'Permisos de la SICT', ejemplo: 'TPAF01' },
] as const;

export type IdCatalogo = (typeof CATALOGOS)[number]['id'];
