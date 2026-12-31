// Sueño, pasos y pulso: las gráficas de lo que Garmin apunta cada día.
import { iso, sumarDias, tramos, rotulos } from './fechas.js';
import { barras, linea, escalaBarras } from './graficas.js';
import { num1, miles, compacto, corta, conDia, duracion, media } from './formato.js';

const RANGOS = [[7, '7 días'], [30, '30 días'], [180, '6 meses']];

export const selectorRango = (rango) => `<div class="selector vistas" role="group" aria-label="Periodo">${RANGOS
  .map(([r, texto]) => `<button type="button" data-rango="${r}" aria-pressed="${r === rango}">${texto}</button>`).join('')}</div>`;

const horas = (h) => duracion(Math.round(h * 60));
const cortas = (h) => horas(h).replace(' min', '');

const SUENO = {
  id: 'sueno', titulo: 'Sueño', unidad: '', uno: 'noche', varios: 'noches', seguidos: 'seguidas', mejor: 'mejor noche',
  meta: 'objetivoSueno', rotuloMeta: 'Objetivo (horas)', maximo: 16,
  valor: (segundos) => segundos / 3600,
  texto: horas,
  corto: cortas,
  textoMeta: (h) => `${num1(h)} h`,
  escala: (max) => {
    const tope = Math.max(9, Math.ceil(max));
    return { tope, marcas: [4, 8, 12].filter((v) => v <= tope).map((v) => ({ valor: v, texto: `${v} h` })) };
  },
};

const PASOS = {
  id: 'pasos', titulo: 'Pasos', unidad: 'pasos', uno: 'día', varios: 'días', seguidos: 'seguidos', mejor: 'mejor día',
  meta: 'objetivoPasos', rotuloMeta: 'Objetivo (pasos)', maximo: 100000, entero: true,
  // El día de hoy aún no ha terminado: no cuenta para las medias.
  hoyEnCurso: true,
  valor: (p) => p,
  texto: miles,
  corto: miles,
  textoMeta: compacto,
  escala: (max) => {
    const { tope, marcas } = escalaBarras(max);
    return { tope, marcas: marcas.map((v) => ({ valor: v, texto: v >= 1000 ? `${num1(v / 1000)}k` : miles(v) })) };
  },
};

const cuantos = (n, m) => `${n} ${n === 1 ? m.uno : m.varios}`;
const nombreTramo = (t) => (t.length > 1 ? `Semana del ${corta(t[0])}` : conDia(t[0]));

// Días seguidos llegando al objetivo, contando hacia atrás. Hoy puede estar todavía a medias.
function racha(de, meta) {
  let dia = new Date();
  if (!(de(iso(dia)) >= meta)) dia = sumarDias(dia, -1);
  let n = 0;
  while (de(iso(dia)) >= meta) {
    n++;
    dia = sumarDias(dia, -1);
  }
  return n;
}

function comparacion(m, de, cerrados, rango) {
  if (rango >= 180 || cerrados.length < 3) return '';
  const antes = Array.from({ length: rango }, (_, i) => iso(sumarDias(new Date(), i - 2 * rango + 1))).map(de).filter((v) => v != null);
  if (antes.length < 3) return '';
  const diferencia = media(cerrados.map(de)) - media(antes);
  const cuanto = m.texto(Math.abs(diferencia));
  if (cuanto === m.texto(0)) return `Igual que los ${rango} días anteriores.`;
  return `De media, ${cuanto}${m.unidad ? ` ${m.unidad}` : ''} ${diferencia > 0 ? 'más' : 'menos'} que los ${rango} días anteriores.`;
}

function tarjetaBarras(m, { diario, meta, rango, elegidas }) {
  const hoy = iso(new Date());
  const lista = tramos(rango);
  const de = (f) => (diario[f]?.[m.id] > 0 ? m.valor(diario[f][m.id]) : null);
  const conDatos = lista.flat().filter((f) => de(f) != null);
  const rotulo = `<p class="etiqueta">${m.titulo}</p>`;
  if (!conDatos.length) {
    return `<div class="tarjeta" data-serie="${m.id}">${rotulo}<p class="suave pequeno">No hay datos de ${m.titulo.toLowerCase()} en este periodo.</p></div>`;
  }
  // En la media de la semana no entra hoy, que está a medias, salvo que sea el único día.
  const diasDe = (t) => {
    const con = t.filter((f) => de(f) != null);
    return m.hoyEnCurso && con.length > 1 ? con.filter((f) => f !== hoy) : con;
  };
  const porTramo = lista.map((t) => media(diasDe(t).map(de)));
  const cerrados = m.hoyEnCurso ? conDatos.filter((f) => f !== hoy) : conDatos;
  const valores = cerrados.map(de);

  const lecturas = lista.map((t, i) => {
    const v = porTramo[i];
    if (v == null) return { valor: '–', unidad: '', detalle: `${nombreTramo(t)} · sin datos` };
    const dia = diario[t[0]];
    let extra = [];
    if (t.length > 1) extra = [cuantos(diasDe(t).length, m)];
    else if (m === SUENO) extra = [dia.nota > 0 ? `puntuación ${Math.round(dia.nota)}` : '', dia.pulso > 0 ? `pulso ${dia.pulso} ppm` : ''];
    else if (t[0] === hoy) extra = ['aún en curso'];
    return {
      valor: m.texto(v),
      unidad: t.length > 1 ? `${m.unidad} de media`.trim() : m.unidad,
      detalle: [nombreTramo(t), ...extra].filter(Boolean).join(' · '),
    };
  });

  let ultima = porTramo.length - 1;
  while (ultima > 0 && porTramo[ultima] == null) ultima--;
  const elegida = Math.min(elegidas[m.id] ?? ultima, porTramo.length - 1);
  const { tope, marcas } = m.escala(Math.max(meta ?? 0, ...porTramo.map((v) => v ?? 0)));

  const cumplidos = meta ? valores.filter((v) => v >= meta).length : 0;
  let tercera = `<b>${cumplidos}<small>/${valores.length}</small></b><span>${m.varios} con objetivo</span>`;
  if (!meta && m === SUENO) tercera = `<b>${m.corto(Math.min(...valores))}</b><span>noche más corta</span>`;
  if (!meta && m === PASOS) tercera = `<b>${valores.length ? compacto(valores.reduce((t, v) => t + v, 0)) : '–'}</b><span>en total</span>`;

  const seguidos = meta ? racha((f) => de(f), meta) : 0;
  const notas = m === SUENO ? lista.flat().map((f) => diario[f]?.nota).filter((v) => v > 0) : [];
  const frases = [
    comparacion(m, de, cerrados, rango),
    seguidos > 1 ? `Racha: ${cuantos(seguidos, m)} ${m.seguidos} llegando al objetivo.` : '',
    notas.length ? `Puntuación media del sueño: ${Math.round(media(notas))} de 100.` : '',
  ].filter(Boolean);
  const filas = lista.map((t, i) => (porTramo[i] == null ? '' : `<li><span>${nombreTramo(t)}</span><b>${m.texto(porTramo[i])}</b></li>`)).reverse().join('');

  return `<div class="tarjeta" data-serie="${m.id}">${rotulo}
    ${barras({
      valores: porTramo.map((v) => v ?? 0), lecturas, elegida, tope, marcas, rotulos: rotulos(lista),
      meta: meta ? { valor: meta, texto: m.textoMeta(meta), clave: `Objetivo: ${m.texto(meta)}${m.unidad ? ` ${m.unidad}` : ''}` } : null, descripcion: `Gráfica de ${m.titulo.toLowerCase()}`,
    })}
    <div class="datos">
      <div><b>${valores.length ? m.corto(media(valores)) : '–'}</b><span>de media</span></div>
      <div><b>${valores.length ? m.corto(Math.max(...valores)) : '–'}</b><span>${m.mejor}</span></div>
      <div>${tercera}</div>
    </div>
    ${frases.map((f) => `<p class="suave pequeno nota">${f}</p>`).join('')}
    <label class="campo-meta">${m.rotuloMeta}<input data-meta="${m.meta}" data-max="${m.maximo}" ${m.entero ? 'data-entero inputmode="numeric"' : 'inputmode="decimal"'} autocomplete="off" value="${meta ? (m.entero ? miles(meta) : num1(meta)) : ''}" placeholder="Sin objetivo"></label>
    <details class="tabla" data-id="${m.id}"><summary>Ver en lista</summary><ul class="lista">${filas}</ul></details></div>`;
}

// Para lo que sube y baja poco, una línea enseña mejor los cambios que unas barras desde cero.
function tarjetaLinea({ id, titulo, unidad, diario, rango, elegidas }) {
  const puntos = tramos(rango)
    .map((t) => ({ t, v: media(t.map((f) => diario[f]?.[id]).filter((v) => v > 0)) }))
    .filter((p) => p.v != null);
  if (!puntos.length) return '';
  const i = Math.min(elegidas[id] ?? puntos.length - 1, puntos.length - 1);
  const entero = (v) => String(Math.round(v));
  const { t, v } = puntos[i];
  const todos = puntos.map((p) => p.v);
  return `<div class="tarjeta" data-serie="${id}"><p class="etiqueta">${titulo}</p>
    <p class="cifra">${entero(v)} <small>${unidad}</small></p>
    <p class="suave pequeno">${t.length > 1 ? `Media de la semana del ${corta(t[0])}` : conDia(t[0])}</p>
    ${puntos.length > 1 ? linea(puntos.map((p) => ({ valor: p.v, etiqueta: corta(p.t[0]) })), i, num1, unidad) : ''}
    <div class="datos">
      <div><b>${entero(media(todos))}</b><span>de media</span></div>
      <div><b>${entero(Math.min(...todos))}</b><span>más bajo</span></div>
      <div><b>${entero(Math.max(...todos))}</b><span>más alto</span></div>
    </div></div>`;
}

function frescura(garmin) {
  const cuando = new Date(garmin.ultimaSync);
  const dia = iso(cuando) === iso(new Date()) ? 'hoy' : `el ${corta(iso(cuando))}`;
  return `<p class="frescura suave pequeno">Garmin, actualizado ${dia} a las ${cuando.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
    <button type="button" class="enlace" data-actualizar>Actualizar</button></p>`;
}

/** La pestaña «Sueño y pasos». */
export function vistaSalud(datos, rango, elegidas) {
  const garmin = datos.garmin;
  if (!garmin?.ultimaSync) {
    return `<div class="tarjeta"><p class="etiqueta">Garmin</p><p class="suave pequeno">Conecta Garmin para ver aquí tu sueño, tus pasos y tu pulso.</p>
      <a class="boton principal" href="#ajustes">Ir a Ajustes</a></div>`;
  }
  const comun = { diario: garmin.diario ?? {}, rango, elegidas };
  const cardio = datos.cardio ?? {};
  return `${frescura(garmin)}${selectorRango(rango)}<div class="salud">
    ${tarjetaBarras(SUENO, { ...comun, meta: cardio.objetivoSueno })}
    ${tarjetaBarras(PASOS, { ...comun, meta: cardio.objetivoPasos })}
    ${tarjetaLinea({ ...comun, id: 'pulso', titulo: 'Pulso en reposo', unidad: 'ppm' })}
    ${tarjetaLinea({ ...comun, id: 'vfc', titulo: 'Variabilidad del pulso (VFC)', unidad: 'ms' })}</div>`;
}

/** Lo último de cada cosa para el resumen: hoy o, si aún no ha llegado, ayer. */
export function tarjetaHoy(datos) {
  const garmin = datos.garmin;
  if (!garmin?.ultimaSync) return '';
  const hoy = iso(new Date());
  const ayer = iso(sumarDias(new Date(), -1));
  const casilla = (campo, rotulo, texto, meta) => {
    const fecha = [hoy, ayer].find((f) => garmin.diario?.[f]?.[campo] > 0);
    const valor = fecha ? garmin.diario[fecha][campo] : null;
    return `<button type="button" data-ir="salud"><b>${fecha ? texto(valor) : '–'}</b><span>${rotulo}${fecha === ayer ? ' · ayer' : ''}</span>
      ${fecha && meta ? `<span class="avance"><i style="width:${Math.min(100, Math.round((100 * valor) / meta))}%"></i></span>` : ''}</button>`;
  };
  const cardio = datos.cardio ?? {};
  return `<div class="tarjeta c-hoy"><p class="etiqueta">Tu día</p><div class="datos">
    ${casilla('pasos', 'pasos', miles, cardio.objetivoPasos)}
    ${casilla('sueno', 'de sueño', (s) => cortas(s / 3600), cardio.objetivoSueno * 3600)}
    ${casilla('pulso', 'en reposo', (v) => `${v}<small> ppm</small>`)}</div></div>`;
}
