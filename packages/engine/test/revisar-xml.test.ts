/** Revisor de lotes (scripts/revisar-xml.ts) con los XML ficticios de src/xml/__fixtures__. */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearRevisor, informe, revisarCarpeta, type Conteos } from '../scripts/revisar-xml.ts';

const FIXTURES = fileURLToPath(new URL('../src/xml/__fixtures__/', import.meta.url));
const SCRIPT = fileURLToPath(new URL('../scripts/revisar-xml.ts', import.meta.url));
const ejemplos = readdirSync(FIXTURES).filter((f) => f.endsWith('.xml'));
const leer = (f: string) => readFileSync(join(FIXTURES, f), 'utf8');

let raiz = '';
let conteos: Conteos;
let salida = '';

beforeAll(() => {
  raiz = mkdtempSync(join(tmpdir(), 'ccp-lote-secreto-'));
  const sub = join(raiz, 'CLIENTE PRIVADO', 'enero');
  mkdirSync(sub, { recursive: true });
  ejemplos.forEach((f, i) => copyFileSync(join(FIXTURES, f), join(sub, `factura ${i}.xml`)));
  writeFileSync(join(raiz, 'MAYUSCULAS.XML'), `\uFEFF${leer('correcto.xml')}`);
  writeFileSync(join(raiz, '._correcto.xml'), 'basura de macOS');
  writeFileSync(join(sub, '._otro.xml'), leer('correcto.xml'));
  writeFileSync(join(raiz, 'notas.txt'), leer('correcto.xml'));
  writeFileSync(join(raiz, 'roto.xml'), '<cfdi:Comprobante Nombre="PERSONA SECRETA"><PERSONASECRETA>');
  writeFileSync(join(raiz, 'ajeno.xml'), '<PERSONASECRETA/>');
  // Reglas cuyo título sí cita el dato: placa y nombre del operador.
  const conDatos = leer('correcto.xml').replace('PlacaVM="71AB2C"', 'PlacaVM="71-SECRETA-2C"').replace(/\s+NumLicencia="[^"]*"/, '');
  writeFileSync(join(raiz, 'con-datos.xml'), conDatos);
  conteos = revisarCarpeta(raiz, crearRevisor());
  salida = informe(conteos);
}, 60_000);
afterAll(() => rmSync(raiz, { recursive: true, force: true }));

describe('conteos', () => {
  it('entra a las subcarpetas, acepta .XML e ignora «._» y lo que no es XML', () => {
    expect(conteos.archivos).toBe(ejemplos.length + 4);
  });
  it('cada archivo cae en un solo grupo', () => {
    const sinRevisar = [...conteos.sinRevisar.values()].reduce((a, b) => a + b, 0);
    expect(conteos.sinErrores + conteos.conErrores + sinRevisar).toBe(conteos.archivos);
    expect(Object.fromEntries(conteos.sinRevisar)).toEqual({ 'XML mal formado': 1, 'no es un CFDI': 1, 'sin complemento Carta Porte': 1 });
  });
  it('cuenta cada regla con su código del SAT', () => {
    const de = (regla: string) => conteos.reglas.filter((r) => r.regla === regla).map((r) => [r.severidad, r.codigoSat, r.veces]);
    expect(de('placa-formato')).toEqual([['error', null, expect.any(Number)]]);
    expect(de('licencia-falta')).toEqual([['error', 'CP196', expect.any(Number)]]);
    expect(de('num-total')[0]?.[1]).toBe('CP154');
  });
});

describe('privacidad', () => {
  it('solo salen números, códigos del SAT, identificadores de regla y textos fijos', () => {
    const fijas = /^(?: *\d+ {2}(?:archivos XML|sin errores|con errores|sin revisar: [a-zA-Zá-ú0-9 ]+|(?:error|advertencia|nota) +(?:CP\d{3})? +[a-z][a-z-]*)|Veces que sale cada regla:|)$/;
    for (const linea of salida.split('\n')) expect(linea).toMatch(fijas);
  });
  it('no sale ningún dato de los XML, ni nombres de archivo o carpeta', () => {
    const datos = new Set<string>();
    for (const f of ejemplos) {
      // Se saltan los números y las palabras cortas del catálogo («Sí», «3.1»), que no identifican a nadie.
      for (const [, v] of leer(f).matchAll(/="([^"]{5,})"/g)) if (v && !/^[\d.]+$/.test(v)) datos.add(v);
    }
    expect([...datos]).toEqual(expect.arrayContaining(['EKU9003173C9', '71AB2C', 'TRANSPORTES DE PRUEBA'])); // sí se están buscando datos
    for (const d of [...datos, 'SECRET', 'PRIVADO', 'factura', 'enero', 'MAYUSCULAS', 'roto', 'ajeno', basename(raiz)]) expect(salida.toLowerCase()).not.toContain(d.toLowerCase());
  });
});

describe('desde la terminal', () => {
  const correr = (carpeta?: string) => {
    const env = { ...process.env };
    delete env.CCP_XML_PRIVADOS;
    if (carpeta !== undefined) env.CCP_XML_PRIVADOS = carpeta;
    return spawnSync(process.execPath, [SCRIPT], { env, encoding: 'utf8' });
  };
  it('sin la variable se omite, sin fallar', () => {
    const r = correr();
    expect([r.status, r.stdout.trim()]).toEqual([0, 'Se omite: define CCP_XML_PRIVADOS con la carpeta de los XML.']);
  });
  it('si la carpeta no existe, falla sin decir la ruta', () => {
    const r = correr(join(raiz, 'CARPETA SECRETA'));
    expect(r.status).toBe(1);
    expect(r.stdout + r.stderr).not.toContain('SECRETA');
  });
  it('imprime lo mismo que el informe', () => {
    const r = correr(raiz);
    expect([r.status, r.stderr, r.stdout.trimEnd()]).toEqual([0, '', salida]);
  }, 60_000);
});
