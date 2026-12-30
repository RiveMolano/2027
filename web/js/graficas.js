// Gráficas pequeñas en SVG y HTML, de un solo color y con los valores también en texto.

export function anillo(hecho, total) {
  const radio = 30;
  const vuelta = 2 * Math.PI * radio;
  const parte = total ? Math.min(hecho / total, 1) : 0;
  const avance = parte
    ? `<circle class="avance" cx="36" cy="36" r="${radio}" stroke-dasharray="${(parte * vuelta).toFixed(1)} ${vuelta.toFixed(1)}" transform="rotate(-90 36 36)"/>`
    : '';
  return `<svg class="anillo" viewBox="0 0 72 72" role="img" aria-label="${hecho} de ${total} ejercicios hechos">
    <circle class="pista" cx="36" cy="36" r="${radio}"/>${avance}<text x="36" y="36">${hecho}/${total}</text></svg>`;
}

/** Columnas pulsables; la elegida se destaca y su valor se escribe fuera de la gráfica. */
export function columnas(elementos, elegida, prefijo = 'Semana del ') {
  const maximo = Math.max(...elementos.map((e) => e.valor), 0) || 1;
  return `<div class="columnas">${elementos.map((e, i) => {
    const alto = e.valor ? Math.max(4, Math.round((e.valor / maximo) * 88)) : 0;
    return `<button type="button" data-columna="${i}" aria-pressed="${i === elegida}" aria-label="${prefijo}${e.etiqueta}: ${e.texto}">
      <b><i style="height:${alto}px"></i></b><span>${e.etiqueta}</span></button>`;
  }).join('')}</div>`;
}

// Tres o cuatro marcas redondas que abarquen los datos.
function escala(minimo, maximo) {
  const mitad = (maximo - minimo || Math.abs(maximo) * 0.1 || 1) / 2;
  const base = 10 ** Math.floor(Math.log10(mitad));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p >= mitad);
  let bajo = Math.floor(minimo / paso) * paso;
  let alto = Math.ceil(maximo / paso) * paso;
  if (bajo === alto) {
    bajo -= paso;
    alto += paso;
  }
  bajo = Math.max(0, bajo);
  const marcas = [];
  for (let v = bajo; v <= alto + paso / 2; v += paso) marcas.push(Math.round(v * 100) / 100);
  return { bajo, alto: marcas.at(-1), marcas };
}

export function linea(puntos, elegido, formato, unidad = 'kg') {
  const ANCHO = 320;
  const ALTO = 136;
  const izquierda = 30;
  const arriba = 10;
  const suelo = ALTO - 20;
  const valores = puntos.map((p) => p.valor);
  const { bajo, alto, marcas } = escala(Math.min(...valores), Math.max(...valores));
  const x = (i) => izquierda + 10 + (i * (ANCHO - izquierda - 20)) / (puntos.length - 1);
  const y = (v) => arriba + (1 - (v - bajo) / (alto - bajo)) * (suelo - arriba);
  const trazo = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.valor).toFixed(1)}`).join('');
  const zona = (ANCHO - izquierda) / puntos.length;

  return `<svg class="grafica-linea" viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-label="Evolución: ${puntos.map((p) => `${p.etiqueta}, ${formato(p.valor)} ${unidad}`).join('; ')}">
    ${marcas.map((m) => `<line class="rejilla" x1="${izquierda}" x2="${ANCHO}" y1="${y(m)}" y2="${y(m)}"/><text x="${izquierda - 6}" y="${y(m)}" text-anchor="end" dominant-baseline="central">${formato(m)}</text>`).join('')}
    <path class="area" d="${trazo}L${x(puntos.length - 1)} ${suelo}L${x(0)} ${suelo}Z"/><path class="trazo" d="${trazo}"/>
    ${puntos.map((p, i) => `<circle class="punto" cx="${x(i)}" cy="${y(p.valor)}" r="${i === elegido ? 6 : 4}"/>`).join('')}
    <text x="${x(0)}" y="${ALTO - 5}">${puntos[0].etiqueta}</text>
    <text x="${x(puntos.length - 1)}" y="${ALTO - 5}" text-anchor="end">${puntos.at(-1).etiqueta}</text>
    ${puntos.map((p, i) => `<rect class="zona" data-punto="${i}" x="${izquierda + i * zona}" y="0" width="${zona}" height="${ALTO}"/>`).join('')}
  </svg>`;
}
