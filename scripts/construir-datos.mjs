// Arma docs/datos/datos.json a partir de fuentes/*.csv y de APIs públicas.
// Uso: node scripts/construir-datos.mjs [carpeta-cache]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = process.argv[2];
const csv = (f) => {
  const [cab, ...filas] = fs.readFileSync(path.join(RAIZ, 'fuentes', f), 'utf8').trim().split(/\r?\n/);
  const k = cab.split(';');
  return filas.map((l) => Object.fromEntries(l.split(';').map((v, i) => [k[i], v])));
};
async function traer(nombre, url) {
  const f = CACHE && path.join(CACHE, nombre);
  if (f && fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${url} respondió ${r.status}`);
  const t = await r.text();
  if (f) { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(f, t); }
  return t;
}

// Categorías del Programa de Comparación Internacional (Banco Mundial, 2021)
const CAT = { general: '1000000', hogar: '9100000', alimentos: '1101000', restaurantes: '1111000', vivienda: '9060000' };
const icpUrl = (s) => `https://api.worldbank.org/v2/sources/90/country/all/series/${s}/classification/PX.WL/time/YR2021/data?format=json&per_page=500`;
const [fxT, pppT, paisesT, codT, bmT, ...icpT] = await Promise.all([
  traer('fx.json', 'https://open.er-api.com/v6/latest/USD'),
  traer('imf_ppp.xml', 'https://api.imf.org/external/sdmx/2.1/data/WEO/.PPPEX.A?startPeriod=2021&endPeriod=2027'),
  traer('countries.json', 'https://api.worldbank.org/v2/country?format=json&per_page=400'),
  traer('codes.json', 'https://cdn.jsdelivr.net/npm/i18n-iso-countries@7/codes.json'),
  traer('bigmac.csv', 'https://raw.githubusercontent.com/TheEconomist/big-mac-data/master/output-data/big-mac-full-index.csv'),
  ...Object.values(CAT).map((s) => traer(`icp_${s}.json`, icpUrl(s))),
]);

const fx = JSON.parse(fxT);
const tasa = fx.rates;
const ppp = {};
for (const m of pppT.matchAll(/<Series([^>]*)>([\s\S]*?)<\/Series>/g)) {
  const c = /COUNTRY="([^"]+)"/.exec(m[1])?.[1];
  if (!c) continue;
  ppp[c] = {};
  for (const o of m[2].matchAll(/<Obs([^>]*)\/>/g)) {
    ppp[c][/TIME_PERIOD="(\d+)"/.exec(o[1])?.[1]] = +/OBS_VALUE="([^"]+)"/.exec(o[1])?.[1];
  }
}
const icp = {};
Object.keys(CAT).forEach((k, i) => {
  icp[k] = {};
  for (const d of JSON.parse(icpT[i]).source.data) if (d.value != null) icp[k][d.variable.find((v) => v.concept === 'Country').id] = d.value;
});
const wb = Object.fromEntries(JSON.parse(paisesT)[1].map((c) => [c.id, c]));
const cod = Object.fromEntries(JSON.parse(codT).map((c) => [c[1], c]));
cod.XKX = ['XK', 'XKX', null];
const bm = {};
{
  const l = bmT.trim().split(/\r?\n/).map((x) => x.split(','));
  const ult = l.at(-1)[0];
  for (const r of l) if (r[0] === ult) bm[r[1]] = { local: +r[4], fecha: ult };
}

// Ciudad de llegada cuando el aeropuerto principal no está en la capital, y coordenadas que faltan.
const CIUDAD = {
  USA: ['Miami', 25.79, -80.29], BRA: ['São Paulo', -23.43, -46.47], CAN: ['Toronto', 43.68, -79.63], AUS: ['Sídney', -33.95, 151.18],
  NZL: ['Auckland', -37.01, 174.79], TUR: ['Estambul', 41.26, 28.74], CHN: ['Shanghái', 31.14, 121.81], ZAF: ['Johannesburgo', -26.14, 28.25],
  ARE: ['Dubái', 25.25, 55.36], CHE: ['Zúrich', 47.46, 8.55], VNM: ['Ho Chi Minh', 10.82, 106.65], MAR: ['Casablanca', 33.37, -7.59],
  KAZ: ['Almaty', 43.35, 77.04], NGA: ['Lagos', 6.58, 3.32], TZA: ['Dar es-Salam', -6.88, 39.2], ISR: ['Tel Aviv', 32.01, 34.89],
  MMR: ['Rangún', 16.91, 96.13], TWN: ['Taipéi', 25.08, 121.23], HKG: ['Hong Kong', 22.31, 113.91], MAC: ['Macao', 22.15, 113.59],
  PSE: ['Amán', 31.72, 35.99], ECU: ['Quito', -0.13, -78.36], BOL: ['Santa Cruz', -17.64, -63.14], BEN: ['Cotonú', 6.36, 2.38],
  HND: ['San Pedro Sula', 15.45, -87.92], IDN: ['Bali', -8.75, 115.17], MCO: ['Niza', 43.66, 7.22],
  CIV: ['Abiyán', 5.26, -3.93], NRU: ['Yaren', -0.55, 166.92], TUV: ['Funafuti', -8.52, 179.2], YEM: ['Adén', 12.83, 45.03],
};
// Capitales que el Banco Mundial da en inglés.
const EN_ESPANOL = { 'Mexico City': 'Ciudad de México', 'Guatemala City': 'Ciudad de Guatemala', 'San Jose': 'San José', 'Panama City': 'Ciudad de Panamá', Havana: 'La Habana', 'Port-au-Prince': 'Puerto Príncipe', 'Port-of-Spain': 'Puerto España', Belmopan: 'Belmopán', Nassau: 'Nasáu', 'Saint George\'s': 'Saint George', Asuncion: 'Asunción', 'Port Moresby': 'Puerto Moresby', 'Port-Vila': 'Port Vila', Brussels: 'Bruselas', Sofia: 'Sofía', Prague: 'Praga', Berlin: 'Berlín', Tallinn: 'Tallin', Dublin: 'Dublín', Athens: 'Atenas', Paris: 'París', Vilnius: 'Vilna', Luxembourg: 'Luxemburgo', Valletta: 'La Valeta', Amsterdam: 'Ámsterdam', Warsaw: 'Varsovia', Lisbon: 'Lisboa', Bucharest: 'Bucarest', Ljubljana: 'Liubliana', Chisinau: 'Chisináu', Skopje: 'Skopie', Tirane: 'Tirana', Belgrade: 'Belgrado', London: 'Londres', Monaco: 'Mónaco', Moscow: 'Moscú', Tbilisi: 'Tiflis', Yerevan: 'Ereván', Baku: 'Bakú', Bishkek: 'Biskek', Dushanbe: 'Dusambé', Ashgabat: 'Asjabad', Tashkent: 'Taskent', Ulaanbaatar: 'Ulán Bator', Tokyo: 'Tokio', Seoul: 'Seúl', Jakarta: 'Yakarta', 'Phnom Penh': 'Nom Pen', Vientiane: 'Vientián', 'New Delhi': 'Nueva Delhi', Dhaka: 'Daca', Kathmandu: 'Katmandú', Thimphu: 'Timbu', Male: 'Malé', Tehran: 'Teherán', Baghdad: 'Bagdad', Amman: 'Amán', Damascus: 'Damasco', Riyadh: 'Riad', Muscat: 'Mascate', 'Kuwait City': 'Ciudad de Kuwait', Algiers: 'Argel', Tunis: 'Túnez', Cairo: 'El Cairo', Tripoli: 'Trípoli', Nouakchott: 'Nuakchot', Lome: 'Lomé', Ouagadougou: 'Uagadugú', Bissau: 'Bisáu', Conakry: 'Conakri', Accra: 'Acra', Yaounde: 'Yaundé', 'N\'Djamena': 'Yamena', Kinshasa: 'Kinsasa', Gaborone: 'Gaborone', Bujumbura: 'Buyumbura', 'Sao Tome': 'Santo Tomé', Vienna: 'Viena', Copenhagen: 'Copenhague', Reykjavik: 'Reikiavik', Rome: 'Roma', Stockholm: 'Estocolmo', Singapore: 'Singapur', 'Addis Ababa': 'Adís Abeba', Djibouti: 'Yibuti', Mogadishu: 'Mogadiscio', Juba: 'Yuba', 'Nuku\'alofa': 'Nukualofa', Khartoum: 'Jartum', Pyongyang: 'Pionyang' };
const REGION = { LCN: 'América Latina y Caribe', NAC: 'Norteamérica', ECS: 'Europa y Asia Central', EAS: 'Asia y Oceanía', SAS: 'Asia y Oceanía', MEA: 'Medio Oriente y Norte de África', SSF: 'África subsahariana' };
const REGION_FIJA = { TWN: 'Asia y Oceanía', AFG: 'Asia y Oceanía', PAK: 'Asia y Oceanía' };
const NOMBRE = { TUR: 'Turquía', MMR: 'Myanmar', CIV: 'Costa de Marfil', COD: 'R. D. del Congo', COG: 'Congo', PSE: 'Palestina', HKG: 'Hong Kong', MAC: 'Macao', XKX: 'Kosovo', SWZ: 'Esuatini', BIH: 'Bosnia y Herzegovina', CZE: 'Chequia', BHS: 'Bahamas', SAU: 'Arabia Saudita' };
const nombres = new Intl.DisplayNames(['es'], { type: 'region' });

const km = (a, b, c, d) => {
  const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
const BOG = [4.7, -74.15];
const leerRutas = (f) => Object.fromEntries(csv(f).map((v) => [v.iso3, { min: +v.min, max: +v.max, fuente: v.fuente, tipo: v.tipo, fecha: v.fecha, ...(v.mes && { mes: +v.mes }) }]));
const rutas = leerRutas('vuelos.csv'), rutasCali = leerRutas('vuelos-cali.csv');
// Precio promedio de cada mes. Un mes que se dispara o se hunde solo, muy lejos de los dos vecinos, casi siempre
// viene de muy pocas búsquedas: se descarta y ese mes queda sin precio propio.
const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], descartados = [];
for (const f of csv('vuelos-mes.csv')) {
  const r = (f.desde === 'BOG' ? rutas : rutasCali)[f.iso3], v = MES3.map((m) => +f[m] || null);
  if (!r) { aviso.push(`${f.iso3}: precio por mes sin tiquete`); continue; }
  const vecino = (i, d) => { let k = i; do k = (k + d + 12) % 12; while (!v[k]); return v[k]; };
  const mal = v.map((x, i) => x && (x > 1.5 * Math.max(vecino(i, -1), vecino(i, 1)) || x < 0.6 * Math.min(vecino(i, -1), vecino(i, 1))));
  r.m = v.map((x, i) => { if (mal[i]) descartados.push(`${f.desde}-${f.iso3} ${MES3[i]}`); return x && !mal[i] ? Math.round(x / 1000) * 1000 : null; });
  const L = r.m.filter(Boolean);
  r.prom = Math.round(L.reduce((a, b) => a + b) / L.length / 1000) * 1000;
  r.mes = r.m.indexOf(Math.min(...L)) + 1;
}
console.log('Meses descartados:', descartados.join(', '));
// Recta en escala log-log: el precio crece con la distancia, pero cada vez menos.
const ajuste = (rutas, campo) => {
  const X = rutas.map((v) => Math.log(v.km)), Y = rutas.map((v) => Math.log(v[campo]));
  const mx = X.reduce((a, b) => a + b) / X.length, my = Y.reduce((a, b) => a + b) / Y.length;
  const m = X.reduce((s, x, i) => s + (x - mx) * (Y[i] - my), 0) / X.reduce((s, x) => s + (x - mx) ** 2, 0);
  return (d) => Math.exp(my + m * (Math.log(d) - mx));
};
const redondo = (v, n = 50000) => Math.round(v / n) * n;

// Nivel de precios de hoy frente a EE. UU.: factor PPA del FMI a fin de 2026 / tasa de cambio de hoy.
const nivel = (iso, moneda) => {
  const p = ppp[iso];
  if (!p?.[2026] || !tasa[moneda]) return null;
  return Math.sqrt(p[2026] * (p[2027] || p[2026])) / tasa[moneda];
};
const bus = Object.fromEntries(csv('transporte.csv').map((t) => [t.iso3, t]));
const aviso = [];
const paises = csv('salarios.csv').map((s) => {
  const w = wb[s.iso3], c = cod[s.iso3];
  if (!tasa[s.moneda] && s.monto) aviso.push(`${s.iso3}: sin tasa para ${s.moneda}`);
  const [ciudad, lat, lon] = CIUDAD[s.iso3] || [EN_ESPANOL[w?.capitalCity] || w?.capitalCity, +w?.latitude, +w?.longitude];
  const ahora = nivel(s.iso3, s.moneda === 'USD' && s.iso3 === 'KHM' ? 'KHR' : s.iso3 === 'LBR' ? 'LRD' : s.iso3 === 'ZWE' ? 'ZWG' : s.moneda);
  let precios = null;
  if (ahora && icp.general[s.iso3]) {
    const base = icp.general[s.iso3] / icp.general.USA, cambio = ahora / base;
    if (cambio < 0.45 || cambio > 2.2) aviso.push(`${s.iso3}: nivel de precios cambió x${cambio.toFixed(2)} desde 2021, se descarta`);
    else precios = Object.fromEntries(['hogar', 'alimentos', 'restaurantes', 'vivienda'].filter((k) => icp[k][s.iso3]).map((k) => [k, (icp[k][s.iso3] / icp[k].USA) * cambio]));
    if (precios && !precios.hogar) precios = null;
  }
  const mensual = s.monto ? +s.monto * +s.por_mes : null;
  const dist = s.iso3 === 'COL' ? 0 : km(...BOG, lat, lon);
  const p = {
    id: s.iso3, iso2: c[0], num: c[2], nombre: NOMBRE[s.iso3] || nombres.of(c[0]), region: REGION_FIJA[s.iso3] || REGION[w?.region.id],
    moneda: s.moneda, monto: s.monto ? +s.monto : null, unidad: s.unidad || null, mensual, usd: mensual ? mensual / tasa[s.moneda] : null, tasa: tasa[s.moneda] || null,
    desde: s.desde, tipo: s.tipo, confianza: s.confianza, fuente: s.fuente, nota: s.nota, precios, ciudad, lat, lon, km: Math.round(dist),
  };
  const b = bus[s.iso3];
  if (b) p.pasaje = { usd: +b.monto / tasa[b.moneda], ciudad: b.ciudad, local: +b.monto, moneda: b.moneda, fuente: b.fuente };
  const iso = bm[s.iso3] || (tasa.EUR && s.moneda === 'EUR' && { local: bm.EUZ?.local, zona: true });
  if (iso?.local) p.bigmac = { usd: iso.local / tasa[s.moneda], ...(iso.zona && { zona: true }) };
  return p;
});
const col = paises.find((p) => p.id === 'COL');
// Tiquetes: rango publicado donde lo hay; el resto, por distancia. El error se mide dejando por fuera cada ruta.
const conRuta = paises.filter((p) => rutas[p.id]).map((p) => ({ id: p.id, km: p.km, ...rutas[p.id] }));
for (const id in rutas) if (!conRuta.some((r) => r.id === id)) aviso.push(`${id}: tiquete sin país`);
const porKm = (L) => { const a = ajuste(L, 'min'), b = ajuste(L, 'max'); return (d) => ({ min: redondo(a(d)), max: redondo(b(d)) }); };
const estimar = porKm(conRuta);
for (const p of paises) if (p.km) p.vuelo = rutas[p.id] || estimar(p.km);
const errVuelo = conRuta.map((r) => { const e = porKm(conRuta.filter((x) => x !== r))(r.km); return Math.abs(Math.log((e.min + e.max) / (r.min + r.max))); }).sort((a, b) => a - b);
const errorVuelo = Math.exp(errVuelo[errVuelo.length >> 1]) - 1;
// Desde Cali: lo publicado, o el precio desde Bogotá por la relación típica entre las dos ciudades.
const medio = (v) => v.min + v.max, mediana = (L) => [...L].sort((a, b) => a - b)[L.length >> 1];
const dobles = paises.filter((p) => rutas[p.id] && rutasCali[p.id]).map((p) => medio(rutasCali[p.id]) / medio(rutas[p.id]));
const relCali = mediana(dobles), errorCali = Math.exp(mediana(dobles.map((r) => Math.abs(Math.log(r / relCali))))) - 1;
for (const id in rutasCali) if (!paises.some((p) => p.id === id)) aviso.push(`${id}: tiquete de Cali sin país`);
for (const p of paises) if (p.vuelo) p.vueloCali = rutasCali[p.id] || { min: redondo(p.vuelo.min * relCali), max: redondo(p.vuelo.max * relCali) };
console.log(`Desde Cali: ${Object.keys(rutasCali).length} publicados, cuesta x${relCali.toFixed(2)} de lo de Bogotá, error típico ±${Math.round(errorCali * 100)}%`);
console.log(`Tiquetes: ${conRuta.length} publicados, error típico por distancia ±${Math.round(errorVuelo * 100)}%`);
for (const p of paises) if (p.precios) for (const k in p.precios) p.precios[k] = +(p.precios[k] / 1).toFixed(4);
const relCol = { ...col.precios };
for (const p of paises) if (p.precios) p.rel = Object.fromEntries(Object.entries(p.precios).map(([k, v]) => [k, +(v / relCol[k]).toFixed(4)]));
paises.forEach((p) => delete p.precios);

// Precios por país, en dólares. [valor, 1, fuente] = publicado ('g' GoTripzi, 'p' Pricele); [valor, 0] = estimado.
// Lo que falta se estima con una recta (log-log) entre el precio publicado en las ciudades
// que sí tienen dato y el índice de precios de restaurantes u hogares del Banco Mundial.
const bogota = Object.fromEntries(csv('bogota.csv').map((b) => [b.clave, +b.precio / tasa.COP]));
const obs = {};
const anotar = (iso, k, v) => { if (v !== '' && v != null && !Number.isNaN(+v)) (obs[iso] ??= {})[k] = +v; };
const pub = csv('precios.csv'), pres = csv('presupuesto.csv');
for (const r of pub) for (const k of ['cafe', 'almuerzo', 'cena', 'cerveza']) anotar(r.iso3, k, r[k]);
for (const r of pres) for (const k of ['camaeco', 'camamid', 'comeco', 'commid', 'paseoeco', 'paseomid']) anotar(r.iso3, k, r[k]);
for (const p of paises) if (p.pasaje) anotar(p.id, 'pasaje', p.pasaje.usd);
for (const k of Object.keys(bogota)) if (!['desayuno', 'servicios', 'mercado'].includes(k)) anotar('COL', k, bogota[k]);
const rentas = Object.fromEntries(csv('arriendos.csv').map((r) => [r.iso3, r]));
for (const r of Object.values(rentas)) if (r.iso3 !== 'COL') anotar(r.iso3, 'arriendo', +r.monto / tasa[r.moneda]);
const visas = Object.fromEntries(csv('visas.csv').map((v) => [v.iso3, v]));
const seguridad = Object.fromEntries(csv('seguridad.csv').map((s) => [s.iso3, s]));
const motivos = Object.fromEntries(csv('seguridad-motivos.csv').map((m) => [m.iso3, m]));
const climas = Object.fromEntries(csv('clima.csv').map((c) => [c.iso3, c]));
const fotos = Object.fromEntries(csv('fotos.csv').map((f) => [f.iso3, f]));
// Mejor época: castiga la lluvia, el frío por debajo de 21 °C y el calor por encima de 30 °C.
const mejores = (max, mm) => {
  const c = mm.map((m, i) => m / 60 + Math.max(0, 21 - max[i]) / 3 + Math.max(0, max[i] - 30) / 3), tope = Math.min(...c) + 0.7;
  const buen = c.map((x) => x <= tope);
  // Un mes suelto casi igual de bueno entre dos buenos también cuenta, para no partir la época.
  return c.flatMap((x, i) => (buen[i] || (x <= tope + 0.4 && buen[(i + 11) % 12] && buen[(i + 1) % 12]) ? [i + 1] : []));
};
const atractivos = Object.fromEntries(csv('atractivos.csv').map((a) => [a.iso3, a]));
// Llegar a otro sitio del país: ida y vuelta por persona, y la entrada si la fuente la publica.
const traslados = {};
for (const t of csv('traslados.csv')) {
  if (!tasa[t.moneda]) { aviso.push(`${t.iso3}: traslado sin tasa para ${t.moneda}`); continue; }
  (traslados[t.iso3] ??= []).push({ t: t.tipos, lugar: t.lugar, medio: t.medio, usd: +(+t.ida_y_vuelta / tasa[t.moneda]).toFixed(2), entrada: +(+t.entrada / tasa[t.moneda]).toFixed(2), ...(t.nota && { nota: t.nota }), fuente: t.fuente });
}
const idiomas = Object.fromEntries(csv('idiomas.csv').map((i) => [i.iso3, i]));
const bancos = Object.fromEntries(csv('bancos.csv').map((b) => [b.iso3, b]));
const recta = {};
for (const k of ['cafe', 'almuerzo', 'cena', 'cerveza', 'pasaje', 'camaeco', 'camamid', 'comeco', 'commid', 'paseoeco', 'paseomid', 'arriendo']) {
  const idx = { pasaje: 'hogar', arriendo: 'vivienda' }[k] || 'restaurantes';
  const pts = paises.filter((p) => p.rel && obs[p.id]?.[k]).map((p) => [Math.log(p.rel[idx]), Math.log(obs[p.id][k])]);
  const n = pts.length, mx = pts.reduce((s, a) => s + a[0], 0) / n, my = pts.reduce((s, a) => s + a[1], 0) / n;
  const m = pts.reduce((s, a) => s + (a[0] - mx) * (a[1] - my), 0) / pts.reduce((s, a) => s + (a[0] - mx) ** 2, 0);
  const err = pts.map((a) => Math.abs(a[1] - my - m * (a[0] - mx))).sort((a, b) => a - b);
  recta[k] = { idx, f: (x) => Math.exp(my + m * (Math.log(x) - mx)), n, pendiente: m, error: Math.exp(err[n >> 1]) - 1 };
}
for (const p of paises) {
  const o = obs[p.id] || {}, q = {};
  for (const k of Object.keys(recta)) {
    if (o[k]) q[k] = [o[k], 1, k === 'arriendo' ? 'r' : k === 'cafe' && pub.find((r) => r.iso3 === p.id)?.fuente_cafe === 'pricele' ? 'p' : 'g'];
    else if (p.rel) q[k] = [recta[k].f(p.rel[recta[k].idx]), 0];
  }
  if (p.id === 'COL') q.desayuno = [bogota.desayuno, 0];
  else if (q.almuerzo && q.cafe) q.desayuno = [bogota.desayuno * Math.sqrt((q.almuerzo[0] / bogota.almuerzo) * (q.cafe[0] / bogota.cafe)), 0];
  if (p.rel) {
    const pub1 = p.id === 'COL' ? 1 : 0;
    q.servicios = [bogota.servicios * p.rel.vivienda, pub1];
    q.mercado = [bogota.mercado * p.rel.alimentos, pub1];
  }
  for (const k in q) q[k][0] = +q[k][0].toFixed(3);
  if (Object.keys(q).length) p.precio = q;
  const c = pub.find((r) => r.iso3 === p.id), d = pres.find((r) => r.iso3 === p.id);
  p.ciudadPrecios = p.id === 'COL' ? 'Bogotá' : c?.ciudad;
  if (d) p.paginaPrecios = d.pagina;
  if (rentas[p.id]) p.renta = { ciudad: rentas[p.id].ciudad, clave: rentas[p.id].clave };
  const v = visas[p.id];
  if (v) p.visa = { tipo: v.tipo, dias: v.dias, costo: v.costo, nota: v.nota, confirma: v.confirma, url: v.url, urlCosto: v.url_costo, usd: v.monto === '' ? null : +(+v.monto / tasa[v.moneda]).toFixed(2) };
  if (v?.monto && !tasa[v.moneda]) aviso.push(`${p.id}: visa sin tasa para ${v.moneda}`);
  const at = atractivos[p.id];
  if (at) p.atractivo = { ciudad: at.ciudad, pais: at.pais, guiaCiudad: at.guia_ciudad, guiaPais: at.guia_pais, aqui: at.aqui, resto: at.resto };
  if (traslados[p.id]) p.traslados = traslados[p.id];
  const i = idiomas[p.id];
  if (i) p.idioma = { oficiales: i.oficiales.split('|'), nivel: +i.nivel || null, es: +i.espanol, en: +i.ingles, ef: +i.ef || null };
  const g = seguridad[p.id];
  if (g && (g.eeuu || g.canada)) p.alerta = { nivel: Math.max(+g.eeuu, +g.canada), eeuu: +g.eeuu || null, fechaEeuu: g.fecha_eeuu, canada: +g.canada || null, fechaCanada: g.fecha_canada, pagina: g.pagina_canada };
  const mo = motivos[p.id];
  if (mo && p.alerta) Object.assign(p.alerta, { motivos: mo.motivos ? mo.motivos.split('|') : [], porque: mo.por_que, ...(mo.reciente && { reciente: mo.reciente, fuenteReciente: mo.fuente_reciente }) });
  if (p.alerta?.nivel > 1 && !p.alerta.porque) aviso.push(`${p.id}: alerta ${p.alerta.nivel} sin motivo escrito`);
  const cl = climas[p.id];
  if (cl) {
    const [min, max, mm] = [cl.min, cl.max, cl.lluvia].map((x) => x.split('|').map(Number));
    if ([min, max, mm].some((x) => x.length !== 12 || x.some(Number.isNaN))) aviso.push(`${p.id}: clima incompleto`);
    p.clima = { min: min.map(Math.round), max: max.map(Math.round), mm: mm.map(Math.round), mejor: mejores(max, mm), fuente: cl.fuente, tipo: cl.tipo, periodo: cl.periodo, ...(cl.nota && { nota: cl.nota, fuenteNota: cl.fuente_nota, mejorNota: cl.meses_nota.split('|').map(Number) }) };
  }
  const ft = fotos[p.id];
  if (ft) p.foto = { lugar: ft.lugar, autor: ft.autor, licencia: ft.licencia, urlLicencia: ft.url_licencia, pagina: ft.pagina };
  const b = bancos[p.id];
  if (b) p.banco = { nivel: +b.nivel, bancos: b.bancos.split('|'), facil: b.facil, requisitos: b.requisitos, ojo: b.ojo, tipo: b.tipo, url: b.url };
}
console.log('Error típico de lo estimado:', Object.entries(recta).map(([k, r]) => `${k} ±${Math.round(r.error * 100)}% (n=${r.n}, m=${r.pendiente.toFixed(2)})`).join(', '));

const salida = {
  actualizado: new Date(fx.time_last_update_unix * 1000).toISOString().slice(0, 10),
  cop: tasa.COP, colombia: { 2026: 1750905, 2027: 1927746, auxilio2026: 249095, auxilio2027: 294254 },
  seguro: { dia: Math.round(181637 / 7), url: 'https://www.larepublica.co/finanzas/desde-160-000-hasta-470-000-llegan-a-costar-las-polizas-para-proteger-a-los-viajeros-4361820' },
  bogota: csv('bogota.csv').map((b) => ({ ...b, precio: +b.precio })),
  error: { ...Object.fromEntries(Object.entries(recta).map(([k, r]) => [k, +r.error.toFixed(2)])), vuelo: +errorVuelo.toFixed(2), cali: +errorCali.toFixed(2) },
  fuentes: Object.fromEntries(csv('fuentes.csv').map((f) => [f.clave, { nombre: f.nombre, url: f.url }])), paises,
};
fs.mkdirSync(path.join(RAIZ, 'docs/datos'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'docs/datos/datos.json'), JSON.stringify(salida));
console.log(`${paises.length} países, ${paises.filter((p) => p.usd).length} con salario, ${paises.filter((p) => p.rel).length} con precios`);
aviso.forEach((a) => console.log('AVISO', a));
