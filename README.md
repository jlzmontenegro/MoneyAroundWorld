# MoneyAroundWorld

Compara el salario mínimo de Colombia con el de otros 197 países y territorios: cuánto es, cuánto rinde con los precios de allá, cuánto cuesta vivir o viajar, si piden visa, qué idioma se habla, qué tan seguro es y cómo abrir una cuenta de ahorros.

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
- `fuentes/atractivos.csv` dice qué hay de interesante en los países del ranking, revisado contra Wikivoyage.
- En `fuentes/visas.csv`, `monto` y `moneda` son lo que se suma al viaje.
- `fuentes/bancos.csv` cubre 159 países. Los requisitos bancarios cambian: confirma siempre con el banco.
- `fuentes/visas.csv` viene de Wikipedia y Passport Index. La columna `confirma` marca dónde no coinciden.
- La tasa oficial engaña en países con mercado paralelo, como Cuba, Irán o Myanmar.
