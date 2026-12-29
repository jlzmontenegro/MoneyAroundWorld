# MoneyAroundWorld

Compara el salario mínimo de Colombia con el de otros 197 países y territorios: cuánto es, cuánto rinde con los precios de allá y cuánto cuesta vivir o viajar.

**Tablero:** https://jlzmontenegro.github.io/MoneyAroundWorld/

## Qué hay aquí

- `docs/`: la página, lista para GitHub Pages. No necesita compilarse.
- `fuentes/`: los datos de entrada en CSV, con la fuente de cada salario.
- `scripts/construir-datos.mjs`: descarga tasas de cambio e índices de precios, los une con los CSV y escribe `docs/datos/datos.json`.
- `scripts/servir.mjs`: servidor local para ver la página.

## Actualizar los datos

1. Corrige o agrega filas en `fuentes/`.
2. Ejecuta `node scripts/construir-datos.mjs` (Node 20 o superior).
3. Revisa la página con `node scripts/servir.mjs` y sube los cambios.

## Límites

- Los salarios vienen de Eurostat, la OIT, normas nacionales y prensa. La columna `confianza` marca los dudosos.
- Lo que rinde un sueldo se calcula con el Programa de Comparación Internacional 2021 del Banco Mundial, actualizado con los factores PPA del FMI.
- Los precios con ≈ son estimados. Fuera de Colombia, arriendo, servicios, mercado y desayuno siempre lo son.
- Solo once rutas de tiquetes tienen rango publicado. Las demás se estiman por distancia.
- `fuentes/bancos.csv` cubre 54 países. Los requisitos bancarios cambian: confirma siempre con el banco.
- La tasa oficial engaña en países con mercado paralelo, como Cuba, Irán o Myanmar.
