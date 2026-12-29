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
  const E = { id: 'ESP', anio: '2026', aux: false, vista: 'salario', modo: 'precio', estilo: 'eco', dias: 7, personas: 1, ingreso: 1750905, orden: 'veces', asc: false, todas: false };

  // ---------- formato ----------
  const nf = (o) => new Intl.NumberFormat('es-CO', o);
  const f0 = nf({ maximumFractionDigits: 0 }), f1 = nf({ minimumFractionDigits: 1, maximumFractionDigits: 1 }), f2 = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cop = (v) => '$' + f0.format(v >= 1e6 ? Math.round(v / 1000) * 1000 : v >= 1e4 ? Math.round(v / 100) * 100 : Math.round(v / 10) * 10);
  const copExacto = (v) => '$' + f0.format(Math.round(v));
  const millones = (v) => '$' + (v >= 1e7 ? f0 : f1).format(v / 1e6) + ' M';
  const veces = (v) => (v >= 10 ? f0 : v >= 1 ? f1 : v >= 0.01 ? f2 : null)?.format(v) ?? 'menos de 0,01';
  const local = (v, m) => { try { return new Intl.NumberFormat('es-CO', { style: 'currency', currency: m, currencyDisplay: 'code', maximumFractionDigits: v < 100 ? 2 : 0, minimumFractionDigits: 0 }).format(v); } catch { return `${m} ${f0.format(v)}`; } };
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fecha = (d) => { const [a, m] = (d || '').split('-'); return m ? `${MES[m - 1]} ${a}` : a || ''; };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const GT = (p) => `https://gotripzi.com/destinations/${p}/cost`, PRICELE = 'https://www.pricele.online/items/cappuccino';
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
  const deAlla = (p, k, texto) => { const u = urlPrecio(p, k); return u ? fuente(u, texto) : estimado(); };

  // ---------- cálculos ----------
  const base = () => D.colombia[E.anio] + (E.aux ? D.colombia['auxilio' + E.anio] : 0);
  const efectivo = (p) => p.usd && p.tipo !== 'simbolico';
  const enCop = (p) => (p.id === 'COL' ? base() : p.usd * D.cop);
  const NIVEL_VISA = { cedula: 1, libre: 1, eta: 2, evisa: 2, llegada: 2, visa: 3 };
  const M = {
    salario: (p) => (efectivo(p) ? enCop(p) / base() : null),
    rinde: (p) => (efectivo(p) && p.rel ? enCop(p) / base() / p.rel.hogar : null),
    costo: (p) => p.rel?.hogar ?? null,
    vuelo: (p) => (p.vuelo ? (p.vuelo.min + p.vuelo.max) / 2 : null),
    banco: (p) => p.banco?.nivel || null,
    visa: (p) => (p.visa ? NIVEL_VISA[p.visa.tipo] : null),
  };
  const css = (v) => `var(--${v})`;
  const CORTES = [0.25, 0.5, 0.8, 1.25, 2, 4], CORTES_COSTO = [0.5, 0.65, 0.85, 1.15, 1.4, 1.8], CORTES_VUELO = [2e6, 4e6, 6e6, 8e6];
  const DIV = ['r3', 'r2', 'r1', 'n0', 'a1', 'a2', 'a3'].map(css), DIV_INV = [...DIV].reverse(), SEC = ['s1', 's2', 's3', 's4', 's5'].map(css);
  const VISTA = {
    salario: { que: 'Cuántos salarios mínimos de Colombia equivalen a uno de cada país, al cambio de hoy.', cortes: CORTES, col: DIV, eti: ['¼', '½', '0,8', '1,25', '2', '4'], izq: 'Gana menos', der: 'Gana más' },
    rinde: { que: 'Lo mismo, pero ajustado a los precios de cada país: lo que ese sueldo alcanza a comprar allá.', cortes: CORTES, col: DIV, eti: ['¼', '½', '0,8', '1,25', '2', '4'], izq: 'Alcanza para menos', der: 'Alcanza para más' },
    costo: { que: 'Cuánto cuesta la vida frente a Colombia. En 1, cuesta igual.', cortes: CORTES_COSTO, col: DIV_INV, eti: ['0,5', '0,65', '0,85', '1,15', '1,4', '1,8'], izq: 'Más barato', der: 'Más caro' },
    vuelo: { que: 'Tiquete de ida y vuelta desde Bogotá, precio medio por persona.', cortes: CORTES_VUELO, col: SEC, eti: ['$2 M', '$4 M', '$6 M', '$8 M'], izq: 'Más barato', der: 'Más caro' },
    banco: { que: 'Qué tan fácil es abrir una cuenta de ahorros siendo colombiano y sin vivir allá.', cortes: [1.5, 2.5], col: ['b1', 'b2', 'b3'].map(css), nombres: ['Basta el pasaporte', 'Con condiciones', 'Piden residencia o visa'] },
    visa: { que: 'Qué te piden para entrar como turista con pasaporte colombiano.', cortes: [1.5, 2.5], col: ['b1', 'b2', 'b3'].map(css), nombres: ['Sin visa', 'Por internet o al llegar', 'Visa antes de viajar'] },
  };
  const NIVEL = { 1: 'Suele bastar el pasaporte', 2: 'Se puede, con condiciones', 3: 'Casi siempre piden residencia o visa larga' };
  const VISA = { cedula: 'Entras sin visa, basta la cédula', libre: 'Entras sin visa', eta: 'Permiso electrónico antes de viajar', evisa: 'Visa por internet', llegada: 'Visa al llegar', visa: 'Necesitas visa antes de viajar' };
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
    if (E.vista === 'vuelo') return p.vuelo ? `${millones(p.vuelo.min)} a ${millones(p.vuelo.max)}` : 'Punto de partida';
    if (E.vista === 'banco') return p.id === 'COL' ? 'Tu país' : v ? NIVEL[v] : sinBanco(p);
    if (E.vista === 'visa') return p.id === 'COL' ? 'Tu país' : v ? VISA[p.visa.tipo] + (p.visa.dias ? `, ${p.visa.dias}` : '') : 'Sin dato';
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
    ruta.attr('d', E.vista === 'vuelo' && p.vuelo ? trazo({ type: 'LineString', coordinates: [[-74.15, 4.7], [p.lon, p.lat]] }) : null);
    $('#mapaQue').textContent = V.que;
    $('#leyenda').innerHTML = `<div class="escala">${V.col.map((c, i) => `<div><i style="background:${c}"></i><span>${V.nombres ? V.nombres[i] : i === 0 ? '&lt; ' + V.eti[0] : i === V.col.length - 1 ? '&gt; ' + V.eti.at(-1) : `${V.eti[i - 1]}–${V.eti[i].replace('$', '')}`}</span></div>`).join('')}</div>
      <div class="claves">${V.izq ? `<span>${V.izq} ← → ${V.der}</span>` : ''}<span><i class="c-col"></i>Colombia</span><span><i class="rayado"></i>${E.vista === 'banco' ? 'Sin investigar o sin respuesta clara' : E.vista === 'costo' || E.vista === 'visa' ? 'Sin dato' : E.vista === 'vuelo' ? 'No aplica' : 'Sin mínimo o sin dato'}</span></div>`;
  };

  // ---------- ficha ----------
  const barras = (filas) => {
    const max = Math.max(...filas.map((f) => f[1]));
    return `<div class="monedas">${filas.map(([n, v, t, c]) => `<div class="mon"><span>${n}</span><div class="riel"><i class="${c}" style="width:${((v / max) * 58).toFixed(1)}%"></i><em>${t}</em></div></div>`).join('')}</div>`;
  };
  const pintarFicha = () => {
    const p = porId.get(E.id), n = esc(p.nombre), v = M.salario(p), r = M.rinde(p), f = D.fuentes[p.fuente];
    let h = `<h2>${n}</h2>`;
    if (v != null) {
      const mas = v >= 1;
      h += `<p class="sub">Salario mínimo: ${copExacto(enCop(p))} al mes</p>
        <div class="gordo"><b>${veces(mas ? v : 1 / v)}</b><span>${mas ? 'salarios mínimos de Colombia hacen uno de allá' : 'salarios mínimos de allá hacen uno de Colombia'}</span></div>
        ${barras([['Colombia', base(), cop(base()), 'c-col'], [n.length > 13 ? 'Allá' : n, enCop(p), cop(enCop(p)), 'c-otro']])}`;
      if (r != null) {
        const caro = p.rel.hogar;
        h += `<p class="lectura">Vivir allá cuesta <b>${veces(caro)} veces</b> lo que cuesta en Colombia. Con esos precios, ese sueldo rinde como <b>${veces(r)} ${r === 1 ? 'mínimo' : 'mínimos'}</b> de acá${r >= 1.08 ? ': alcanza para más.' : r <= 0.92 ? ': alcanza para menos.' : ': casi lo mismo.'}</p>`;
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
    if (p.vuelo) filas.push([`Tiquete a ${esc(p.ciudad)}`, `${millones(p.vuelo.min)} a ${millones(p.vuelo.max)}`]);
    if (p.visa) filas.push(['Visa', VISA[p.visa.tipo]]);
    if (filas.length) h += `<dl class="datos">${filas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
    if (p.nota) h += `<p class="nota">${esc(p.nota)}</p>`;
    if (p.confianza === 'baja') h += '<p class="aviso">Dato con poca certeza: las fuentes no coinciden o son viejas.</p>';
    h += `<div class="fuentes"><h3>Fuentes</h3>${f ? fuente(f.url, 'Salario de allá: ' + esc(f.nombre)) : ''}${fuente(FUENTE_COL[E.anio], `Salario de Colombia ${E.anio}`)}${fuente('https://www.exchangerate-api.com', 'Tasa de cambio')}${p.rel ? fuente('https://www.worldbank.org/en/programs/icp', 'Costo de vida: Banco Mundial') + fuente('https://www.imf.org/en/publications/weo', 'Costo de vida: FMI') : ''}${p.vuelo.fuente ? fuente(p.vuelo.fuente, 'Tiquete') : estimado('Cómo se estimó el tiquete')}${p.visa ? fuente(p.visa.url, 'Visa') : ''}</div>`;
    $('#ficha').innerHTML = h;
  };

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
  const viaje = (p, d, e) => {
    const q = p.precio, c = D.cop, cama = q['cama' + e], com = q['com' + e];
    const v = { tiq: M.vuelo(p), cama: cama[0] * c * (d - 1), com: com[0] * c * d, pas: q.pasaje ? q.pasaje[0] * c * 4 * d : 0 };
    v.alla = v.cama + v.com + v.pas; v.total = v.tiq + v.alla; v.dia = (cama[0] + com[0] + (q.pasaje?.[0] || 0) * 4) * c;
    v.estimado = !cama[1] || !com[1];
    return v;
  };

  // ---------- ranking ----------
  const R = { por: 'total', visa: 1, dias: 7, estilo: 'eco', todos: false };
  const pintarRanking = () => {
    const aptos = P.filter((p) => p.vuelo?.fuente && p.precio?.camaeco && p.visa);
    const L = aptos.filter((p) => M.visa(p) <= R.visa).map((p) => ({ p, v: viaje(p, R.dias, R.estilo) })).sort((a, b) => a.v[R.por] - b.v[R.por]);
    const max = Math.max(...L.map((x) => x.v[R.por])), [uno] = L, m = uno.v[R.por] / base();
    const que = { total: `Viajar ${R.dias} días a ${esc(uno.p.nombre)} es lo más barato`, tiq: `El tiquete a ${esc(uno.p.nombre)} es el más barato`, dia: `${esc(uno.p.nombre)} es donde menos se gasta por día` }[R.por];
    const parte = (x, c) => `<i class="${c}" style="width:${((x / max) * 100).toFixed(1)}%"></i>`;
    $('#ranking').innerHTML = `<p class="lectura">${que}: unos <b>${cop(uno.v[R.por])}</b> por persona, ${m < 1 ? `el ${f0.format(m * 100)} % de un salario mínimo` : `${veces(m)} salarios mínimos`}.</p>
      ${R.por === 'total' ? '<div class="claves nota"><span><i class="k-tiq"></i>Tiquete de ida y vuelta</span><span><i class="k-alla"></i>Dormir, comer y moverse</span></div>' : ''}
      <ol class="puestos">${L.slice(0, R.todos ? L.length : 10).map(({ p, v }, i) => `<li><b class="puesto">${i + 1}</b><div>
        <header><button type="button" data-id="${p.id}">${esc(p.nombre)}</button><span>${R.por !== 'tiq' && v.estimado ? '≈ ' : ''}${cop(v[R.por])}</span></header>
        <div class="tira">${R.por === 'total' ? parte(v.tiq, 'k-tiq') + parte(v.alla, 'k-alla') : parte(v[R.por], R.por === 'tiq' ? 'k-tiq' : 'k-alla')}</div>
        <p>${R.por === 'total' ? `Tiquete ${millones(v.tiq)}, allá ${millones(v.alla)}. ` : R.por === 'tiq' ? `De ${millones(p.vuelo.min)} a ${millones(p.vuelo.max)}, a ${esc(p.ciudad)}. ` : ''}${VISA[p.visa.tipo]}.</p>
        <p class="enlaces">${R.por === 'dia' ? '' : fuente(p.vuelo.fuente, 'Tiquete')}${R.por === 'tiq' ? '' : v.estimado ? estimado('Gasto allá: estimado') : deAlla(p, 'cama' + R.estilo, 'Gasto allá')}${fuente(p.visa.url, 'Visa')}</p></div></li>`).join('')}</ol>
      ${L.length > 10 ? `<button type="button" class="ver-mas" id="rkMas">${R.todos ? 'Ver solo los 10 primeros' : `Ver los ${L.length} países`}</button>` : ''}
      <p class="nota">Solo entran los ${aptos.length} países con tiquete publicado y precios de estadía. ≈ quiere decir que dormir o comer allá está estimado. No suma la visa, el seguro ni los paseos, y no mide qué tan seguro es el país.</p>`;
  };
  $('#rkFiltros').onchange = (e) => { const c = e.target.dataset.c, v = e.target.value; R[c] = c === 'visa' || c === 'dias' ? +v : v; pintarRanking(); };
  $('#ranking').onclick = (e) => {
    if (e.target.id === 'rkMas') { R.todos = !R.todos; pintarRanking(); if (!R.todos) $('#t-ranking').scrollIntoView(); return; }
    const id = e.target.dataset.id; if (!id) return;
    // Abre el detalle del viaje con los mismos días y estilo, para que la cifra coincida.
    E.dias = R.dias; E.estilo = R.estilo; E.personas = 1;
    for (const c of ['dias', 'personas']) { $('#' + c).value = E[c]; $(`#${c}V`).textContent = E[c]; }
    $('#estilo').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === E.estilo));
    elegir(id); $('#t-viajar').scrollIntoView();
  };

  // ---------- viajar ----------
  const pintarViajar = () => {
    const p = porId.get(E.id), q = p.precio, n = esc(p.ciudad), caja = $('#viajar'), v = p.vuelo, g = E.personas, d = E.dias, e = E.estilo;
    const tiq = ((v.min + v.max) / 2) * g;
    const enlace = `https://www.google.com/travel/flights?hl=es&curr=COP&q=${encodeURIComponent(`vuelos de Bogotá a ${p.ciudad}`)}`;
    const boton = `<a class="boton" href="${enlace}" target="_blank" rel="noopener">Ver tiquetes reales a ${n}</a>`;
    if (!q?.camaeco) { caja.innerHTML = `<p class="total">${cop(tiq)}</p><p>en tiquetes. No hay precios confiables de alojamiento y comida para ${esc(p.nombre)}.</p><p class="enlaces nota">${v.fuente ? fuente(v.fuente, 'Fuente del tiquete') : estimado('Cómo se estimó el tiquete')}</p>${boton}`; return; }
    const c = D.cop, cama = q['cama' + e], com = q['com' + e], pas = q.pasaje, x = viaje(p, d, e);
    const filas = [
      ['Tiquetes ida y vuelta', `${millones(v.min)} a ${millones(v.max)} por persona`, tiq, v.fuente ? fuente(v.fuente) : estimado()],
      [`Alojamiento, ${d - 1} ${d === 2 ? 'noche' : 'noches'}`, `${cop(cama[0] * c)} por persona y noche`, x.cama * g, deAlla(p, 'cama' + e)],
      [`Comida, ${d} días`, `${cop(com[0] * c)} por persona y día, ${e === 'eco' ? 'entre supermercado y puestos de calle' : 'en restaurantes'}`, x.com * g, deAlla(p, 'com' + e)],
      ...(pas ? [['Metro o bus', '4 pasajes al día', x.pas * g, deAlla(p, 'pasaje')]] : []),
    ];
    const t = d3.sum(filas, (f) => f[2]), v3 = M.visa(p) > 1;
    caja.innerHTML = `<p class="total">≈ ${cop(t)}</p><p>Son <b>${veces(t / base())} salarios mínimos</b> de Colombia${g > 1 ? ` para ${g} personas` : ''}.</p>
      <ul class="cuenta">${filas.map(([a, b, x, y]) => `<li><span>${a}<small>${b}</small><small>${y}</small></span><span>${cop(x)}</span></li>`).join('')}</ul>
      ${boton}<p class="nota">No incluye ${v3 ? 'la visa, ' : ''}seguro, paseos ni compras. ${{ momondo: `El rango del tiquete es el que Momondo da como normal para esta ruta (${v.fecha}).`, copa: `El rango del tiquete va de la tarifa más baja a la más alta entre las mejores de cada mes en Copa (${v.fecha}).` }[v.tipo] || 'El rango del tiquete se estima por distancia.'} Los precios cambian mucho según la fecha.</p>`;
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
  const clave = { nombre: (p) => p.nombre, salario: M.salario, veces: M.salario, rinde: M.rinde, costo: M.costo, vuelo: M.vuelo, visa: M.visa };
  const pintarTabla = () => {
    const t = plano($('#filtro').value.trim()), reg = $('#region').value, g = clave[E.orden];
    let L = P.filter((p) => (!t || plano(p.nombre).includes(t)) && (!reg || p.region === reg));
    const con = L.filter((p) => g(p) != null), sin = L.filter((p) => g(p) == null).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    con.sort((a, b) => (E.orden === 'nombre' ? a.nombre.localeCompare(b.nombre, 'es') : g(a) - g(b)) * (E.asc ? 1 : -1));
    L = [...con, ...sin];
    const corte = E.todas || t || reg ? L.length : 25;
    $('#tabla tbody').innerHTML = L.slice(0, corte).map((p) => {
      const v = M.salario(p), r = M.rinde(p), raya = '<td class="n">–</td>';
      return `<tr class="${p.id === E.id ? 'sel' : ''}"><td><button type="button" data-id="${p.id}">${esc(p.nombre)}</button></td>
        ${v != null ? `<td class="n">${cop(enCop(p))}<small>${local(p.id === 'COL' ? base() : p.mensual, p.moneda)}</small></td><td class="n">${veces(v)}</td>` : `<td class="n">${{ sin_minimo: 'No tiene', simbolico: 'Simbólico' }[p.tipo] || 'Sin dato'}</td>${raya}`}
        ${r != null ? `<td class="n">${veces(r)}</td>` : raya}${p.rel ? `<td class="n">${veces(p.rel.hogar)}</td>` : raya}${p.vuelo ? `<td class="n">${millones(M.vuelo(p))}</td>` : raya}<td>${p.visa ? ['Sin visa', 'En línea o al llegar', 'Con visa'][M.visa(p) - 1] : '–'}</td><td>${D.fuentes[p.fuente] ? fuente(D.fuentes[p.fuente].url, 'Salario') : ''}${p.banco ? fuente(p.banco.url, 'Bancos') : ''}${p.visa ? fuente(p.visa.url, 'Visa') : ''}</td></tr>`;
    }).join('') || '<tr><td colspan="8">Ningún país coincide con la búsqueda.</td></tr>';
    document.querySelectorAll('#tabla th').forEach((th) => { const o = th.firstElementChild?.dataset.o; if (o === E.orden) th.setAttribute('aria-sort', E.asc ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); });
    const b = $('#verMas'); b.hidden = L.length <= 25 || !!t || !!reg; b.textContent = E.todas ? 'Ver menos' : `Ver los ${L.length} países`;
  };
  $('#tabla thead').onclick = (e) => { const o = e.target.dataset.o; if (!o) return; E.asc = E.orden === o ? !E.asc : o === 'nombre'; E.orden = o; pintarTabla(); };
  $('#tabla tbody').onclick = (e) => { const id = e.target.dataset.id; if (id && id !== 'COL') { elegir(id); $('.primera').scrollIntoView(); } };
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
    lista.innerHTML = ops.map((p, i) => { const v = M.salario(p); return `<li role="option" id="op${i}" data-id="${p.id}">${esc(p.nombre)}<small>${v != null ? '× ' + veces(v) : ''}</small></li>`; }).join('') || '<li>Ningún país con ese nombre</li>';
    lista.hidden = false; inp.setAttribute('aria-expanded', 'true');
    act = b ? 0 : Math.max(0, ops.findIndex((p) => p.id === E.id)); marcar();
  };
  inp.onfocus = () => { inp.select(); abrir(''); };
  inp.onclick = () => { if (lista.hidden) abrir(''); };
  inp.oninput = () => abrir(inp.value);
  inp.onblur = cerrar;
  inp.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (lista.hidden) return abrir(''); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % (ops.length || 1); marcar(); }
    else if (e.key === 'Enter' && ops[act]) { elegir(ops[act].id); inp.blur(); }
    else if (e.key === 'Escape') inp.blur();
  };
  lista.onpointerdown = (e) => e.preventDefault();
  lista.onclick = (e) => { const id = e.target.closest('li')?.dataset.id; if (id) { elegir(id); inp.blur(); } };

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
  grupo('#estilo', (v) => { E.estilo = v; pintarViajar(); });
  for (const c of ['dias', 'personas']) $('#' + c).oninput = (e) => { E[c] = +e.target.value; $(`#${c}V`).textContent = E[c]; pintarViajar(); };
  $('#rapidos').onclick = (e) => { const n = +e.target.dataset.n; if (n) { nMin = n; ponerIngreso(Math.round(base() * n)); } };
  $('#ingreso').oninput = (e) => { nMin = 0; ponerIngreso(Math.min(1e12, +e.target.value.replace(/\D/g, '') || 0)); };
  $('#compartir').onclick = async (e) => {
    const p = porId.get(E.id), url = location.href, b = e.currentTarget;
    try {
      if (navigator.share) return await navigator.share({ title: document.title, text: `Colombia y ${p.nombre}: salario mínimo y costo de vida`, url });
      await navigator.clipboard.writeText(url); b.textContent = 'Enlace copiado';
    } catch (err) { if (err.name === 'AbortError') return; b.textContent = 'No se pudo copiar'; }
    setTimeout(() => { b.textContent = 'Compartir'; }, 1800);
  };

  function pintar() { pintarMapa(); pintarFicha(); pintarRanking(); pintarPrecios(); pintarVivir(); pintarViajar(); pintarVisa(); pintarBancos(); pintarTabla(); }
  function elegir(id) { E.id = id; inp.value = porId.get(id).nombre; history.replaceState(null, '', '#' + id); pintar(); }

  // ---------- método ----------
  const e = D.error, pc = (x) => `±${f0.format(x * 100)} %`;
  $('#metodo').innerHTML = `
    <div><h3>Salarios mínimos</h3><p>Cada cifra tiene su fuente en la ficha del país. Para Europa uso Eurostat. Para el resto, la OIT, normas nacionales y prensa de 2026. Los montos por hora, día o semana se llevan a un mes. Cuando el mínimo cambia por región o sector, tomo uno de referencia y la nota dice cuál.</p></div>
    <div><h3>Lo que rinde</h3><p>Es la paridad de poder adquisitivo. Uso los índices de precios del Programa de Comparación Internacional (Banco Mundial, 2021) y los actualizo con los factores del FMI para 2026 y la tasa de cambio de hoy: 1 dólar = ${copExacto(D.cop)}.</p></div>
    <div><h3>Precios</h3><p>Las comidas, el transporte y el alojamiento son precios publicados cuando los hay. Los que llevan ≈ son estimados a partir del nivel de precios del país. Al probar el cálculo donde sí hay precio real, el error típico fue de ${pc(e.cafe)} en café, ${pc(e.almuerzo)} en almuerzo, ${pc(e.camamid)} en hotel, ${pc(e.pasaje)} en transporte y ${pc(e.arriendo)} en arriendo. Fuera de Colombia, los servicios, el mercado y el desayuno siempre son estimados.</p></div>
    <div><h3>Arriendos</h3><p>Hay precio publicado para ${P.filter((p) => p.renta).length} ciudades: un apartamento de una habitación en el centro. Casi todos vienen de Numbeo, donde la gente reporta lo que paga, a través de Deutsche Bank y otros informes de 2026. Unos pocos usan otro método, así que compáralos con cuidado. Donde no hay precio publicado, el cálculo puede quedar por encima de lo real en los países más baratos: en Egipto e India se pasa un 50 %.</p></div>
    <div><h3>Visas</h3><p>Comparé Wikipedia y Passport Index a finales de 2026. Cuando no coinciden, la ficha lo avisa. El costo aparece solo donde lo encontré, y casi nunca incluye los servicios del centro de visas.</p></div>
    <div><h3>Tiquetes</h3><p>Hay precio publicado para ${P.filter((p) => p.vuelo?.fuente).length} países. Casi todos son el rango normal de ida y vuelta desde Bogotá que muestra Momondo, consultado a finales de diciembre de 2026. Cuba y Trinidad y Tobago salen de las tarifas más bajas de cada mes en Copa. Los demás se calculan por distancia: al probar ese cálculo donde sí hay precio, el error típico fue de ${pc(e.vuelo)}, pero en destinos con pocos vuelos puede quedar muy por debajo. Antes de decidir, mira el precio real con el botón.</p></div>
    <div><h3>Ranking de viajes</h3><p>Suma el punto medio del tiquete y lo que cuesta dormir, comer y moverse allá, por persona. Una semana son 7 días de comida y transporte y 6 noches. Solo entran países con tiquete publicado.</p></div>
    <div><h3>Bancos</h3><p>Revisé ${P.filter((p) => p.banco).length} países a finales de 2026, con normas oficiales, páginas de bancos y guías para extranjeros. Los requisitos cambian y dependen de la sucursal, así que sirven para saber por dónde empezar.</p></div>
    <details><summary>Ver todas las fuentes</summary><ul>
      <li><a href="https://www.exchangerate-api.com">Rates By Exchange Rate API</a> (tasas de cambio)</li>
      <li><a href="https://www.worldbank.org/en/programs/icp">Banco Mundial, Programa de Comparación Internacional 2021</a></li>
      <li><a href="https://www.imf.org/en/publications/weo">FMI, Perspectivas de la Economía Mundial</a></li>
      <li><a href="https://gotripzi.com/destinations/bogota-co/cost">GoTripzi, costos por ciudad</a></li>
      <li><a href="https://www.pricele.online/items/cappuccino">Pricele, precio del capuchino</a> (con datos de Numbeo)</li>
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
  E.id = deHash() || 'ESP'; inp.value = porId.get(E.id).nombre;
  tamPunto(); pintar();
})();
