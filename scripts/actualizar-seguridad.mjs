// Descarga las alertas de viaje oficiales de Estados Unidos y Canadá y escribe fuentes/seguridad.csv.
// Uso: node scripts/actualizar-seguridad.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bajar = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const [us, ca] = await Promise.all([
  bajar('https://cadataapi.state.gov/api/TravelAdvisories'),
  bajar('https://data.international.gc.ca/travel-voyage/index-alpha-eng.json'),
]);
const paises = JSON.parse(fs.readFileSync(path.join(RAIZ, 'docs/datos/datos.json'), 'utf8')).paises;
const eeuu = {};
for (const a of us) {
  const iso = /destination\.(\w{3})\.html/.exec(a.Link)?.[1].toUpperCase(), n = /Level (\d)/.exec(a.Title)?.[1];
  // Kosovo usa otro código, y Palestina sale en dos avisos: queda el más alto.
  const id = { XKS: 'XKX', XGZ: 'PSE', XWB: 'PSE' }[iso] || iso;
  if (id && n && !(eeuu[id]?.n >= +n)) eeuu[id] = { n: +n, f: (a.Updated || a.Published || '').slice(0, 10) };
}
const filas = paises.map((p) => {
  const u = eeuu[p.id], c = ca.data[p.iso2];
  return [p.id, u?.n ?? '', u?.f ?? '', c ? c['advisory-state'] + 1 : '', c ? c['date-published'].date.slice(0, 10) : '', c ? c.eng['url-slug'] : ''].join(';');
});
fs.writeFileSync(path.join(RAIZ, 'fuentes/seguridad.csv'), ['iso3;eeuu;fecha_eeuu;canada;fecha_canada;pagina_canada', ...filas].join('\n') + '\n');
console.log(`${filas.length} países, sin EE. UU.: ${paises.filter((p) => !eeuu[p.id]).map((p) => p.id)}, sin Canadá: ${paises.filter((p) => !ca.data[p.iso2]).map((p) => p.id)}`);
