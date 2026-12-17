/**
 * Corre el `engine.js` ORIGINAL (sin señal de empresa) sobre una lista de
 * descripciones y guarda su resultado, para la prueba de paridad del port.
 *
 * Uso:
 *   node packages/engine/scripts/linea-base-original.mjs <engine.js> <carpeta data/> <entrada.json> <salida.json>
 *
 * - `<entrada.json>`: arreglo de objetos con `descripcion` (o de strings).
 * - `<salida.json>`: [{ descripcion, leido, correcciones, top3: [{ clave, compat, mp }] }]
 *
 * Las descripciones de casos privados NUNCA deben guardarse dentro del repo:
 * la salida va a una carpeta externa y la prueba de paridad la lee de ahí.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const [enginePath, dataDir, entrada, salida] = process.argv.slice(2);
if (!enginePath || !dataDir || !entrada || !salida) {
  console.error('Uso: node linea-base-original.mjs <engine.js> <carpeta data/> <entrada.json> <salida.json>');
  process.exit(1);
}

const require = createRequire(import.meta.url);
const E = require(resolve(enginePath));
const leer = (p) => JSON.parse(readFileSync(p, 'utf8'));
E.load(leer(join(dataDir, 'catalogo.json')), leer(join(dataDir, 'diccionario.json')));

const casos = leer(entrada).map((c) => (typeof c === 'string' ? c : c.descripcion));
const out = casos.map((descripcion) => {
  const r = E.classify(descripcion, 8);
  return {
    descripcion,
    leido: r.head.join(' '),
    correcciones: r.fixes,
    top3: r.list.slice(0, 3).map((x) => ({ clave: x.code, compat: x.score, mp: x.mp })),
  };
});
writeFileSync(resolve(salida), JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log(`${out.length} casos → ${resolve(salida)}`);
