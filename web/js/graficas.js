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
  const arriba = 10;
  const suelo = ALTO - 20;
  const valores = puntos.map((p) => p.valor);
  const { bajo, alto, marcas } = escala(Math.min(...valores), Math.max(...valores));
  // Sitio a la izquierda según lo largo que sea el rótulo («52,5» o «12:30»).
  const izquierda = Math.max(30, 8 + 6 * Math.max(...marcas.map((m) => String(formato(m)).length)));
  const x = (i) => izquierda + 10 + (i * (ANCHO - izquierda - 20)) / (puntos.length - 1);
  const y = (v) => arriba + (1 - (v - bajo) / (alto - bajo)) * (suelo - arriba);
  const trazo = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.valor).toFixed(1)}`).join('');
  const zona = (ANCHO - izquierda) / puntos.length;

  return `<svg class="grafica-linea" viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-label="Evolución: ${puntos.map((p) => `${p.etiqueta}, ${formato(p.valor)} ${unidad}`).join('; ')}">
    ${marcas.map((m) => `<line class="rejilla" x1="${izquierda}" x2="${ANCHO}" y1="${y(m)}" y2="${y(m)}"/><text x="${izquierda - 6}" y="${y(m)}" text-anchor="end" dominant-baseline="central">${formato(m)}</text>`).join('')}
    <path class="area" d="${trazo}L${x(puntos.length - 1)} ${suelo}L${x(0)} ${suelo}Z"/><path class="trazo" d="${trazo}"/>
    ${puntos.map((p, i) => `<circle class="punto" cx="${x(i)}" cy="${y(p.valor)}" r="${i === elegido ? 6 : puntos.length > 14 ? 0 : 4}"/>`).join('')}
    <text x="${x(0)}" y="${ALTO - 5}">${puntos[0].etiqueta}</text>
    <text x="${x(puntos.length - 1)}" y="${ALTO - 5}" text-anchor="end">${puntos.at(-1).etiqueta}</text>
    ${puntos.map((p, i) => `<rect class="zona" data-punto="${i}" x="${izquierda + i * zona}" y="0" width="${zona}" height="${ALTO}"/>`).join('')}
  </svg>`;
}

/** Líneas de referencia redondas para unas barras que parten de cero. */
export function escalaBarras(maximo) {
  const tercio = (maximo || 1) / 3;
  const base = 10 ** Math.floor(Math.log10(tercio));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * base).find((v) => v >= tercio);
  const tope = Math.ceil((maximo || 1) / paso) * paso;
  return { tope, marcas: Array.from({ length: Math.round(tope / paso) }, (_, i) => Math.round((i + 1) * paso * 100) / 100) };
}

/**
 * Barras desde cero con su línea de objetivo. La elegida se destaca y su dato se escribe encima;
 * se recorren tocando, arrastrando el dedo, con el ratón o con las flechas (ver conectarBarras).
 */
export function barras({ valores, lecturas, elegida, tope, marcas, meta, rotulos, descripcion }) {
  const alto = (v) => Math.min(100, (100 * v) / tope).toFixed(2);
  const actual = lecturas[elegida];
  // La referencia que cae junto al objetivo se quita para que no se pisen los textos.
  // El rótulo del objetivo va bajo su línea, así que necesita más hueco por debajo que por encima.
  const referencias = marcas.filter((m) => !meta || m.valor - meta.valor > tope * 0.06 || meta.valor - m.valor > tope * 0.22);
  return `<div class="lectura" aria-live="polite"><p class="cifra"><span>${actual.valor}</span> <small>${actual.unidad}</small></p>
      <p class="suave pequeno">${actual.detalle}</p></div>
    <div class="barras" tabindex="0" role="group" aria-label="${descripcion}. Se recorre con las flechas.">
      ${referencias.map((m) => `<span class="linea-y" style="bottom:${alto(m.valor)}%"><i>${m.texto}</i></span>`).join('')}
      <div class="columnitas">${valores.map((v, i) => `<b class="${i === elegida ? 'elegida' : ''}" data-valor="${lecturas[i].valor}" data-unidad="${lecturas[i].unidad}" data-detalle="${lecturas[i].detalle}">${v > 0 ? `<i style="height:${alto(v)}%"></i>` : ''}</b>`).join('')}</div>
      ${meta ? `<span class="linea-objetivo" style="bottom:${alto(meta.valor)}%"><i>${meta.texto}</i></span>` : ''}
    </div>
    <div class="eje-x">${rotulos.map(({ i, texto }) => `<span style="left:${(((i + 0.5) / valores.length) * 100).toFixed(2)}%">${texto}</span>`).join('')}</div>
    ${meta ? `<p class="clave suave"><i aria-hidden="true"></i>${meta.clave}</p>` : ''}`;
}

/** Hace recorribles todas las barras que haya dentro de `contenedor`, también las que se pinten después. */
export function conectarBarras(contenedor, alElegir) {
  const columnasDe = (caja) => [...caja.querySelectorAll('.columnitas > b')];
  const elegir = (caja, indice) => {
    const columnas = columnasDe(caja);
    const n = Math.min(columnas.length - 1, Math.max(0, indice));
    columnas.forEach((c, i) => c.classList.toggle('elegida', i === n));
    const lectura = caja.previousElementSibling;
    const { valor, unidad, detalle } = columnas[n].dataset;
    lectura.querySelector('.cifra span').textContent = valor;
    lectura.querySelector('.cifra small').textContent = unidad;
    lectura.querySelector('p:last-child').textContent = detalle;
    alElegir(caja, n);
  };
  const alPuntero = (evento) => {
    const caja = evento.target.closest('.barras');
    // Con el dedo solo cuenta mientras toca; con el ratón basta con pasar por encima.
    if (!caja || (evento.type === 'pointermove' && evento.pointerType !== 'mouse' && !evento.buttons)) return;
    const { left, width } = caja.getBoundingClientRect();
    elegir(caja, Math.floor(((evento.clientX - left) / width) * columnasDe(caja).length));
  };
  contenedor.addEventListener('pointerdown', alPuntero);
  contenedor.addEventListener('pointermove', alPuntero);
  contenedor.addEventListener('keydown', (evento) => {
    const caja = evento.target.closest('.barras');
    const paso = { ArrowLeft: -1, ArrowRight: 1 }[evento.key];
    if (!caja || !paso) return;
    evento.preventDefault();
    elegir(caja, columnasDe(caja).findIndex((c) => c.classList.contains('elegida')) + paso);
  });
}
