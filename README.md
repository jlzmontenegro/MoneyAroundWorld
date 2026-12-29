# MoneyAroundWorld

Ayuda a escoger a dónde viajar desde Colombia: ordena los destinos por costo total, visa, seguridad, idioma y clima, según lo que le importe a cada persona. También compara el salario mínimo de Colombia con el de otros 197 países y territorios: cuánto es, cuánto rinde con los precios de allá, cuánto cuesta vivir, si piden visa, qué idioma se habla, qué tan seguro es y por qué, cuándo conviene ir y cómo abrir una cuenta de ahorros. También ordena los viajes más baratos y compara dos destinos lado a lado.

**Tablero:** https://jlzmontenegro.github.io/MoneyAroundWorld/

## Qué hay aquí

- `docs/`: la página, lista para GitHub Pages. No necesita compilarse.
- `fuentes/`: los datos de entrada en CSV, con la fuente de cada salario.
- `scripts/construir-datos.mjs`: descarga tasas de cambio e índices de precios, los une con los CSV y escribe `docs/datos/datos.json`.
- `scripts/actualizar-seguridad.mjs`: baja las alertas de viaje de Estados Unidos y Canadá a `fuentes/seguridad.csv`.
- `scripts/servir.mjs`: servidor local para ver la página.

## Actualizar los datos

1. Corrige o agrega filas en `fuentes/`.
2. Ejecuta `node scripts/construir-datos.mjs` (Node 20 o superior).
3. Revisa la página con `node scripts/servir.mjs` y sube los cambios.

## Límites

- Los salarios vienen de Eurostat, la OIT, normas nacionales y prensa. La columna `confianza` marca los dudosos.
- Lo que rinde un sueldo se calcula con el Programa de Comparación Internacional 2021 del Banco Mundial, actualizado con los factores PPA del FMI.
- Los precios con ≈ son estimados. Fuera de Colombia, servicios, mercado y desayuno siempre lo son. `fuentes/arriendos.csv` tiene el arriendo publicado de 78 ciudades; los demás se estiman.
- `fuentes/vuelos.csv` tiene el tiquete publicado de 73 países (Momondo y Copa, diciembre de 2026). Los demás se estiman por distancia. `fuentes/vuelos-cali.csv` tiene 31 desde Cali; los demás se calculan a partir de Bogotá. El ranking de viajes solo usa los publicados.
- `fuentes/idiomas.csv` viene de Unicode CLDR y del índice EF 2026. `nivel`: 1 español, 2 inglés, 3 idioma local, vacío si no hay dato.
- `fuentes/seguridad-motivos.csv` resume por qué cada país está en su nivel de alerta y qué ha pasado hace poco. Está escrito a mano a partir de las alertas y de prensa de diciembre de 2026: si `seguridad.csv` cambia, hay que revisarlo.
- `fuentes/clima.csv` tiene los promedios por mes de las 68 ciudades del ranking (OMM y Wikivoyage). La mejor época se calcula en `construir-datos.mjs`. La columna `mes` de los vuelos es el mes más barato según Momondo.
- `docs/fotos/` son fotos de Wikimedia Commons, recortadas y reducidas. Autor y licencia de cada una, en `fuentes/fotos.csv`.
- `fuentes/vuelos-mes.csv` tiene el precio promedio de cada mes que publica Momondo, sin limpiar. `scripts/construir-datos.mjs` descarta los meses que se disparan o se hunden solos.
- En `fuentes/atractivos.csv`, `aqui` y `resto` dicen qué tipo de viaje hay en la ciudad de llegada y en el resto del país: p playa, c ciudad, n naturaleza, h historia.
- `fuentes/traslados.csv` tiene el precio de ida y vuelta para llegar a otros sitios de cada país, por persona. `tipos` usa las mismas letras, y la primera fila que sirva es la que se suma al escoger un tipo de viaje. La entrada vacía quiere decir que no está incluida.
- `paseoeco` y `paseomid`, en `fuentes/presupuesto.csv`, son los dólares por día en entradas y tours (GoTripzi). Lo que falta se estima. El seguro es una tarifa única y está en `scripts/construir-datos.mjs`.
- El puntaje de viaje se calcula en `docs/app.js` (función `puntaje`). Las escalas de cada criterio son una decisión propia y están explicadas en la página.
- `fuentes/atractivos.csv` dice qué hay de interesante en los países del ranking, revisado contra Wikivoyage.
- En `fuentes/visas.csv`, `monto` y `moneda` son lo que se suma al viaje.
- `fuentes/bancos.csv` cubre 159 países. Los requisitos bancarios cambian: confirma siempre con el banco.
- `fuentes/visas.csv` viene de Wikipedia y Passport Index. La columna `confirma` marca dónde no coinciden.
- La tasa oficial engaña en países con mercado paralelo, como Cuba, Irán o Myanmar.
