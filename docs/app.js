/* MoneyAroundWorld: todo se calcula en el navegador con datos/datos.json */
(async () => {
  const $ = (s) => document.querySelector(s);
  const [D, mapa] = await Promise.all([
    fetch('datos/datos.json').then((r) => r.json()),
    fetch('datos/mapa.json').then((r) => r.json()),
  ]).catch(() => {
    $('#ficha').textContent = 'No se pudieron cargar los datos. Revisa la conexión y vuelve a abrir la página.';
    return [];
  });
  if (!D) return;

  const P = D.paises, porId = new Map(P.map((p) => [p.id, p])), porNum = new Map(P.filter((p) => p.num).map((p) => [p.num, p]));
  const COL = porId.get('COL');
  const E = { id: 'ECU', anio: '2026', aux: false, vista: 'puntaje', modo: 'precio', estilo: 'eco', dias: 7, mes: 0, tipo: '', extras: true, plata: 0, personas: 1, desde: 'BOG', ingreso: 1750905, orden: 'puntaje', asc: false, todas: false };

  // ---------- formato ----------
  const nf = (o) => new Intl.NumberFormat('es-CO', o);
  const f0 = nf({ maximumFractionDigits: 0 }), f1 = nf({ minimumFractionDigits: 1, maximumFractionDigits: 1 }), f2 = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cop = (v) => '$' + f0.format(v >= 1e6 ? Math.round(v / 1000) * 1000 : v >= 1e4 ? Math.round(v / 100) * 100 : Math.round(v / 10) * 10);
  const copExacto = (v) => '$' + f0.format(Math.round(v));
  const millones = (v) => '$' + (v >= 1e7 ? f0 : f1).format(v / 1e6) + ' M';
  const veces = (v) => (v >= 10 ? f0 : v >= 1 ? f1 : v >= 0.01 ? f2 : null)?.format(v) ?? 'menos de 0,01';
  const local = (v, m) => { try { return new Intl.NumberFormat('es-CO', { style: 'currency', currency: m, currencyDisplay: 'code', maximumFractionDigits: v < 100 ? 2 : 0, minimumFractionDigits: 0 }).format(v); } catch { return `${m} ${f0.format(v)}`; } };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fecha = (d) => { const [a, m] = (d || '').split('-'); return m ? `${MES[m - 1]} ${a}` : a || ''; };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const GT = (p) => `https://gotripzi.com/destinations/${p}/cost`, PRICELE = 'https://www.pricele.online/items/cappuccino';
  const CLDR = 'https://www.unicode.org/cldr/charts/latest/supplemental/territory_language_information.html', EF = 'https://www.ef.com.co/epi/';
  const EEUU = 'https://travel.state.gov/content/travel/en/traveladvisories/traveladvisories.html', CANADA = (p) => `https://travel.gc.ca/destinations/${p.alerta.pagina}`;
  const fuente = (url, texto = 'Ver fuente') => `<a class="fuente" href="${esc(url)}" target="_blank" rel="noopener">${texto}<span class="oculto"> (abre otra página)</span></a>`;
  const estimado = (texto = 'Cómo se estimó') => `<a class="fuente" href="#t-metodo" data-ir="t-metodo">${texto}</a>`;
  const BOG = Object.fromEntries(D.bogota.map((b) => [b.clave, b]));
  const urlPrecio = (p, k) => {
    const v = p.precio?.[k];
    if (!v?.[1]) return null;
    if (k === 'arriendo') return p.renta && D.fuentes[p.renta.clave].url;
    return k === 'pasaje' ? p.pasaje?.fuente : v[2] === 'p' ? PRICELE : p.paginaPrecios ? GT(p.paginaPrecios) : null;
  };
  const deBogota = (k, texto) => (BOG[k].fuente === 'supuesto' ? estimado(texto) : fuente(BOG[k].fuente, texto));
  const deAlla = (p, k, texto) => { const u = urlPrecio(p, k); return u ? fuente(u, texto) : estimado(texto && texto !== 'Ver fuente' ? texto + ': estimado' : undefined); };

  // ---------- ciudad de salida ----------
  const SALIDA = { BOG: { ciudad: 'Bogotá', xy: [-74.15, 4.7] }, CLO: { ciudad: 'Cali', xy: [-76.38, 3.54] } };
  try { if (SALIDA[localStorage.getItem('desde')]) E.desde = localStorage.getItem('desde'); } catch { /* sin almacenamiento */ }
  const vuelo = (p) => (E.desde === 'CLO' ? p.vueloCali : p.vuelo);
  const sale = () => SALIDA[E.desde].ciudad;
  // Precio del tiquete: el promedio del mes escogido; sin mes, el promedio del año; si no hay serie, la mitad del rango.
  const delMes = (v) => (E.mes && v.m?.[E.mes - 1]) || 0;
  const tiquete = (v) => delMes(v) || v.prom || (v.min + v.max) / 2;
  const notaMes = (p) => {
    const v = vuelo(p), x = delMes(v);
    if (!E.mes) return v.m ? `Entre ${millones(Math.min(...v.m.filter(Boolean)))} y ${millones(Math.max(...v.m.filter(Boolean)))}, según el mes` : `${millones(v.min)} a ${millones(v.max)}`;
    if (!x) return `Sin precio publicado para ${MESES[E.mes - 1]}: uso el ${v.prom ? 'promedio del año' : 'general'}`;
    const d = Math.round((x / v.prom - 1) * 100);
    return `En ${MESES[E.mes - 1]}, ${Math.abs(d) < 3 ? 'parecido al promedio del año' : `${Math.abs(d)} % ${d > 0 ? 'más' : 'menos'} que el promedio del año`}`;
  };

  // ---------- cálculos ----------
  const base = () => D.colombia[E.anio] + (E.aux ? D.colombia['auxilio' + E.anio] : 0);
  const efectivo = (p) => p.usd && p.tipo !== 'simbolico';
  const enCop = (p) => (p.id === 'COL' ? base() : p.usd * D.cop);
  const NIVEL_VISA = { cedula: 1, libre: 1, eta: 2, evisa: 2, llegada: 2, visa: 3 };
  const M = {
    salario: (p) => (efectivo(p) ? enCop(p) / base() : null),
    rinde: (p) => (efectivo(p) && p.rel ? enCop(p) / base() / p.rel.hogar : null),
    costo: (p) => p.rel?.hogar ?? null,
    vuelo: (p) => (vuelo(p) ? tiquete(vuelo(p)) : null),
    banco: (p) => p.banco?.nivel || null,
    visa: (p) => (p.visa ? NIVEL_VISA[p.visa.tipo] : null),
    alerta: (p) => p.alerta?.nivel || null,
    idioma: (p) => p.idioma?.nivel || null,
    puntaje: (p) => puntaje(p)?.total ?? null,
  };
  const css = (v) => `var(--${v})`;
  const CORTES = [0.25, 0.5, 0.8, 1.25, 2, 4], CORTES_COSTO = [0.5, 0.65, 0.85, 1.15, 1.4, 1.8], CORTES_VUELO = [2e6, 4e6, 6e6, 8e6];
  const DIV = ['r3', 'r2', 'r1', 'n0', 'a1', 'a2', 'a3'].map(css), DIV_INV = [...DIV].reverse(), SEC = ['s1', 's2', 's3', 's4', 's5'].map(css);
  const VISTA = {
    puntaje: { get que() { return `Qué tan bien te queda cada destino para ${cuando()}, según lo que te importa. Va de 0 a 100.`; }, cortes: [45, 55, 65, 75], col: SEC, eti: ['45', '55', '65', '75'], izq: 'Te queda peor', der: 'Te queda mejor' },
    salario: { que: 'Cuántos salarios mínimos de Colombia equivalen a uno de cada país, al cambio de hoy.', cortes: CORTES, col: DIV, eti: ['¼', '½', '0,8', '1,25', '2', '4'], izq: 'Gana menos', der: 'Gana más' },
    rinde: { que: 'Lo que el mínimo de cada país alcanza a comprar allá mismo, frente a lo que compra el mínimo de Colombia acá.', cortes: CORTES, col: DIV, eti: ['¼', '½', '0,8', '1,25', '2', '4'], izq: 'Alcanza para menos', der: 'Alcanza para más' },
    costo: { que: 'Cuánto cuesta la vida frente a Colombia. En 1, cuesta igual.', cortes: CORTES_COSTO, col: DIV_INV, eti: ['0,5', '0,65', '0,85', '1,15', '1,4', '1,8'], izq: 'Más barato', der: 'Más caro' },
    vuelo: { get que() { return `Tiquete de ida y vuelta desde ${sale()}${E.mes ? ' en ' + MESES[E.mes - 1] : ''}, precio promedio por persona.${E.mes ? ' Donde no hay precio por mes, uso el general.' : ''}`; }, cortes: CORTES_VUELO, col: SEC, eti: ['$2 M', '$4 M', '$6 M', '$8 M'], izq: 'Más barato', der: 'Más caro' },
    banco: { que: 'Qué tan fácil es abrir una cuenta de ahorros siendo colombiano y sin vivir allá.', cortes: [1.5, 2.5], col: ['b1', 'b2', 'b3'].map(css), nombres: ['Basta el pasaporte', 'Con condiciones', 'Piden residencia o visa'] },
    visa: { que: 'Qué te piden para entrar como turista con pasaporte colombiano.', cortes: [1.5, 2.5], col: ['b1', 'b2', 'b3'].map(css), nombres: ['Sin visa', 'Por internet o al llegar', 'Visa antes de viajar'] },
    alerta: { que: 'Alerta de viaje más alta entre las de Estados Unidos y Canadá. Colombia está en nivel 3.', cortes: [1.5, 2.5, 3.5], col: ['n0', 'r1', 'r2', 'r3'].map(css), nombres: ['1. Precaución normal', '2. Más precaución', '3. Replantear el viaje', '4. No viajar'] },
    idioma: { que: 'Con qué idioma te puedes defender en cada país.', cortes: [1.5, 2.5], col: ['b1', 'b2', 'b3'].map(css), nombres: ['Español', 'Inglés', 'El idioma local'] },
  };
  const NIVEL = { 1: 'Suele bastar el pasaporte', 2: 'Se puede, con condiciones', 3: 'Casi siempre piden residencia o visa larga' };
  const VISA = { cedula: 'Entras sin visa, basta la cédula', libre: 'Entras sin visa', eta: 'Permiso electrónico antes de viajar', evisa: 'Visa por internet', llegada: 'Visa al llegar', visa: 'Necesitas visa antes de viajar' };
  const ALERTA = { 1: 'Precaución normal', 2: 'Más precaución de lo normal', 3: 'Mejor replantear el viaje', 4: 'No viajar' };
  const lista_y = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + (/^h?i(?!e)/i.test(L.at(-1)) ? ' e ' : ' y ') + L.at(-1));
  const textoIdioma = (p) => { const i = p.idioma; return { 1: 'Te defiendes en español', 2: 'Te defiendes con inglés', 3: `Conviene saber ${i.oficiales[0]}` }[i.nivel] || `Se habla ${i.oficiales[0]}`; };
  const sinBanco = (p) => (p.banco ? 'Sin respuesta clara' : 'Aún sin investigar');
  const color = (p) => {
    const v = p && M[E.vista](p), V = VISTA[E.vista];
    return v == null ? 'url(#rayas)' : V.col[d3.bisectRight(V.cortes, v)];
  };

  const FUENTE_COL = { 2026: D.fuentes.holland.url, 2027: D.fuentes.col2027.url };

  // ---------- mapa ----------
  const W = 960, H = 470;
  const svg = d3.select('#svg').attr('viewBox', `0 0 ${W} ${H}`);
  svg.append('defs').html('<pattern id="rayas" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="var(--sin)"/><rect width="1.6" height="4" fill="var(--raya)"/></pattern>');
  const geos = topojson.feature(mapa, mapa.objects.countries).features.filter((g) => g.id !== '010');
  for (const g of geos) g.p = g.id ? porNum.get(g.id) : g.properties.name === 'Kosovo' ? porId.get('XKX') : g.properties.name === 'Somaliland' ? porId.get('SOM') : null;
  const proy = d3.geoNaturalEarth1().rotate([-11, 0]).fitExtent([[4, 4], [W - 4, H - 4]], { type: 'FeatureCollection', features: geos });
  const trazo = d3.geoPath(proy);
  const capa = svg.append('g');
  const formas = capa.append('g').selectAll('path').data(geos).join('path').attr('d', trazo).attr('class', 'pais');
  // Los países diminutos llevan un punto para poder verlos y tocarlos.
  const chicos = geos.filter((g) => g.p && trazo.area(g) < 14).map((g) => ({ p: g.p, xy: trazo.centroid(g) }));
  const vistos = new Set(geos.filter((g) => g.p).map((g) => g.p.id));
  for (const p of P) if (!vistos.has(p.id) && p.lat != null) chicos.push({ p, xy: proy([p.lon, p.lat]) });
  const ruta = capa.append('path').attr('class', 'ruta');
  const puntos = capa.append('g').selectAll('circle').data(chicos).join('circle').attr('class', 'pais').attr('cx', (d) => d.xy[0]).attr('cy', (d) => d.xy[1]);
  let k = 1;
  const tamPunto = () => { const ancho = $('#svg').clientWidth || W; puntos.attr('r', Math.max(3, (3.4 * W) / ancho) / k); };
  const zoom = d3.zoom().scaleExtent([1, 12]).translateExtent([[0, 0], [W, H]])
    .filter((e) => (e.type === 'wheel' ? e.ctrlKey || k > 1 : e.type.startsWith('touch') ? e.touches.length > 1 || k > 1 : !e.button))
    .on('zoom', (e) => { k = e.transform.k; capa.attr('transform', e.transform); svg.classed('cerca', k > 1.01); tamPunto(); });
  svg.call(zoom).on('dblclick.zoom', null);
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450;
  $('#mas').onclick = () => svg.transition().duration(quieto / 2).call(zoom.scaleBy, 1.8);
  $('#menos').onclick = () => svg.transition().duration(quieto / 2).call(zoom.scaleBy, 1 / 1.8);
  $('#todo').onclick = () => svg.transition().duration(quieto).call(zoom.transform, d3.zoomIdentity);
  const textoVista = (p) => {
    const v = M[E.vista](p);
    if (E.vista === 'vuelo') return vuelo(p) ? `${vuelo(p).fuente ? '' : '≈ '}${millones(M.vuelo(p))}` : 'Punto de partida';
    if (E.vista === 'banco') return p.id === 'COL' ? 'Tu país' : v ? NIVEL[v] : sinBanco(p);
    if (E.vista === 'visa') return p.id === 'COL' ? 'Tu país' : v ? VISA[p.visa.tipo] + (p.visa.dias ? `, ${p.visa.dias}` : '') : 'Sin dato';
    if (E.vista === 'alerta') return p.id === 'COL' ? 'Tu país: nivel 3' : v ? `Nivel ${v}: ${ALERTA[v].toLowerCase()}` : 'Sin dato';
    if (E.vista === 'idioma') return `${textoIdioma(p)}. Oficial: ${lista_y(p.idioma.oficiales)}`;
    if (E.vista === 'puntaje') return v == null ? (p.id === 'COL' ? 'Punto de partida' : 'Sin puntaje: no hay tiquete publicado') : `${f0.format(v)} puntos de 100`;
    if (v == null) return { sin_minimo: 'No tiene salario mínimo legal', simbolico: 'Mínimo simbólico, sin efecto' }[E.vista !== 'costo' && p.tipo] || 'Sin dato confiable';
    if (E.vista === 'costo') return `Vivir cuesta ${veces(v)} veces lo de Colombia`;
    return `${veces(v)} ${E.vista === 'rinde' ? 'mínimos de Colombia en poder de compra' : 'mínimos de Colombia'}`;
  };
  const globo = $('#globo');
  const mover = (e, p) => {
    if (e.pointerType === 'touch' || !p) return;
    globo.innerHTML = `<b>${esc(p.nombre)}</b>${textoVista(p)}`;
    globo.hidden = false;
    const c = $('#mapa').getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top;
    globo.style.left = Math.max(4, Math.min(x + 14, c.width - globo.offsetWidth - 4)) + 'px';
    globo.style.top = (y + globo.offsetHeight + 20 > c.height ? y - globo.offsetHeight - 10 : y + 16) + 'px';
  };
  for (const s of [formas, puntos]) {
    s.on('pointermove', (e, d) => mover(e, d.p)).on('pointerleave', () => { globo.hidden = true; })
      .on('click', (e, d) => { if (d.p && d.p.id !== 'COL') elegir(d.p.id); });
  }
  const pintarMapa = () => {
    const V = VISTA[E.vista];
    for (const s of [formas, puntos]) s.style('fill', (d) => color(d.p)).classed('col', (d) => d.p?.id === 'COL').classed('sel', (d) => d.p?.id === E.id);
    formas.filter((d) => d.p?.id === E.id || d.p?.id === 'COL').raise();
    const p = porId.get(E.id);
    // En el puntaje se ven pálidos los destinos que no cumplen los filtros.
    const pasan = E.vista === 'puntaje' && new Set(orden().map((x) => x.p.id)), fuera = pasan && pasan.size < P.filter(esApto).length;
    for (const s of [formas, puntos]) s.style('opacity', (d) => (fuera && d.p && esApto(d.p) && !pasan.has(d.p.id) ? 0.25 : null));
    ruta.attr('d', ['vuelo', 'puntaje'].includes(E.vista) && vuelo(p) ? trazo({ type: 'LineString', coordinates: [SALIDA[E.desde].xy, [p.lon, p.lat]] }) : null);
    $('#mapaQue').textContent = V.que;
    $('#leyenda').innerHTML = `<div class="escala">${V.col.map((c, i) => `<div><i style="background:${c}"></i><span>${V.nombres ? V.nombres[i] : i === 0 ? '&lt; ' + V.eti[0] : i === V.col.length - 1 ? '&gt; ' + V.eti.at(-1) : `${V.eti[i - 1]}–${V.eti[i].replace('$', '')}`}</span></div>`).join('')}</div>
      <div class="claves">${V.izq ? `<span>${V.izq} ← → ${V.der}</span>` : ''}${fuera ? '<span>Pálido: no cumple tus filtros</span>' : ''}<span><i class="c-col"></i>Colombia</span><span><i class="rayado"></i>${E.vista === 'banco' ? 'Sin investigar o sin respuesta clara' : ['costo', 'visa', 'alerta'].includes(E.vista) ? 'Sin dato' : E.vista === 'idioma' ? 'Sin dato de inglés' : E.vista === 'vuelo' ? 'No aplica' : E.vista === 'puntaje' ? 'Sin tiquete publicado' : 'Sin mínimo o sin dato'}</span></div>`;
  };

  // ---------- ficha ----------
  const barras = (filas) => {
    const max = Math.max(...filas.map((f) => f[1]));
    return `<div class="monedas">${filas.map(([n, v, t, c]) => `<div class="mon"><span>${n}</span><div class="riel"><i class="${c}" style="width:${((v / max) * 58).toFixed(1)}%"></i><em>${t}</em></div></div>`).join('')}</div>`;
  };
  const pintarSueldo = () => {
    const p = porId.get(E.id), n = esc(p.nombre), v = M.salario(p), r = M.rinde(p), f = D.fuentes[p.fuente];
    let h = `<h3>Salario mínimo en ${n}</h3>`;
    if (v != null) {
      const mas = v >= 1;
      h += `<p class="sub">${copExacto(enCop(p))} al mes</p>
        <div class="gordo"><b>${veces(mas ? v : 1 / v)}</b><span>${mas ? 'salarios mínimos de Colombia hacen uno de allá' : 'salarios mínimos de allá hacen uno de Colombia'}</span></div>
        ${barras([['Colombia', base(), cop(base()), 'c-col'], [n.length > 13 ? 'Allá' : n, enCop(p), cop(enCop(p)), 'c-otro']])}`;
      if (r != null) {
        const caro = p.rel.hogar;
        h += `<p class="lectura">Vivir allá cuesta <b>${veces(caro)} veces</b> lo que cuesta en Colombia. Con esos precios, el mínimo de allá rinde como <b>${veces(r)} ${r === 1 ? 'mínimo' : 'mínimos'}</b> de acá${r >= 1.08 ? ': alcanza para más.' : r <= 0.92 ? ': alcanza para menos.' : ': casi lo mismo.'}</p>`;
      } else h += '<p class="lectura">No hay índice de precios confiable para este país, así que no se puede decir cuánto rinde ese sueldo allá.</p>';
    } else {
      const t = { sin_minimo: 'No tiene un salario mínimo legal para toda la población.', simbolico: `Su mínimo legal (${p.usd ? local(p.mensual, p.moneda) : ''} al mes) es simbólico y no sirve para comparar.`, sin_dato: 'No encontré una cifra confiable de salario mínimo.' }[p.tipo];
      h += `<p class="lectura">${t}</p>`;
      if (p.rel) h += `<div class="gordo"><b>${veces(p.rel.hogar)}</b><span>veces lo que cuesta vivir en Colombia</span></div>`;
    }
    const filas = [];
    if (p.monto && p.tipo !== 'simbolico') filas.push(['En su moneda', `${local(p.monto, p.moneda)} por ${p.unidad}`]);
    if (p.usd && p.tipo !== 'simbolico') filas.push(['En dólares, al mes', `US$${f0.format(p.usd)}`]);
    if (p.desde) filas.push(['Vigente desde', fecha(p.desde)]);
    if (filas.length) h += `<dl class="datos">${filas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
    if (p.nota) h += `<p class="nota">${esc(p.nota)}</p>`;
    if (p.confianza === 'baja') h += '<p class="aviso">Dato con poca certeza: las fuentes no coinciden o son viejas.</p>';
    h += `<div class="fuentes"><h3>Fuentes</h3>${f ? fuente(f.url, 'Salario de allá: ' + esc(f.nombre)) : ''}${fuente(FUENTE_COL[E.anio], `Salario de Colombia ${E.anio}`)}${fuente('https://www.exchangerate-api.com', 'Tasa de cambio')}${p.rel ? fuente('https://www.worldbank.org/en/programs/icp', 'Costo de vida: Banco Mundial') + fuente('https://www.imf.org/en/publications/weo', 'Costo de vida: FMI') : ''}</div>`;
    $('#sueldo').innerHTML = h;
  };

  const pintarFicha = () => {
    const p = porId.get(E.id), v = vuelo(p), q = p.precio?.camaeco, x = q && viaje(p, E.dias, E.estilo), n = puntaje(p);
    const filas = [['Tiquete', `${v.fuente ? '' : '≈ '}${cop(M.vuelo(p))}`]];
    if (x) filas.push(['Gasto por día allá', `${x.estimado ? '≈ ' : ''}${cop(x.dia)}`]);
    if (p.visa) filas.push(['Visa', VISA[p.visa.tipo]]);
    filas.push(['Seguridad', `Alerta ${p.alerta.nivel} de 4`], ['Idioma', textoIdioma(p)]);
    if (p.clima) filas.push(['Mejor época', frase(tramos(p.clima.mejor))]);
    $('#ficha').innerHTML = `<h3 class="ficha-t">${esc(p.nombre)}</h3><p class="sub">Llegas a ${esc(p.ciudad)}, a ${f0.format(p.km)} km de Bogotá</p>
      <p class="total">${x ? (x.estimado || !v.fuente ? '≈ ' : '') + cop(x.total) : (v.fuente ? '' : '≈ ') + cop(M.vuelo(p))}</p><p>${x ? `por persona, ${cuando()} desde ${sale()}${x.visa === null ? ', sin contar la visa' : ''}` : 'solo el tiquete: no hay precios confiables de estadía'}</p>
      ${x ? alcanza(p, x.total) : ''}
      ${n ? `<p class="puntos"><b>${f0.format(n.total)}</b> puntos de 100</p>${desglose(n)}` : '<p class="nota">No tiene puntaje porque falta un tiquete publicado o precios de estadía.</p>'}
      <dl class="datos">${filas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p class="enlaces"><button type="button" class="fuente fuerte" data-ver="t-viajar">Ver el viaje</button>${comparables.includes(p) ? `<button type="button" class="fuente" data-cmp="${p.id}">Comparar</button>` : ''}<button type="button" class="fuente" data-ver="t-vida">Vivir allá</button></p>
      <p class="enlaces nota">${v.fuente ? fuente(v.fuente, 'Tiquete') : estimado('Tiquete: estimado')}${x ? (x.estimado ? estimado('Gasto: estimado') : deAlla(p, 'cama' + E.estilo, 'Gasto allá')) : ''}${p.visa ? fuente(p.visa.url, 'Visa') : ''}${fuente(p.alerta.pagina ? CANADA(p) : EEUU, 'Alerta')}${fuente(CLDR, 'Idioma')}${p.clima ? fuenteClima(p) : ''}</p>`;
  };
  $('#ficha').onclick = (e) => { const d = e.target.dataset; if (d.ver) $('#' + d.ver).scrollIntoView(); else if (d.cmp) comparar(d.cmp); };

  // ---------- precios ----------
  const pintarPrecios = () => {
    const p = porId.get(E.id), caja = $('#precios'), q = p.precio;
    if (!q) { caja.innerHTML = `<p>No hay precios confiables para ${esc(p.nombre)}. Prueba con otro país.</p>`; return; }
    const cuantos = E.modo === 'cuantos', wCol = base(), wOtro = efectivo(p) ? enCop(p) : null;
    if (cuantos && !wOtro) { caja.innerHTML = `<p>${esc(p.nombre)} no tiene un salario mínimo para hacer esta cuenta. Mira la vista de precios.</p>`; return; }
    const items = D.bogota.filter((b) => b.grupo !== 'viaje' && q[b.clave]);
    caja.innerHTML = `<ul class="items">${items.map((b) => {
      const alla = q[b.clave][0] * D.cop, real = q[b.clave][1];
      const a = cuantos ? wCol / b.precio : b.precio, c = cuantos ? wOtro / alla : alla, max = Math.max(a, c), x = c / a;
      const fmt = (v, t) => (cuantos ? `${v >= 10 ? f0.format(v) : f1.format(v)}` : t + cop(v));
      const dif = x > 0.95 && x < 1.05 ? 'Igual' : cuantos ? `${veces(x >= 1 ? x : 1 / x)} veces ${x >= 1 ? 'más' : 'menos'}` : x >= 1 ? `${veces(x)} veces` : `${f0.format((1 - x) * 100)} % menos`;
      return `<li class="item"><header><h3>${b.nombre}${b.clave === 'arriendo' && p.renta ? ` (${esc(p.renta.ciudad)})` : ''}</h3><span>${dif}</span></header>
        <div class="par"><i class="c-col" style="width:${(a / max) * 100}%"></i><span>${fmt(a, '')}</span></div>
        <div class="par"><i class="c-otro" style="width:${(c / max) * 100}%"></i><span>${fmt(c, real ? '' : '≈ ')}</span></div>
        <p class="enlaces">${deBogota(b.clave, b.fuente === 'supuesto' ? 'Bogotá: supuesto' : 'Fuente Bogotá')}${deAlla(p, b.clave, `Fuente ${esc(p.nombre)}`)}</p></li>`;
    }).join('')}</ul>
    <div class="claves nota"><span><i class="c-col"></i>Bogotá</span><span><i class="c-otro"></i>${esc(p.ciudadPrecios || p.nombre)}</span>${cuantos ? '<span>Cuántas veces lo paga un salario mínimo de cada país</span>' : '<span>≈ estimado, sin precio publicado</span>'}</div>`;
  };

  // ---------- vivir ----------
  const pintarVivir = () => {
    const p = porId.get(E.id), q = p.precio, n = esc(p.nombre), caja = $('#vivir');
    if (!p.rel || !q?.arriendo) { caja.innerHTML = `<p>No hay índice de precios confiable para ${n}.</p>`; return; }
    const nec = E.ingreso * p.rel.hogar;
    const filas = [[p.renta ? `Arriendo en ${esc(p.renta.ciudad)}, 1 habitación en el centro` : 'Arriendo, 1 habitación', 'arriendo', 1], ['Servicios e internet', 'servicios', 1], ['Mercado, una persona', 'mercado', 1], ['44 pasajes', 'pasaje', 44]].map(([t, c, k]) => [t, q[c][0] * k * D.cop, c]);
    const suma = d3.sum(filas, (f) => f[1]), w = efectivo(p) ? enCop(p) : null;
    caja.innerHTML = `<p class="total">${cop(nec)}</p><p>al mes necesitas en ${n} para vivir igual (${local((nec / D.cop) * p.tasa, p.moneda)}).</p>
      <ul class="cuenta">${filas.map(([t, v, c]) => `<li><span>${t}<small>${deAlla(p, c, 'Ver fuente')}</small></span><span>${q[c][1] ? '' : '≈ '}${cop(v)}</span></li>`).join('')}
      <li><span><b>Gasto básico de una persona</b>${w ? `<small>${w >= suma ? `Un mínimo de allá lo cubre y sobran ${cop(w - suma)}` : `Un mínimo de allá cubre el ${f0.format((w / suma) * 100)} %`}</small>` : ''}</span><span>≈ ${cop(suma)}</span></li></ul>
      <p class="nota">${p.renta ? `El arriendo es un precio publicado para el centro de ${esc(p.renta.ciudad)}: en otras ciudades o barrios puede ser bastante menos. Lo demás es un promedio de todo el país.` : 'El arriendo no tiene precio publicado: se estima a partir de las ciudades que sí lo tienen. Lo demás es un promedio de todo el país.'} La cifra grande de arriba compara los precios de todo el país, no un arriendo en el centro, y por eso puede ser menor que esta suma.</p>`;
  };

  // ---------- costo del viaje, por persona ----------
  // Escapadas fuera de la ciudad de llegada: la que pide el tipo de viaje, o las que la persona marque.
  const marcadas = new Map();
  const valeIr = (t) => (t.usd + t.entrada) * D.cop;
  const escapadas = (p) => {
    const L = p.traslados || [], m = marcadas.get(p.id);
    if (m) return L.filter((_, i) => m.has(i));
    return !E.tipo || !p.atractivo || p.atractivo.aqui.includes(E.tipo) ? [] : L.filter((t) => t.t.includes(E.tipo)).slice(0, 1);
  };
  const viaje = (p, d, e) => {
    const q = p.precio, c = D.cop, cama = q['cama' + e], com = q['com' + e];
    const v = { tiq: M.vuelo(p), cama: cama[0] * c * (d - 1), com: com[0] * c * d, pas: q.pasaje ? q.pasaje[0] * c * 4 * d : 0 };
    v.alla = v.cama + v.com + v.pas; v.visa = M.visa(p) > 1 ? (p.visa.usd == null ? null : p.visa.usd * c) : 0;
    v.seguro = E.extras ? D.seguro.dia * d : 0; v.paseos = E.extras && q['paseo' + e] ? q['paseo' + e][0] * c * d : 0;
    v.tras = d3.sum(escapadas(p), valeIr); v.mas = v.seguro + v.paseos + v.tras; v.total = v.tiq + v.alla + v.mas + (v.visa || 0); v.dia = (cama[0] + com[0] + (q.pasaje?.[0] || 0) * 4) * c;
    v.estimado = !cama[1] || !com[1];
    return v;
  };

  // ---------- puntaje ----------
  // Cada criterio va de 0 a 100 y pesa lo que la persona diga. Solo entran países con tiquete publicado y precios de estadía.
  const R = { por: 'puntaje', visa: 3, alerta: 4, idioma: 3, clima: true, todos: false };
  const PESO = [['No importa', 0], ['Poco', 1], ['Normal', 2], ['Mucho', 4]];
  const CRITERIO = { costo: 'Costo', alerta: 'Seguridad', visa: 'Visa', idioma: 'Idioma', clima: 'Clima' };
  const Q = { costo: 3, alerta: 2, visa: 2, idioma: 1, clima: 2 };
  try { const g = JSON.parse(localStorage.getItem('pesos') || '{}'); for (const c in Q) if ([0, 1, 2, 3].includes(g[c])) Q[c] = g[c]; } catch { /* sin almacenamiento */ }
  const esApto = (p) => p.id !== 'COL' && !!vuelo(p)?.fuente && !!p.precio?.camaeco && !!p.visa;
  let rangoDe = '', rango = [1, 2];
  const limites = () => {
    const k = [E.desde, E.dias, E.estilo, E.mes, E.tipo, E.extras, [...marcadas].map(([i, s]) => i + [...s])].join();
    if (k !== rangoDe) { const T = P.filter(esApto).map((p) => viaje(p, E.dias, E.estilo).total); rango = [Math.min(...T), Math.max(...T)]; rangoDe = k; }
    return rango;
  };
  // Clima ideal: sin lluvia y con máximas de 21 a 30 °C. Es la misma cuenta que escoge los mejores meses.
  const climaDe = (c, m) => Math.max(0, 100 - 30 * (c.mm[m - 1] / 60 + Math.max(0, 21 - c.max[m - 1]) / 3 + Math.max(0, c.max[m - 1] - 30) / 3));
  const puntaje = (p) => {
    if (!esApto(p)) return null;
    const [a, b] = limites(), v = viaje(p, E.dias, E.estilo), n = {
      costo: (100 * Math.log(b / v.total)) / Math.log(b / a), alerta: ((4 - p.alerta.nivel) * 100) / 3,
      visa: { cedula: 100, libre: 100, eta: 75, evisa: 50, llegada: 50, visa: 0 }[p.visa.tipo], idioma: { 1: 100, 2: 50 }[p.idioma.nivel] || 0,
      ...(E.mes && p.clima && { clima: climaDe(p.clima, E.mes) }),
    };
    const usa = Object.keys(n).filter((c) => PESO[Q[c]][1]), con = usa.length ? usa : ['costo'], s = d3.sum(con, (c) => PESO[Q[c]][1] || 1);
    return { total: d3.sum(con, (c) => n[c] * (PESO[Q[c]][1] || 1)) / s, partes: con.map((c) => [c, Math.round(n[c])]) };
  };
  const desglose = (n) => `<ul class="desglose">${n.partes.map(([c, x]) => `<li>${CRITERIO[c]}<b>${x}</b><span><i style="width:${x}%"></i></span></li>`).join('')}</ul>`;
  const buenMes = (p) => !!p.clima && (p.clima.mejor.includes(E.mes) || !!p.clima.mejorNota?.includes(E.mes));
  // Presupuesto por persona: cuánto sobra o falta, y hasta cuántos días alcanza (máximo 30).
  const alcanza = (p, total) => {
    if (!E.plata) return '';
    const d = E.plata - total, mas = d3.range(2, 31).filter((n) => viaje(p, n, E.estilo).total <= E.plata).pop();
    if (d < 0) return `<p class="falta">Te faltan ${cop(-d)}${mas ? `: te alcanza para ${mas} días` : ''}.</p>`;
    return `<p class="sobra">${d < 1000 ? 'Te alcanza justo' : `Te sobran ${cop(d)}`}${mas > E.dias ? `: podrías quedarte ${mas === 30 ? '30 días o más' : `hasta ${mas} días`}` : ''}.</p>`;
  };
  // Tipo de viaje: qué hay en la ciudad de llegada (aqui) y qué en el resto del país.
  const TIPO = { p: 'playa', c: 'ciudad', n: 'naturaleza', h: 'historia' };
  const deTipo = (p) => !E.tipo || !!(p.atractivo && (p.atractivo.aqui + p.atractivo.resto).includes(E.tipo));
  const planes = (p) => {
    const { aqui, resto } = p.atractivo, L = (s) => lista_y([...s].map((k) => TIPO[k])), otra = [...resto].filter((k) => !aqui.includes(k)).join('');
    return [aqui && `${frase(L(aqui))} en ${esc(p.ciudad)}`, otra && (aqui ? `${L(otra)} en otras partes del país` : `${frase(L(otra))} fuera de ${esc(p.ciudad)}`)].filter(Boolean).join('; ') + '.';
  };
  const planElegido = (p) => (!E.tipo ? '' : `<p>${p.atractivo.aqui.includes(E.tipo) ? `Hay ${TIPO[E.tipo]} en ${esc(p.ciudad)}, donde llegas.` : escapadas(p).length ? `${escapadas(p).some((t) => t.t.includes(E.tipo)) ? `Para ${TIPO[E.tipo]}: ` : 'Escapada: '}${escapadas(p).map((t) => `${esc(t.lugar)}, ${comoIr(t)}`).join('. ')}. Ya está sumado.${escapadas(p).map((t) => (t.nota ? ' ' + esc(t.nota) : '')).join('')}` : p.traslados?.some((t) => t.t.includes(E.tipo)) ? `Para ${TIPO[E.tipo]} toca salir de ${esc(p.ciudad)}. Quitaste esa escapada, así que no está sumada.` : `Para ${TIPO[E.tipo]} toca salir de ${esc(p.ciudad)}. No encontré un precio confiable de ese traslado, así que no está sumado.`}</p>`);
  const comoIr = (t) => (t.usd ? `${cop(t.usd * D.cop)} ${/tour/.test(t.medio) ? `en ${t.medio}` : `ida y vuelta en ${t.medio}`}` : `gratis en ${t.medio}`) + (t.entrada ? `, más ${cop(t.entrada * D.cop)} de entrada` : '');
  const climaMes = (p) => {
    const c = p.clima, m = E.mes; if (!c || !m) return '';
    return `En ${MESES[m - 1]}, ${esc(p.ciudad)} tiene máximas de ${c.max[m - 1]} °C y ${c.mm[m - 1] < 5 ? 'casi no llueve' : `caen ${c.mm[m - 1]} mm de lluvia`}${c.mejor.includes(m) ? ': es buena época' : ': no es su mejor época'}.${c.nota ? ' ' + esc(c.nota) : ''}${vuelo(p)?.mes === m ? ' Suele ser el mes más barato para volar.' : ''}`;
  };

  // ---------- ranking ----------
  const punto = (n) => `<i style="background:var(--${['n0', 'r1', 'r2', 'r3'][n - 1]})"></i>`;
  // Los meses buenos se leen como tramos: «de junio a agosto», «de noviembre a marzo».
  const tramos = (L) => {
    const s = new Set(L), ini = L.filter((m) => !s.has(m === 1 ? 12 : m - 1));
    if (!ini.length) return 'todo el año';
    return lista_y(ini.map((m) => { let f = m, n = 1; while (s.has((f % 12) + 1)) { f = (f % 12) + 1; n++; } return n === 1 ? MESES[m - 1] : n === 2 ? `${MESES[m - 1]} y ${MESES[f - 1]}` : `de ${MESES[m - 1]} a ${MESES[f - 1]}`; }).map((t, i, A) => (A.length > 1 ? t.replace(' y ', ' a ').replace(/^(?!de )(\S+ a )/, 'de $1') : t)));
  };
  const frase = (t) => t[0].toUpperCase() + t.slice(1);
  const motivoCorto = (p) => (p.alerta.motivos?.length ? frase(lista_y(p.alerta.motivos)) : '');
  const porQue = (p) => { const a = p.alerta; return a.porque ? `<p>${esc(a.porque)}</p>${a.reciente ? `<p><b>Últimamente.</b> ${esc(a.reciente)}</p>` : ''}` : '<p>Las dos alertas piden solo los cuidados normales de cualquier viaje.</p>'; };
  const fuentesAlerta = (p) => (p.alerta.eeuu ? fuente(EEUU, 'Alertas de Estados Unidos') : '') + (p.alerta.pagina ? fuente(CANADA(p), 'Alerta de Canadá') : '') + (p.alerta.reciente ? fuente(p.alerta.fuenteReciente, 'Lo más reciente') : '');
  const foto = (p) => { const f = p.foto; if (!f) return ''; return `<figure class="foto"><img src="fotos/${p.id}.jpg" alt="${esc(f.lugar)}" loading="lazy" decoding="async" width="720" height="480"><figcaption>${esc(f.lugar)}. Foto: <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(f.autor)}</a>, ${f.urlLicencia ? `<a href="${esc(f.urlLicencia)}" target="_blank" rel="noopener">${esc(f.licencia)}</a>` : esc(f.licencia)}</figcaption></figure>`; };
  const fuenteClima = (p) => fuente(p.clima.fuente, p.clima.tipo === 'omm' ? 'Clima: OMM' : 'Clima: Wikivoyage') + (p.clima.nota ? fuente(p.clima.fuenteNota, 'Clima de Machu Picchu') : '');
  const chevere = (p, conFoto = true, abierto = false) => { const a = p.atractivo; if (!a) return ''; const igual = p.ciudad === p.nombre; return `<details class="chevere"${abierto ? ' open' : ''}><summary>¿Qué hay de chévere?</summary>
          ${conFoto ? foto(p) : ''}          <p><b>${igual ? '' : 'Llegas a '}${esc(p.ciudad)}.</b> ${esc(a.ciudad)}</p><p><b>Más allá.</b> ${esc(a.pais)}</p><p><b>Tipo de viaje.</b> ${planes(p)}</p>${p.clima ? `<p><b>Mejor época en ${esc(p.ciudad)}.</b> ${frase(tramos(p.clima.mejor))}, por el clima.${p.clima.nota ? ' ' + esc(p.clima.nota) : ''}${vuelo(p).mes ? ` El tiquete suele ser más barato en ${MESES[vuelo(p).mes - 1]}.` : ''}</p>` : ''}
          <p class="enlaces">${fuente(a.guiaCiudad, 'Guía de ' + esc(p.ciudad))}${a.guiaPais === a.guiaCiudad ? '' : fuente(a.guiaPais, 'Guía de ' + esc(p.nombre))}${p.clima && p.clima.tipo === 'omm' ? fuenteClima(p) : ''}</p></details>`; };
  const razon = (p) => (p.alerta.nivel < 2 ? '' : `<details class="chevere"><summary>¿Por qué alerta ${p.alerta.nivel}?</summary>${porQue(p)}<p class="enlaces">${fuentesAlerta(p)}</p></details>`);
  const orden = (sinPlata, sinClima) => {
    const L = P.filter(esApto).filter((p) => deTipo(p) && M.visa(p) <= R.visa && M.alerta(p) <= R.alerta && (M.idioma(p) || 3) <= R.idioma && (!E.mes || !R.clima || sinClima || buenMes(p)))
      .map((p) => ({ p, v: viaje(p, E.dias, E.estilo), n: puntaje(p) })).filter((x) => sinPlata || !E.plata || x.v.total <= E.plata);
    return L.sort((a, b) => (R.por === 'puntaje' ? b.n.total - a.n.total || a.v.total - b.v.total : a.v[R.por] - b.v[R.por]));
  };
  const cuando = () => `${E.dias} días${E.mes ? ' en ' + MESES[E.mes - 1] : ''}`;
  const pintarPesos = () => {
    for (const x of $('#pesos').querySelectorAll('input')) { const c = x.dataset.p, n = Q[c]; x.value = n; x.setAttribute('aria-valuetext', PESO[n][0]); x.previousElementSibling.textContent = PESO[n][0]; }
    // Sin mes no hay clima que comparar: en lugar de la barra se muestra la lista de meses.
    $('#pesoClima').hidden = !E.mes; $('#pideMes').hidden = !!E.mes;
    const nom = { costo: 'costo', alerta: 'seguridad', visa: 'visa', idioma: 'idioma', clima: 'clima' }, de = (n) => Object.keys(Q).filter((c) => Q[c] === n && (c !== 'clima' || E.mes)).map((c) => nom[c]);
    const T = [3, 2, 1].filter((n) => de(n).length).map((n) => `${['', 'Poco', 'Normal', 'Mucho'][n]}: ${lista_y(de(n))}`);
    $('#pesosTexto').textContent = T.length ? T.join('. ') + '. Tócalo para cambiarlo.' : 'Nada: ordeno solo por costo. Tócalo para cambiarlo.';
    $('#pesosNota').textContent = `«Mucho» pesa el doble que «Normal», y «Normal», el doble que «Poco». ${E.mes ? '' : 'El clima solo cuenta si escoges un mes.'}`;
  };
  const pintarRanking = () => {
    const L = orden(), total = P.filter(esApto).length, porNota = R.por === 'puntaje';
    pintarPesos();
    $('#soloClima').hidden = !E.mes;
    if (E.mes) $('#soloClima span').textContent = `Solo destinos con buena época en ${MESES[E.mes - 1]}`;
    if (!L.length) {
      const c = E.plata && orden(true).sort((a, b) => a.v.total - b.v.total)[0];
      $('#ranking').innerHTML = c ? `<p class="lectura">Con ${cop(E.plata)} por persona no te alcanza para ningún destino con estos filtros. El más barato es <b>${esc(c.p.nombre)}</b>, por ${cop(c.v.total)}.</p>${alcanza(c.p, c.v.total)}<p class="enlaces"><button type="button" class="fuente fuerte" data-id="${c.p.id}">Ver ese viaje</button></p>`
        : E.mes && R.clima && orden(false, true).length ? `<p class="lectura">Ningún destino con estos filtros está en buena época en ${MESES[E.mes - 1]}. Quita la marca de arriba para ver los otros ${orden(false, true).length}.</p>` : '<p class="lectura">Ningún destino cumple todos los filtros. Prueba quitando alguno.</p>';
      return;
    }
    const max = Math.max(...L.map((x) => (porNota ? x.v.total : x.v[R.por]))), [uno] = L, N = esc(uno.p.nombre), m = (porNota ? uno.v.total : uno.v[R.por]) / base();
    const enMinimos = Math.abs(m - 1) < 0.05 ? 'más o menos un salario mínimo' : m < 1 ? `el ${f0.format(m * 100)} % de un salario mínimo` : `${veces(m)} salarios mínimos`;
    const intro = porNota ? `Para ${cuando()}, saliendo de ${sale()}, el que mejor te queda es <b>${N}</b>: ${f0.format(uno.n.total)} puntos de 100 y unos <b>${cop(uno.v.total)}</b> por persona, ${enMinimos}.`
      : `${{ total: `Viajar ${cuando()} a ${N} es lo más barato`, tiq: `El tiquete a ${N} es el más barato`, dia: `${N} es donde menos se gasta por día` }[R.por]}: unos <b>${cop(uno.v[R.por])}</b> por persona, ${enMinimos}.`;
    const extra = E.mes && R.clima ? orden(false, true).length - L.length : 0;
    const cuantos = E.plata || E.tipo ? `${E.plata ? `Con ${cop(E.plata)} por persona te ${L.length === 1 ? 'alcanza para <b>1 destino</b>' : `alcanza para <b>${L.length} destinos</b>`}` : `Hay <b>${L.length} ${L.length === 1 ? 'destino' : 'destinos'}</b>`}${E.tipo ? ` con ${TIPO[E.tipo]}` : ''}${E.mes && R.clima ? ' en buena época' : ''}${extra ? `, y ${extra} más si no te importa el clima` : ''}. ` : '';
    const parte = (x, c) => (x ? `<i class="${c}" style="width:${((x / max) * 100).toFixed(1)}%"></i>` : '');
    const ficha = ({ p, v, n }, i) => {
      const alto = i < 3, aprox = v.estimado ? '≈ ' : '', plata = porNota ? v.total : v[R.por];
      const mini = alto ? foto(p) : `<div class="mini">${p.foto ? `<img src="fotos/${p.id}.jpg" alt="" loading="lazy" decoding="async" width="96" height="64">` : ''}`;
      return `<li>${mini}<b class="puesto">${i + 1}</b>${alto ? '' : '</div>'}<div>
        <header><button type="button" data-id="${p.id}">${esc(p.nombre)}</button><span>${porNota ? `${f0.format(n.total)}<small> de 100</small>` : (R.por === 'tiq' ? '' : aprox) + cop(plata)}</span></header>
        <p class="cuesta">${porNota ? `<b>${aprox}${cop(v.total)}</b> por ${E.dias} días. ` : `${f0.format(n.total)} puntos de 100. `}${R.por === 'tiq' ? `A ${esc(p.ciudad)}.` : R.por === 'dia' ? '' : `Tiquete ${millones(v.tiq)}, allá ${millones(v.alla)}${v.mas ? `, ${queMas().toLowerCase()} ${millones(v.mas)}` : ''}${v.visa ? `, visa ${cop(v.visa)}` : ''}.`}</p>
        ${alcanza(p, v.total)}
        <div class="tira">${R.por === 'tiq' ? parte(v.tiq, 'k-tiq') : R.por === 'dia' ? parte(v.dia, 'k-alla') : parte(v.tiq, 'k-tiq') + parte(v.alla, 'k-alla') + parte(v.mas, 'k-mas') + parte(v.visa, 'k-visa')}</div>
        <p>${VISA[p.visa.tipo]}${v.visa === null ? ' (no encontré el costo, no está sumada)' : v.visa === 0 && M.visa(p) > 1 ? ', sin costo' : ''}. ${textoIdioma(p)}. <span class="alerta">${punto(p.alerta.nivel)}Alerta ${p.alerta.nivel} de 4</span></p>
        ${R.por === 'dia' || (!E.mes && R.por !== 'tiq') ? '' : `<p>Tiquete: ${notaMes(p)[0].toLowerCase() + notaMes(p).slice(1)}.</p>`}${planElegido(p)}
        <p>${E.mes ? climaMes(p) : p.clima ? `Mejor época en ${esc(p.ciudad)}: ${tramos(p.clima.mejor)}.` : ''}</p>
        ${desglose(n)}
        <p class="enlaces"><button type="button" class="fuente fuerte" data-id="${p.id}">Ver el viaje</button><button type="button" class="fuente" data-cmp="${p.id}">Comparar</button></p>
        ${chevere(p, !alto)}${razon(p)}
        <details class="chevere"><summary>Fuentes</summary><p class="enlaces">${fuente(vuelo(p).fuente, 'Tiquete')}${v.estimado ? estimado('Gasto allá: estimado') : deAlla(p, 'cama' + E.estilo, 'Gasto allá')}${fuente(p.visa.url, 'Visa')}${E.extras ? deAlla(p, 'paseo' + E.estilo, 'Paseos') + fuente(D.seguro.url, 'Seguro') : ''}${escapadas(p).map((t) => fuente(t.fuente, esc(t.lugar))).join('')}${p.visa.urlCosto && p.visa.urlCosto !== p.visa.url ? fuente(p.visa.urlCosto, 'Costo de la visa') : ''}${fuente(p.alerta.pagina ? CANADA(p) : EEUU, 'Alerta')}${fuente(CLDR, 'Idioma')}${p.clima ? fuenteClima(p) : ''}</p></details></div></li>`;
    };
    const visibles = L.slice(0, R.todos ? L.length : 9);
    $('#ranking').innerHTML = `<p class="lectura">${cuantos}${intro}</p>
      ${R.por === 'tiq' || R.por === 'dia' ? '' : '<div class="claves nota"><span><i class="k-tiq"></i>Tiquete de ida y vuelta</span><span><i class="k-alla"></i>Dormir, comer y moverse</span>' + (visibles.some((x) => x.v.mas) ? `<span><i class="k-mas"></i>${queMas()}</span>` : '') + (visibles.some((x) => x.v.visa) ? '<span><i class="k-visa"></i>Visa</span>' : '') + '</div>'}
      <ol class="podio">${visibles.slice(0, 3).map(ficha).join('')}</ol>${visibles.length > 3 ? `<ol class="puestos" start="4">${visibles.slice(3).map((x, i) => ficha(x, i + 3)).join('')}</ol>` : ''}
      ${L.length > 9 ? `<button type="button" class="ver-mas" id="rkMas">${R.todos ? 'Ver solo los 9 primeros' : `Ver los ${L.length} destinos`}</button>` : ''}
      <p class="nota">${L.length === total ? `Son los ${total} países` : `${L.length} de los ${total} países`} con tiquete publicado desde ${sale()} y precios de estadía. ≈ quiere decir que dormir o comer allá está estimado. ${E.extras ? 'El total ya suma seguro y paseos.' : 'No suma el seguro ni los paseos.'}${E.mes ? ` El tiquete es el promedio de ${MESES[E.mes - 1]}; el hotel y la comida no cambian con el mes, y en temporada alta pueden costar más.` : ''} ${estimado('Cómo se calcula')}</p>`;
  };
  // Mes, días, estilo, salida y personas son los mismos en toda la página.
  const opciones = { desde: Object.entries(SALIDA).map(([k, s]) => [k, s.ciudad]), mes: [[0, 'Cualquier mes'], ...MESES.map((m, i) => [i + 1, frase(m)])], dias: d3.range(2, 31).map((d) => [d, d + ' días']), estilo: [['eco', 'Económico'], ['mid', 'Cómodo']], tipo: [['', 'Cualquier plan'], ...Object.entries(TIPO).map(([k, x]) => [k, frase(x)])], personas: d3.range(1, 7).map((n) => [n, n === 1 ? '1 persona' : n + ' personas']) };
  const poner = (c, v) => {
    E[c] = ['desde', 'estilo', 'tipo'].includes(c) ? v : +v;
    if (c === 'tipo') marcadas.clear();
    if (c === 'desde') try { localStorage.setItem('desde', v); } catch { /* sin almacenamiento */ }
    document.querySelectorAll(`[data-e=${c}]`).forEach((s) => { s.value = v; });
  };
  document.querySelectorAll('[data-e]').forEach((s) => { s.innerHTML = opciones[s.dataset.e].map(([v, x]) => `<option value="${v}">${x}</option>`).join(''); s.onchange = () => { poner(s.dataset.e, s.value); pintar(); }; });
  document.querySelectorAll('[data-r]').forEach((s) => { s.onchange = () => { R[s.dataset.r] = s.dataset.r === 'por' ? s.value : +s.value; pintarRanking(); pintarMapa(); }; });
  let espera;
  $('#plata').oninput = (e) => {
    E.plata = Math.min(1e11, +e.target.value.replace(/\D/g, '') || 0);
    e.target.value = E.plata ? '$' + f0.format(E.plata) : '';
    clearTimeout(espera); espera = setTimeout(pintar, 250);
  };
  document.querySelectorAll('[data-extras]').forEach((s) => { s.onchange = () => { E.extras = s.checked; document.querySelectorAll('[data-extras]').forEach((o) => { o.checked = E.extras; }); pintar(); }; });
  $('#soloClima input').onchange = (e) => { R.clima = e.target.checked; pintarRanking(); pintarMapa(); };
  $('#pesos').oninput = (e) => {
    if (!e.target.dataset.p) return;
    Q[e.target.dataset.p] = +e.target.value;
    try { localStorage.setItem('pesos', JSON.stringify(Q)); } catch { /* sin almacenamiento */ }
    pintarRanking(); pintarMapa(); pintarFicha(); pintarComparar(); pintarTabla();
  };
  const comparar = (id) => { if (C.a !== id) { if (C.b === id) C.b = C.a; C.a = id; } pintarComparar(); $('#t-comparar').scrollIntoView(); };
  const abrirViaje = (id) => { elegir(id); $('#t-viajar').scrollIntoView(); };
  $('#ranking').onclick = (e) => {
    if (e.target.id === 'rkMas') { R.todos = !R.todos; pintarRanking(); if (!R.todos) $('#t-ranking').scrollIntoView(); return; }
    if (e.target.dataset.cmp) comparar(e.target.dataset.cmp); else if (e.target.dataset.id) abrirViaje(e.target.dataset.id);
  };

  // ---------- comparar dos destinos ----------
  const C = { a: 'ECU', b: 'PER' };
  const comparables = P.filter((p) => p.id !== 'COL' && vuelo(p) && p.precio?.camaeco && p.visa).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
  for (const s of ['#cmpA', '#cmpB']) $(s).innerHTML = comparables.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('');
  const pintarComparar = () => {
    $('#cmpA').value = C.a; $('#cmpB').value = C.b;
    const X = [C.a, C.b].map((id) => { const p = porId.get(id); return { p, v: viaje(p, E.dias, E.estilo), n: puntaje(p) }; }), [x, y] = X, dif = Math.abs(x.v.total - y.v.total), gana = x.v.total <= y.v.total ? x : y, otro = gana === x ? y : x;
    const max = Math.max(x.v.total, y.v.total), parte = (n, c) => (n ? `<i class="${c}" style="width:${((n / max) * 100).toFixed(1)}%"></i>` : '');
    const plata = (get, aprox) => (z) => { const o = z === x ? y : x, n = get(z.v), menor = n < get(o.v) * 0.97; return `<b class="plata">${aprox(z) ? '≈ ' : ''}${cop(n)}</b>${menor ? '<small class="menor">✓ Más barato</small>' : ''}`; };
    const filas = [
      ['Puntaje, según lo que te importa', (z) => (z.n ? `<b class="plata">${f0.format(z.n.total)}</b> de 100${desglose(z.n)}` : '<small>Sin puntaje: el tiquete no tiene precio publicado</small>')],
      ['Viaje completo', (z) => plata((v) => v.total, (q) => q.v.estimado || !vuelo(q.p).fuente)(z) + `<div class="tira">${parte(z.v.tiq, 'k-tiq')}${parte(z.v.alla, 'k-alla')}${parte(z.v.mas, 'k-mas')}${parte(z.v.visa, 'k-visa')}</div>${alcanza(z.p, z.v.total)}`],
      ['Tiquete de ida y vuelta', (z) => plata((v) => v.tiq, (q) => !vuelo(q.p).fuente)(z) + `<small>A ${esc(z.p.ciudad)}. ${notaMes(z.p)}${vuelo(z.p).mes ? `. Suele ser más barato en ${MESES[vuelo(z.p).mes - 1]}` : ''}</small><p class="enlaces">${vuelo(z.p).fuente ? fuente(vuelo(z.p).fuente, 'Tiquete') : estimado('Estimado')}</p>`],
      ['Dormir, comer y moverse', (z) => plata((v) => v.alla, (q) => q.v.estimado)(z) + `<small>${cop(z.v.dia)} por día</small><p class="enlaces">${z.v.estimado ? estimado('Estimado') : deAlla(z.p, 'cama' + E.estilo, 'Gasto allá')}</p>`],
      ...(x.v.mas || y.v.mas ? [[queMas(), (z) => plata((v) => v.mas, (q) => q.p.precio['paseo' + E.estilo] && !q.p.precio['paseo' + E.estilo][1])(z) + `<small>${[E.extras && `Seguro: ${cop(z.v.seguro)}. Paseos y entradas: ${cop(z.v.paseos)}`, ...escapadas(z.p).map((t) => `${esc(t.lugar)}: ${cop(valeIr(t))}`)].filter(Boolean).join('. ')}</small><p class="enlaces">${E.extras ? fuente(D.seguro.url, 'Seguro') + deAlla(z.p, 'paseo' + E.estilo, 'Paseos') : ''}${escapadas(z.p).map((t) => fuente(t.fuente, esc(t.lugar))).join('')}</p>`]] : []),
      ['Visa', (z) => { const n = M.visa(z.p); return `<span class="alerta-ancha"><i style="background:var(--b${n})"></i>${VISA[z.p.visa.tipo]}</span><small>${n === 1 ? '' : z.v.visa === null ? 'No encontré el costo: no está sumada' : z.v.visa ? cop(z.v.visa) : 'Sin costo'}${z.p.visa.dias ? `${n === 1 ? '' : '. '}${esc(z.p.visa.dias)}` : ''}</small><p class="enlaces">${fuente(z.p.visa.url, 'Visa')}</p>`; }],
      ['Seguridad', (z) => `<span class="alerta-ancha">${punto(z.p.alerta.nivel)}Alerta ${z.p.alerta.nivel} de 4</span><small>${ALERTA[z.p.alerta.nivel]}${motivoCorto(z.p) ? '. ' + motivoCorto(z.p) : ''}</small><details class="chevere"><summary>¿Por qué?</summary>${porQue(z.p)}<p class="enlaces">${fuentesAlerta(z.p)}</p></details>`],
      ['Idioma', (z) => `<span>${textoIdioma(z.p)}</span><small>Oficial: ${esc(lista_y(z.p.idioma.oficiales))}</small><p class="enlaces">${fuente(CLDR, 'Idioma')}</p>`],
      ['Mejor época por el clima', (z) => (z.p.clima ? `<span>${frase(tramos(z.p.clima.mejor))}</span><small>${climaMes(z.p) || `En ${esc(z.p.ciudad)}.${z.p.clima.nota ? ' ' + esc(z.p.clima.nota) : ''}`}</small><p class="enlaces">${fuenteClima(z.p)}</p>` : '<small>Solo la tengo para los países del ranking</small>')],
    ];
    $('#comparar').innerHTML = x.p === y.p ? '<p class="lectura">Elige dos destinos distintos para compararlos.</p>' : `<p class="lectura">${dif / max < 0.03 ? `Los dos viajes cuestan casi lo mismo: unos <b>${cop(gana.v.total)}</b> por persona.` : `Ir a <b>${esc(gana.p.nombre)}</b> cuesta unos <b>${cop(dif)}</b> menos por persona que ir a ${esc(otro.p.nombre)}.`}${X.some((z) => z.v.visa === null) ? ' Falta sumar una visa cuyo costo no encontré.' : ''}${x.n && y.n && Math.round(x.n.total) !== Math.round(y.n.total) ? ` Con lo que te importa, <b>${esc((x.n.total > y.n.total ? x : y).p.nombre)}</b> saca más puntaje.` : ''}</p>
      <div class="cmp"><div class="cmp-fila cmp-cab">${X.map((z) => `<div><button type="button" data-id="${z.p.id}">${esc(z.p.nombre)}</button>${foto(z.p)}</div>`).join('')}</div>
      ${filas.map(([t, f]) => `<h3>${t}</h3><div class="cmp-fila">${X.map((z) => `<div><span class="oculto">${esc(z.p.nombre)}: </span>${f(z)}</div>`).join('')}</div>`).join('')}</div>
      <div class="claves nota"><span><i class="k-tiq"></i>Tiquete</span><span><i class="k-alla"></i>Dormir, comer y moverse</span>${x.v.mas || y.v.mas ? `<span><i class="k-mas"></i>${queMas()}</span>` : ''}${x.v.visa || y.v.visa ? '<span><i class="k-visa"></i>Visa</span>' : ''}<span>≈ estimado</span></div>
      <p class="nota">Son ${cuando()} para una persona, saliendo de ${sale()}. ${E.extras ? 'Suma seguro y paseos.' : 'No suma el seguro ni los paseos.'}</p>`;
  };
  $('#cmpA').onchange = (e) => { C.a = e.target.value; pintarComparar(); };
  $('#cmpB').onchange = (e) => { C.b = e.target.value; pintarComparar(); };
  $('#comparar').onclick = (e) => { if (e.target.dataset.id) abrirViaje(e.target.dataset.id); };

  // ---------- viajar ----------
  const porMes = (p, v) => {
    const max = Math.max(...v.m.filter(Boolean)), corto = (x) => (x >= 1e7 ? f0 : f1).format(x / 1e6);
    return `<h3 class="t-mes">El tiquete, mes a mes</h3><div class="meses precio" role="group" aria-label="Precio promedio del tiquete por mes, en millones de pesos">${v.m.map((x, i) => `<button type="button" data-mes="${i + 1}" aria-pressed="${E.mes === i + 1}" aria-label="${frase(MESES[i])}: ${x ? cop(x) : 'sin precio'}" title="${frase(MESES[i])}: ${x ? cop(x) : 'sin precio publicado'}" class="${v.mes === i + 1 ? 'buen' : ''}"><span class="lluvia" aria-hidden="true">${x ? `<i style="height:${((x / max) * 100).toFixed(0)}%"></i>` : ''}</span><b>${MES[i][0]}<span class="cola">${MES[i].slice(1)}</span></b><small>${x ? corto(x) : '–'}</small></button>`).join('')}</div>
      <p class="nota">En millones de pesos, ida y vuelta por persona. El más barato es <b>${MESES[v.mes - 1]}</b>. Toca un mes para usarlo en toda la página.${v.m.includes(null) ? ' El guion marca un mes sin precio publicado o con un valor tan distinto a los demás que no lo uso.' : ''}</p>`;
  };
  $('#viajar').onclick = (e) => {
    const b = e.target.closest('[data-mes]'); if (!b) return;
    const m = +b.dataset.mes, y = b.getBoundingClientRect().top;
    poner('mes', E.mes === m ? 0 : m); pintar();
    // El ranking de arriba cambia de alto: se deja el botón donde estaba.
    const n = $(`#viajar [data-mes="${m}"]`); if (n) { scrollBy({ top: n.getBoundingClientRect().top - y, behavior: 'instant' }); n.focus({ preventScroll: true }); }
  };
  const queMas = () => (E.extras ? (E.tipo || marcadas.size ? 'Seguro, paseos y escapadas' : 'Seguro y paseos') : 'Escapadas');
  // Lista para sumar salidas a otros sitios del país.
  const listaEscapadas = (p) => {
    if (!p.traslados) return '';
    const si = escapadas(p);
    return `<h3 class="t-mes">Escápate desde ${esc(p.ciudad)}</h3><p class="nota">Marca a dónde irías y lo sumo al viaje. El precio es por persona, sin dormir allá.</p>
      <ul class="escapadas">${p.traslados.map((t, i) => `<li><label class="casilla"><input type="checkbox" data-esc="${i}"${si.includes(t) ? ' checked' : ''}><span><b>${esc(t.lugar)}</b><small>${frase(lista_y([...t.t].map((k) => TIPO[k])))}. ${frase(comoIr(t))}.${t.nota ? ' ' + esc(t.nota) : ''}</small></span></label>${fuente(t.fuente)}</li>`).join('')}</ul>`;
  };
  $('#viajar').onchange = (e) => {
    const p = porId.get(E.id), i = e.target.dataset.esc; if (i === undefined) return;
    const m = new Set(escapadas(p).map((t) => p.traslados.indexOf(t)));
    if (e.target.checked) m.add(+i); else m.delete(+i);
    marcadas.set(p.id, m); pintar(); $(`#viajar [data-esc="${i}"]`)?.focus({ preventScroll: true });
  };
  const pintarViajar = () => {
    const p = porId.get(E.id), q = p.precio, n = esc(p.ciudad), caja = $('#viajar'), v = vuelo(p), g = E.personas, d = E.dias, e = E.estilo;
    const tiq = tiquete(v) * g;
    const enlace = `https://www.google.com/travel/flights?hl=es&curr=COP&q=${encodeURIComponent(`vuelos de ${sale()} a ${p.ciudad}`)}`;
    const boton = `<a class="boton" href="${enlace}" target="_blank" rel="noopener">Ver tiquetes reales a ${n}</a>`;
    if (!q?.camaeco) { caja.innerHTML = `<p class="total">${cop(tiq)}</p><p>en tiquetes. No hay precios confiables de alojamiento y comida para ${esc(p.nombre)}.</p><p class="enlaces nota">${v.fuente ? fuente(v.fuente, 'Fuente del tiquete') : estimado('Cómo se estimó el tiquete')}</p>${boton}`; return; }
    const c = D.cop, cama = q['cama' + e], com = q['com' + e], pas = q.pasaje, x = viaje(p, d, e);
    const filas = [
      [`Tiquetes ida y vuelta desde ${sale()}`, `${notaMes(p)}${g > 1 ? `. ${cop(tiq / g)} por persona` : ''}`, tiq, v.fuente ? fuente(v.fuente) : estimado()],
      [`Alojamiento, ${d - 1} ${d === 2 ? 'noche' : 'noches'}`, `${cop(cama[0] * c)} por persona y noche`, x.cama * g, deAlla(p, 'cama' + e)],
      [`Comida, ${d} días`, `${cop(com[0] * c)} por persona y día, ${e === 'eco' ? 'entre supermercado y puestos de calle' : 'en restaurantes'}`, x.com * g, deAlla(p, 'com' + e)],
      ...(pas ? [['Metro o bus', '4 pasajes al día', x.pas * g, deAlla(p, 'pasaje')]] : []),
      ...(x.paseos ? [['Paseos y entradas', `${cop(q['paseo' + e][0] * c)} por persona y día`, x.paseos * g, deAlla(p, 'paseo' + e)]] : []),
      ...escapadas(p).map((t) => [`Escapada: ${esc(t.lugar)}`, frase(comoIr(t)), valeIr(t) * g, fuente(t.fuente)]),
      ...(x.seguro ? [['Seguro de viaje', `${cop(D.seguro.dia)} por persona y día, el plan de 7 días de Sura`, x.seguro * g, fuente(D.seguro.url)]] : []),
      ...(x.visa ? [['Visa', esc(p.visa.costo), x.visa * g, fuente(p.visa.urlCosto)]] : []),
    ];
    const t = d3.sum(filas, (f) => f[2]);
    caja.innerHTML = `<p class="total">≈ ${cop(t)}</p><p>Son <b>${veces(t / base())} salarios mínimos</b> de Colombia${g > 1 ? ` para ${g} personas` : ''}.</p>${alcanza(p, x.total)}
      <ul class="cuenta">${filas.map(([a, b, x, y]) => `<li><span>${a}<small>${b}</small><small>${y}</small></span><span>${cop(x)}</span></li>`).join('')}</ul>
      ${listaEscapadas(p)}${v.m ? porMes(p, v) : ''}${boton}<p class="nota">No incluye ${x.visa === null ? 'la visa, ' : ''}${E.extras ? '' : 'el seguro, los paseos '}${x.visa === null || !E.extras ? 'ni ' : ''}las compras. ${{ momondo: `El tiquete es el precio promedio que publica Momondo, consultado el 28 de diciembre de 2026.`, copa: `El tiquete es el punto medio entre la tarifa más baja y la más alta de las mejores de cada mes en Copa (${v.fecha}).` }[v.tipo] || (E.desde === 'CLO' ? 'El tiquete desde Cali no tiene rango publicado: se calcula a partir del de Bogotá.' : 'El rango del tiquete se estima por distancia.')} Los precios cambian mucho según la fecha${E.mes ? '. El hotel y la comida no se ajustan por mes' : ''}.</p>`;
  };

  // ---------- mejor época ----------
  const pintarClima = () => {
    const p = porId.get(E.id), c = p.clima, v = vuelo(p), n = esc(p.ciudad);
    const barato = v?.mes ? `<p>El tiquete desde ${sale()} suele ser más barato en <b>${MESES[v.mes - 1]}</b>, según Momondo.</p>` : '', bt = v?.mes ? fuente(v.fuente, 'Mes más barato') : '';
    $('#viajeN').textContent = p.nombre; $('#lugar').innerHTML = p.atractivo ? foto(p) + chevere(p, false, true) : '';
    if (!c) { $('#clima').innerHTML = `<p>Todavía no tengo el clima de ${n}: solo está para los ${P.filter((x) => x.clima).length} países del ranking.</p>${barato}${bt ? `<p class="enlaces nota">${bt}</p>` : ''}`; return; }
    const max = Math.max(...c.mm, 60), moja = c.mm.indexOf(Math.max(...c.mm)), seco = Math.max(...c.mm) < 20;
    $('#clima').innerHTML = `<p class="nivel">${frase(tramos(c.mejor))}</p>${E.mes ? `<p>${climaMes(p)}</p>` : ''}<p>${seco ? `En ${n} casi no llueve en todo el año.` : `En ${n}, el mes que más llueve es ${MESES[moja]}.`}${c.nota && !E.mes ? ' ' + esc(c.nota) : ''}</p>${barato}
      <div class="meses" role="table" aria-label="Lluvia y temperatura por mes en ${n}">${c.mm.map((m, i) => `<div role="row" class="${c.mejor.includes(i + 1) ? 'buen' : ''}${E.mes === i + 1 ? ' tuyo' : ''}" title="${frase(MESES[i])}: ${m} mm de lluvia, de ${c.min[i]} a ${c.max[i]} °C"><span class="lluvia" aria-hidden="true"><i style="height:${((m / max) * 100).toFixed(0)}%"></i></span><b role="rowheader"><span aria-hidden="true">${MES[i][0].toUpperCase()}</span><span class="oculto">${MESES[i]}</span></b><small role="cell">${c.max[i]}°<span class="oculto"> de máxima, ${c.min[i]}° de mínima, ${m} mm de lluvia</span></small></div>`).join('')}</div>
      <div class="claves nota"><span><i class="k-lluvia"></i>Lluvia (el mes más alto, ${Math.max(...c.mm)} mm)</span><span><i class="k-buen"></i>Mejores meses</span>${E.mes ? '<span><i class="k-tuyo"></i>Tu mes</span>' : ''}<span>° máxima promedio</span></div>
      <p class="enlaces nota">${fuenteClima(p)}${bt}</p>
      <p class="nota">Es el clima de ${n}${c.periodo ? `, promedio de ${c.periodo.replace('-', ' a ')}` : ''}. En otras regiones del país puede ser distinto. No tiene en cuenta huracanes ni temporada alta.</p>`;
  };

  // ---------- visa ----------
  const pintarVisa = () => {
    const p = porId.get(E.id), v = p.visa, caja = $('#visa');
    if (!v) { caja.innerHTML = `<p>No encontré qué piden en ${esc(p.nombre)}.</p>`; return; }
    const n = M.visa(p);
    caja.innerHTML = `<p class="nivel"><i style="background:var(--b${n})"></i>${VISA[v.tipo]}</p>
      <dl class="datos"><div><dt>Cuántos días</dt><dd>${n === 3 && !v.dias ? 'Los define la visa' : esc(v.dias) || 'Sin dato'}</dd></div>${n > 1 ? `<div><dt>Cuánto cuesta</dt><dd>${esc(v.costo) || 'No encontré el precio'}</dd></div>` : ''}</dl>
      ${v.nota ? `<p class="nota">${esc(v.nota)}</p>` : ''}${v.confirma ? `<p class="aviso">Las fuentes no coinciden. ${esc(v.confirma)}</p>` : ''}
      <p class="enlaces">${fuente(v.url, 'Fuente de la visa')}${v.urlCosto ? fuente(v.urlCosto, 'Fuente del costo') : ''}</p>
      <p class="nota">Las reglas cambian. Confirma con la embajada o la aerolínea antes de comprar el tiquete.</p>`;
  };

  // ---------- idioma y seguridad ----------
  const pintarIdioma = () => {
    const p = porId.get(E.id), i = p.idioma, n = i.nivel;
    const filas = [[i.oficiales.length > 1 ? 'Idiomas oficiales' : 'Idioma oficial', lista_y(i.oficiales)]];
    if (i.es >= 40 && !i.oficiales.includes('español')) filas.push(['Hablan español', `${i.es} %`]);
    if (i.en && !(n === 1 && i.en < 5)) filas.push(['Hablan inglés', `${i.en} %`]);
    if (i.ef) filas.push(['Nivel de inglés (EF)', `${i.ef}: ${i.ef >= 600 ? 'muy alto' : i.ef >= 550 ? 'alto' : i.ef >= 500 ? 'medio' : i.ef >= 450 ? 'bajo' : 'muy bajo'}`]);
    if (filas.length === 1 && n !== 1) filas.push(['Inglés', 'Sin dato']);
    $('#idioma').innerHTML = `<p class="nivel"><i ${n ? `style="background:var(--b${n})"` : 'class="rayado"'}></i>${textoIdioma(p)}</p>
      <dl class="datos">${filas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p class="enlaces">${fuente(CLDR, 'Idiomas del país')}${i.ef ? fuente(EF, 'Índice de inglés') : ''}</p>
      <p class="nota">Es un promedio de todo el país. En zonas turísticas suele haber más inglés, y en el campo, menos. Para vivir o trabajar casi siempre piden el idioma local.</p>`;
  };
  const pintarSeguridad = () => {
    const p = porId.get(E.id), a = p.alerta, dia = (f) => { const [y, m, d] = f.split('-'); return `${+d} ${MES[m - 1]} ${y}`; };
    const fila = (quien, n, f) => `<div><dt>${quien}</dt><dd>${n ? `Nivel ${n}<small>${dia(f)}</small>` : 'No publica alerta'}</dd></div>`;
    $('#seguridad').innerHTML = `<p class="nivel"><i style="background:var(--${['n0', 'r1', 'r2', 'r3'][a.nivel - 1]})"></i>${ALERTA[a.nivel]}</p>
      <dl class="datos">${fila('Estados Unidos', a.eeuu, a.fechaEeuu)}${fila('Canadá', a.canada, a.fechaCanada)}</dl>
      <h4>Por qué está en este nivel</h4>${a.motivos?.length ? `<ul class="motivos">${a.motivos.map((m) => `<li>${esc(frase(m))}</li>`).join('')}</ul>` : ''}${porQue(p)}
      <p class="enlaces">${fuentesAlerta(p)}</p>
      <details class="chevere"><summary>Qué quiere decir cada nivel</summary><ul class="niveles">
        <li>${punto(1)}<b>1. Precaución normal.</b> Los cuidados de cualquier viaje.</li>
        <li>${punto(2)}<b>2. Más precaución.</b> Hay riesgos concretos, como robos, protestas o atentados. Se viaja, pero con más cuidado.</li>
        <li>${punto(3)}<b>3. Replantear el viaje.</b> Riesgos serios: recomiendan ir solo si hace falta.</li>
        <li>${punto(4)}<b>4. No viajar.</b> Peligro para la vida, y muchas veces sin ayuda consular.</li></ul>
        <p><b>Colombia está en ${COL.alerta.nivel}.</b> ${esc(COL.alerta.porque)}</p></details>
      <p class="nota">Va de 1 (precaución normal) a 4 (no viajar), y se muestra la más alta. Son avisos pensados para sus propios ciudadanos: a Colombia le ponen nivel ${COL.alerta.eeuu} y ${COL.alerta.canada}. Muchas veces el riesgo es solo en algunas zonas, así que lee el detalle. Los motivos son un resumen mío de esas alertas, y las noticias son de finales de diciembre de 2026: no se actualizan solas.${p.id === 'PSE' ? ' Estados Unidos pone nivel 4 a Gaza y 3 a Cisjordania.' : ''}</p>`;
  };

  // ---------- bancos ----------
  const pintarBancos = () => {
    const p = porId.get(E.id), b = p.banco, n = esc(p.nombre);
    const buscar = `https://www.google.com/search?hl=es&q=${encodeURIComponent(`abrir cuenta de ahorros en ${p.nombre} siendo extranjero no residente requisitos banco`)}`;
    if (!b) { $('#bancos').innerHTML = `<p>Todavía no he investigado los bancos de ${n}. Ya están listos ${P.filter((x) => x.banco).length} países: míralos en el mapa, en la pestaña Bancos.</p><a class="boton" href="${buscar}" target="_blank" rel="noopener">Buscar en Google</a>`; return; }
    $('#bancos').innerHTML = `<p class="nivel"><i ${b.nivel ? `style="background:var(--b${b.nivel})"` : 'class="rayado"'}></i>${NIVEL[b.nivel] || 'No encontré una respuesta clara'}</p>
      <dl class="datos">
        <div><dt>Bancos principales</dt><dd>${b.bancos.map(esc).join('<br>')}</dd></div>
        <div><dt>Dónde es más fácil</dt><dd>${esc(b.facil) || 'Las fuentes no señalan uno'}</dd></div>
      </dl>
      <h3>Qué piden</h3><p>${esc(b.requisitos)}</p>
      <h3>Ten en cuenta</h3><p>${esc(b.ojo)}</p>
      <p class="enlaces">${fuente(b.url, b.url.includes('web.archive.org') ? 'Ver copia guardada de la página' : { oficial: 'Ver la norma oficial', banco: 'Ver la página del banco', guia: 'Ver la guía consultada' }[b.tipo])}${fuente(buscar, 'Buscar más')}</p>
      <p class="nota">${b.tipo === 'guia' ? 'Este dato viene de una guía, no del banco. ' : ''}El banco siempre puede pedir más papeles o decir que no. Escríbele antes de viajar.</p>`;
  };

  // ---------- tabla ----------
  const clave = { puntaje: M.puntaje, nombre: (p) => p.nombre, salario: M.salario, veces: M.salario, rinde: M.rinde, costo: M.costo, vuelo: M.vuelo, visa: M.visa, alerta: M.alerta };
  const pintarTabla = () => {
    const t = plano($('#filtro').value.trim()), reg = $('#region').value, g = clave[E.orden];
    let L = P.filter((p) => (!t || plano(p.nombre).includes(t)) && (!reg || p.region === reg));
    const con = L.filter((p) => g(p) != null), sin = L.filter((p) => g(p) == null).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    con.sort((a, b) => (E.orden === 'nombre' ? a.nombre.localeCompare(b.nombre, 'es') : g(a) - g(b)) * (E.asc ? 1 : -1));
    L = [...con, ...sin];
    const corte = E.todas || t || reg ? L.length : 25;
    $('#tabla tbody').innerHTML = L.slice(0, corte).map((p) => {
      const v = M.salario(p), r = M.rinde(p), s = M.puntaje(p), raya = '<td class="n">–</td>';
      return `<tr class="${p.id === E.id ? 'sel' : ''}"><td><button type="button" data-id="${p.id}">${esc(p.nombre)}</button></td>
        ${s != null ? `<td class="n">${f0.format(s)}</td>` : raya}${vuelo(p) ? `<td class="n">${vuelo(p).fuente ? '' : '≈ '}${millones(M.vuelo(p))}</td>` : raya}<td>${p.visa ? ['Sin visa', 'En línea o al llegar', 'Con visa'][M.visa(p) - 1] : '–'}</td><td>${p.alerta.nivel} de 4</td><td>${esc(lista_y(p.idioma.oficiales))}</td>${p.rel ? `<td class="n">${veces(p.rel.hogar)}</td>` : raya}
        ${v != null ? `<td class="n">${cop(enCop(p))}<small>${local(p.id === 'COL' ? base() : p.mensual, p.moneda)}</small></td><td class="n">${veces(v)}</td>` : `<td class="n">${{ sin_minimo: 'No tiene', simbolico: 'Simbólico' }[p.tipo] || 'Sin dato'}</td>${raya}`}
        ${r != null ? `<td class="n">${veces(r)}</td>` : raya}<td>${vuelo(p)?.fuente ? fuente(vuelo(p).fuente, 'Tiquete') : ''}${D.fuentes[p.fuente] ? fuente(D.fuentes[p.fuente].url, 'Salario') : ''}${p.banco ? fuente(p.banco.url, 'Bancos') : ''}${p.visa ? fuente(p.visa.url, 'Visa') : ''}</td></tr>`;
    }).join('') || '<tr><td colspan="11">Ningún país coincide con la búsqueda.</td></tr>';
    document.querySelectorAll('#tabla th').forEach((th) => { const o = th.firstElementChild?.dataset.o; if (o === E.orden) th.setAttribute('aria-sort', E.asc ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); });
    const b = $('#verMas'); b.hidden = L.length <= 25 || !!t || !!reg; b.textContent = E.todas ? 'Ver menos' : `Ver los ${L.length} países`;
  };
  $('#tabla thead').onclick = (e) => { const o = e.target.dataset.o; if (!o) return; E.asc = E.orden === o ? !E.asc : o === 'nombre'; E.orden = o; pintarTabla(); };
  $('#tabla tbody').onclick = (e) => { const id = e.target.dataset.id; if (id && id !== 'COL') abrirViaje(id); };
  $('#verMas').onclick = () => { E.todas = !E.todas; pintarTabla(); };
  $('#filtro').oninput = pintarTabla; $('#region').onchange = pintarTabla;
  $('#region').insertAdjacentHTML('beforeend', [...new Set(P.map((p) => p.region))].sort((a, b) => a.localeCompare(b, 'es')).map((r) => `<option>${r}</option>`).join(''));

  // ---------- buscador ----------
  const inp = $('#pais'), lista = $('#lista'), ord = P.filter((p) => p.id !== 'COL').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  let act = 0, ops = [];
  const cerrar = () => { lista.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); inp.value = porId.get(E.id).nombre; };
  const marcar = () => { [...lista.children].forEach((li, i) => { li.setAttribute('aria-selected', i === act); if (i === act) { inp.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } }); };
  const abrir = (t) => {
    const b = plano(t.trim());
    ops = ord.filter((p) => plano(p.nombre).includes(b)).sort((x, y) => plano(y.nombre).startsWith(b) - plano(x.nombre).startsWith(b));
    lista.innerHTML = ops.map((p, i) => { const v = M.puntaje(p); return `<li role="option" id="op${i}" data-id="${p.id}">${esc(p.nombre)}<small>${v != null ? f0.format(v) + ' puntos' : ''}</small></li>`; }).join('') || '<li>Ningún país con ese nombre</li>';
    lista.hidden = false; inp.setAttribute('aria-expanded', 'true');
    act = b ? 0 : Math.max(0, ops.findIndex((p) => p.id === E.id)); marcar();
  };
  inp.onfocus = () => { inp.select(); abrir(''); };
  inp.onclick = () => { if (lista.hidden) abrir(''); };
  inp.oninput = () => abrir(inp.value);
  inp.onblur = cerrar;
  inp.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (lista.hidden) return abrir(''); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % (ops.length || 1); marcar(); }
    else if (e.key === 'Enter' && ops[act]) { abrirViaje(ops[act].id); inp.blur(); }
    else if (e.key === 'Escape') inp.blur();
  };
  lista.onpointerdown = (e) => e.preventDefault();
  lista.onclick = (e) => { const id = e.target.closest('li')?.dataset.id; if (id) { abrirViaje(id); inp.blur(); } };

  // ---------- controles ----------
  const grupo = (sel, fn) => $(sel).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $(sel).querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); fn(b.dataset.v);
  });
  const ponerIngreso = (v) => { E.ingreso = v; $('#ingreso').value = f0.format(v); pintarVivir(); };
  let nMin = 1;
  const cambiarBase = () => { $('#baseCop').textContent = copExacto(base()); if (nMin) E.ingreso = Math.round(base() * nMin); $('#ingreso').value = f0.format(E.ingreso); pintar(); };
  grupo('#anio', (v) => { E.anio = v; cambiarBase(); });
  $('#auxilio').onchange = (e) => { E.aux = e.target.checked; cambiarBase(); };
  grupo('#vistas', (v) => { E.vista = v; pintarMapa(); });
  grupo('#modoPrecios', (v) => { E.modo = v; pintarPrecios(); });
  $('#rapidos').onclick = (e) => { const n = +e.target.dataset.n; if (n) { nMin = n; ponerIngreso(Math.round(base() * n)); } };
  $('#ingreso').oninput = (e) => { nMin = 0; ponerIngreso(Math.min(1e12, +e.target.value.replace(/\D/g, '') || 0)); };
  $('#compartir').onclick = async (e) => {
    const p = porId.get(E.id), url = location.href, b = e.currentTarget;
    try {
      if (navigator.share) return await navigator.share({ title: document.title, text: `Viajar a ${p.nombre}: costo, visa, seguridad y clima`, url });
      await navigator.clipboard.writeText(url); b.textContent = 'Enlace copiado';
    } catch (err) { if (err.name === 'AbortError') return; b.textContent = 'No se pudo copiar'; }
    setTimeout(() => { b.textContent = 'Compartir'; }, 1800);
  };

  function pintar() { $('#vidaN').textContent = porId.get(E.id).nombre; pintarMapa(); pintarFicha(); pintarSueldo(); pintarRanking(); pintarComparar(); pintarPrecios(); pintarVivir(); pintarViajar(); pintarClima(); pintarVisa(); pintarIdioma(); pintarSeguridad(); pintarBancos(); pintarTabla(); }
  function elegir(id) { E.id = id; inp.value = porId.get(id).nombre; history.replaceState(null, '', '#' + id); pintar(); }

  // ---------- método ----------
  const e = D.error, pc = (x) => `±${f0.format(x * 100)} %`;
  $('#metodo').innerHTML = `
    <div><h3>Costo del viaje</h3><p>Suma el punto medio del tiquete, lo que cuesta dormir, comer y moverse allá, el seguro, los paseos, la escapada que escojas y la visa, por persona. Una semana son 7 días de comida y transporte y 6 noches. El tiquete es el precio promedio que publica Momondo: el del mes que escojas o, sin mes, el promedio del año. No uso un mes que se dispara o se hunde solo frente a los vecinos, porque suele venir de muy pocas búsquedas: hoy son 6. Cuba y Trinidad y Tobago vienen de Copa y no tienen precio por mes. El hotel y la comida no cambian con el mes.</p></div>
    <div><h3>Presupuesto y tipo de viaje</h3><p>El presupuesto es por persona y se compara con el costo total del viaje. Playa, ciudad, naturaleza e historia las asigné yo a partir de las guías de Wikivoyage. Si ese plan queda lejos de la ciudad de llegada, sumo la primera escapada de la lista que sirva para ese plan, y puedes cambiarla en «Tu viaje a…».</p></div>
    <div><h3>Escapadas</h3><p>Hay ${d3.sum(P, (p) => p.traslados?.length || 0)} en ${P.filter((p) => p.traslados).length} países, con precio de ida y vuelta por persona. Los vuelos internos son el promedio del año en Momondo. Los trenes, buses y ferris salen de GoTripzi, de las empresas o de guías de viaje, y algunos no dicen de cuándo es el precio. No sumo dormir allá, ni el transporte dentro de ese sitio.</p></div>
    <div><h3>Paseos y seguro</h3><p>Los paseos son lo que GoTripzi calcula por día en entradas y tours. Tiene dato para ${P.filter((p) => p.precio?.paseoeco?.[1]).length} países; en los demás lo estimo por el nivel de precios, con un error típico de ${pc(e.paseoeco)} en estilo económico y ${pc(e.paseomid)} en cómodo. Si además sumas la entrada de una escapada, una parte puede quedar contada dos veces. El seguro es una sola tarifa para todos los destinos: ${cop(D.seguro.dia)} por día, el plan de 7 días de Sura para Centroamérica y el Caribe que publicó La República en abril de 2026. Cambia según el destino, la edad y los días. Puedes quitar los dos con la casilla «Sumar seguro de viaje y paseos».</p></div>
    <div><h3>Puntaje</h3><p>Cada destino recibe de 0 a 100 en cinco cosas, y el puntaje es el promedio según lo que te importa cada una. Costo: 100 para el viaje más barato y 0 para el más caro, entre los que tienen tiquete publicado. Seguridad: alerta 1 da 100, alerta 2 da 67, alerta 3 da 33 y alerta 4 da 0. Visa: 100 si entras sin visa, 75 con permiso electrónico, 50 si es por internet o al llegar, y 0 si hay que sacarla antes. Idioma: 100 con español, 50 con inglés y 0 con otro. Clima: 100 si ese mes casi no llueve y la máxima está entre 21 y 30 °C, y baja con la lluvia, el frío o el calor. Esas escalas las decidí yo: sirven para ordenar opciones, no miden qué tan bueno es un país.</p></div>
    <div><h3>Salarios mínimos</h3><p>Cada cifra tiene su fuente en la ficha del país. Para Europa uso Eurostat. Para el resto, la OIT, normas nacionales y prensa de 2026. Los montos por hora, día o semana se llevan a un mes. Cuando el mínimo cambia por región o sector, tomo uno de referencia y la nota dice cuál.</p></div>
    <div><h3>Lo que rinde</h3><p>Compara el salario mínimo de cada país con los precios de ese mismo país, y eso con lo que rinde el mínimo de Colombia en Colombia. No es el sueldo colombiano gastado allá: para eso está «Cuánto necesitas al mes». Se conoce como paridad de poder adquisitivo. Uso los índices de precios del Programa de Comparación Internacional (Banco Mundial, 2021) y los actualizo con los factores del FMI para 2026 y la tasa de cambio de hoy: 1 dólar = ${copExacto(D.cop)}.</p></div>
    <div><h3>Precios</h3><p>Las comidas, el transporte y el alojamiento son precios publicados cuando los hay. Los que llevan ≈ son estimados a partir del nivel de precios del país. Al probar el cálculo donde sí hay precio real, el error típico fue de ${pc(e.cafe)} en café, ${pc(e.almuerzo)} en almuerzo, ${pc(e.camamid)} en hotel, ${pc(e.pasaje)} en transporte y ${pc(e.arriendo)} en arriendo. Fuera de Colombia, los servicios, el mercado y el desayuno siempre son estimados.</p></div>
    <div><h3>Arriendos</h3><p>Hay precio publicado para ${P.filter((p) => p.renta).length} ciudades: un apartamento de una habitación en el centro. Casi todos vienen de Numbeo, donde la gente reporta lo que paga, a través de Deutsche Bank y otros informes de 2026. Unos pocos usan otro método, así que compáralos con cuidado. Donde no hay precio publicado, el cálculo puede quedar por encima de lo real en los países más baratos: en Egipto e India se pasa un 50 %.</p></div>
    <div><h3>Visas</h3><p>Comparé Wikipedia y Passport Index a finales de 2026. Cuando no coinciden, la ficha lo avisa. El costo aparece solo donde lo encontré, y casi nunca incluye los servicios del centro de visas. Cuando lo hay, se suma al total del viaje, convertido a pesos con la tasa de hoy. A la visa de Estados Unidos no le sumo el cobro nuevo de US$250, porque no está claro si ya rige.</p></div>
    <div><h3>Idioma</h3><p>Los idiomas oficiales y el porcentaje que habla cada uno vienen de Unicode (CLDR). El nivel de inglés es el índice de EF de 2026. Digo que te defiendes con inglés cuando es oficial, lo habla al menos la mitad de la gente o EF lo califica como alto.</p></div>
    <div><h3>Qué hay de chévere</h3><p>Es un resumen escrito para esta página, y los lugares están revisados contra las guías de Wikivoyage, que están en inglés. Solo lo tienen los países del ranking.</p></div>
    <div><h3>Seguridad</h3><p>Son las alertas oficiales de viaje de Estados Unidos y Canadá, bajadas de sus datos abiertos. Canadá usa cuatro frases en vez de números, y las paso a la misma escala de 1 a 4. También influyen razones políticas, no solo el delito. El porqué de cada nivel es un resumen de esos textos. Lo reciente sale de prensa o de las mismas alertas, y solo lo puse en ${P.filter((p) => p.alerta?.reciente).length} países donde encontré algo importante y con fuente.</p></div>
    <div><h3>Mejor época</h3><p>Uso promedios de lluvia y temperatura de la ciudad de llegada, casi todos de los servicios meteorológicos nacionales a través de la OMM. Unos pocos vienen de Wikivoyage. Un cálculo descuenta puntos por lluvia, por máximas de menos de 21 °C y por máximas de más de 30 °C, y deja los meses con mejor puntaje. Vale para esa ciudad, no para todo el país. Varios promedios son de hace décadas. El mes más barato para volar es el que indica Momondo.</p></div>
    <div><h3>Fotos</h3><p>Son de Wikimedia Commons, de uso libre. Cada una lleva su autor y su licencia. Están recortadas y reducidas.</p></div>
    <div><h3>Tiquetes</h3><p>Hay precio publicado para ${P.filter((p) => p.vuelo?.fuente).length} países desde Bogotá y ${P.filter((p) => p.vueloCali?.fuente).length} desde Cali. Casi todos son el rango normal de ida y vuelta que muestra Momondo, consultado a finales de diciembre de 2026. Cuba y Trinidad y Tobago salen de las tarifas más bajas de cada mes en Copa. Desde Cali, lo que falta se calcula a partir del precio de Bogotá, con un error típico de ${pc(e.cali)}. Desde Bogotá, por distancia: al probar ese cálculo donde sí hay precio, el error típico fue de ${pc(e.vuelo)}, pero en destinos con pocos vuelos puede quedar muy por debajo. Antes de decidir, mira el precio real con el botón.</p></div>
    
    <div><h3>Bancos</h3><p>Revisé ${P.filter((p) => p.banco).length} países a finales de 2026, con normas oficiales, páginas de bancos y guías para extranjeros. Los requisitos cambian y dependen de la sucursal, así que sirven para saber por dónde empezar.</p></div>
    <details><summary>Ver todas las fuentes</summary><ul>
      <li><a href="https://www.exchangerate-api.com">Rates By Exchange Rate API</a> (tasas de cambio)</li>
      <li><a href="https://www.worldbank.org/en/programs/icp">Banco Mundial, Programa de Comparación Internacional 2021</a></li>
      <li><a href="https://www.imf.org/en/publications/weo">FMI, Perspectivas de la Economía Mundial</a></li>
      <li><a href="https://gotripzi.com/destinations/bogota-co/cost">GoTripzi, costos por ciudad</a></li>
      <li><a href="https://www.pricele.online/items/cappuccino">Pricele, precio del capuchino</a> (con datos de Numbeo)</li>
      <li><a href="https://worldweather.wmo.int/en/home.html">Organización Meteorológica Mundial, clima por ciudad</a></li>
      <li><a href="https://commons.wikimedia.org">Wikimedia Commons, fotos</a></li>
      <li><a href="https://www.momondo.com.co/vuelos/bogota">Momondo, tiquetes desde Bogotá</a></li>
      <li><a href="https://www.copaair.com/es-co/vuelos-desde-bogota">Copa, tarifas desde Bogotá</a></li>
      <li><a href="https://parisauthority.com/en/articles/transport-prices-ranking-2027">Paris Authority, pasajes en 28 ciudades</a></li>
      ${Object.values(D.fuentes).map((f) => `<li><a href="${esc(f.url)}">${esc(f.nombre)}</a></li>`).join('')}
      ${[...new Map(D.bogota.filter((b) => b.fuente !== 'supuesto').map((b) => [b.fuente, b])).values()].map((b) => `<li><a href="${esc(b.fuente)}">Bogotá: ${b.nombre.toLowerCase()}</a></li>`).join('')}
    </ul></details>`;
  $('#pie').textContent = `Tasas de cambio del ${new Date(D.actualizado + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}. ${P.length} países y territorios.`;

  const deHash = () => { const id = location.hash.slice(1).toUpperCase(); return porId.has(id) && id !== 'COL' ? id : null; };
  addEventListener('hashchange', () => { const id = deHash(); if (id && id !== E.id) elegir(id); });
  addEventListener('resize', tamPunto);
  for (const c in opciones) poner(c, E[c]);
  const pedido = deHash();
  E.id = pedido || orden()[0].p.id; inp.value = porId.get(E.id).nombre;
  $('#ajustes').open = matchMedia('(min-width:980px)').matches;
  tamPunto(); pintar();
  // Un enlace compartido abre directo el viaje a ese país.
  if (pedido) $('#t-viajar').scrollIntoView();
})();
