// Hábitos y crecimiento: el cuaderno de cruces, el diario, los objetivos del mes y el año.
import { iso, desdeIso } from './fechas.js';
import { icono } from './iconos.js';
import { columnas } from './graficas.js';
import {
  TODOS_LOS_DIAS, diasQueToca, toca, diasDelMes, moverMes, racha, cumplimiento, puntosDia, resumenMes, avanceMeta, avanceMetas,
} from './calculos.js';

const ANIO = 2027;
const VISTAS = { mes: 'Mes', diario: 'Diario', objetivos: 'Objetivos', anio: 'Año' };
const LETRAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S']; // por número de día, como en getDay()
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const SEMANA = [1, 2, 3, 4, 5, 6, 0];
const MESES = Array.from({ length: 12 }, (_, i) => `${ANIO}-${String(i + 1).padStart(2, '0')}`);
const NOMBRE = 96; // ancho de la columna de nombres y de cada día en el cuadro
const COLUMNA = 34;

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
const numPeso = (n) => (n == null ? '' : n.toLocaleString('es-ES', { maximumFractionDigits: 2 }));
const pct = (parte) => (parte == null ? '–' : `${Math.round(parte * 100)} %`);
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const nombreMes = (mes, opciones = { month: 'long' }) => desdeIso(`${mes}-01`).toLocaleDateString('es-ES', opciones);
const mesCorto = (mes) => mayuscula(nombreMes(mes, { month: 'short' }).slice(0, 3));
const fechaLarga = (f) => mayuscula(desdeIso(f).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
const nuevoId = (letra) => `${letra}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

let app;
let porDefecto = [];
let listo = false;
let vista = 'mes';
let hoy = iso(new Date());
let mes = hoy.slice(0, 7);
let mesMetas = MESES.includes(mes) ? mes : MESES[0];
let mesAnual = Math.max(0, MESES.indexOf(mes));
let abierta = null; // lo que enseña la hoja: { tipo: 'dia' | 'habito' | 'meta', id }

const zona = () => document.querySelector('#zona-habitos');
const tarjeta = () => document.querySelector('#hoy-habitos');
const dialogo = () => document.querySelector('#editor');

function datos() {
  const h = (app.datos().habitos ??= {});
  for (const clave of ['marcas', 'peso', 'momentos', 'mantras', 'metas']) h[clave] ??= {};
  if (!Array.isArray(h.lista)) {
    h.lista = porDefecto.map((x) => ({ ...x, dias: x.dias ?? [...TODOS_LOS_DIAS], desde: iso(new Date()) }));
    app.guardar();
  }
  return h;
}

function marcar(fecha, id) {
  const { marcas } = datos();
  const dia = (marcas[fecha] ??= {});
  if (dia[id]) delete dia[id];
  else dia[id] = true;
  if (!Object.keys(dia).length) delete marcas[fecha];
  app.guardar();
}

function apuntar(mapa, clave, valor) {
  if (valor == null || String(valor).trim() === '') delete mapa[clave];
  else mapa[clave] = valor;
  app.guardar();
}

function leerPeso(texto) {
  const n = Number(texto.trim().replace(',', '.'));
  return n > 0 && n < 500 ? Math.round(n * 100) / 100 : null;
}

/* ---- Apuntes de un día: en Hoy y al tocar un día del cuadro ---- */
function apuntesDelDia(h, fecha) {
  const botones = h.lista.map((x) => {
    const hecha = Boolean(h.marcas[fecha]?.[x.id]);
    return `<button type="button" class="marca${toca(x, fecha) ? '' : ' libre'}" data-marcar="${esc(x.id)}" data-fecha="${fecha}" aria-pressed="${hecha}">
      <i>${hecha ? icono('check') : ''}</i><span>${esc(x.nombre)}</span></button>`;
  }).join('');
  return `<div class="marcas">${botones}</div>
    <div class="apuntes">
      <label>Peso (kg)<input data-peso="${fecha}" inputmode="decimal" autocomplete="off" value="${numPeso(h.peso[fecha])}"></label>
      <label>Momento del día<input data-momento="${fecha}" maxlength="140" autocomplete="off" value="${esc(h.momentos[fecha])}"></label>
    </div>`;
}

function pintarTarjeta() {
  const h = datos();
  const previstos = h.lista.filter((x) => toca(x, hoy));
  const hechos = previstos.filter((x) => h.marcas[hoy]?.[x.id]).length;
  tarjeta().innerHTML = `<div class="cabecera centrada"><p class="etiqueta">Hábitos de hoy</p><a class="enlace" href="#habitos" data-ver-mes>Ver mes</a></div>
    <h2>${h.lista.length ? `${hechos} de ${previstos.length} hechos` : 'Todavía no tienes hábitos'}</h2>
    ${apuntesDelDia(h, hoy)}`;
}

/* ---- Mes: mantra, cuadro de cruces y rachas ---- */
function cabeceraMes(h) {
  return `<div class="semana-nav">
      <button type="button" class="redondo" data-mover="-1" aria-label="Mes anterior">${icono('izquierda')}</button>
      <p>${mayuscula(nombreMes(mes, { month: 'long', year: 'numeric' }))}</p>
      <button type="button" class="redondo" data-mover="1" aria-label="Mes siguiente">${icono('derecha')}</button></div>
    <div class="tarjeta destacada mantra"><p class="etiqueta">Mantra de ${nombreMes(mes)}</p>
      <input data-mantra="${mes}" maxlength="120" autocomplete="off" aria-label="Mantra de ${nombreMes(mes)}" placeholder="Escribe la frase del mes" value="${esc(h.mantras[mes])}"></div>`;
}

// La línea de la derecha del cuaderno, aquí debajo y alineada con cada día.
function curva(puntos, maximo) {
  const ancho = puntos.length * COLUMNA;
  const y = (v) => (66 - (v / maximo) * 60).toFixed(1);
  const vistos = puntos.map((v, i) => [i * COLUMNA + COLUMNA / 2, v]).filter(([, v]) => v != null);
  return `<svg class="curva" width="${ancho}" height="72" viewBox="0 0 ${ancho} 72" preserveAspectRatio="none" role="img" aria-label="Gráfica de los puntos de cada día; los números están en la fila Puntos">
    <line x1="0" x2="${ancho}" y1="${y(0)}" y2="${y(0)}"/><line x1="0" x2="${ancho}" y1="${y(maximo)}" y2="${y(maximo)}"/>
    <path d="${vistos.map(([x, v], i) => `${i ? 'L' : 'M'}${x} ${y(v)}`).join('')}"/>
    ${vistos.map(([x, v]) => `<circle cx="${x}" cy="${y(v)}" r="3"/>`).join('')}</svg>`;
}

function cuadro(h) {
  const dias = diasDelMes(mes);
  const puntos = dias.map((f) => (f > hoy ? null : puntosDia(f, h)));
  const maximo = h.lista.length + 1;
  const botonDia = (f, dentro, etiqueta, extra = '') => `<button type="button" ${extra} data-dia="${f}" aria-label="${etiqueta}" ${f > hoy ? 'disabled' : ''}>${dentro}</button>`;
  const cruz = (x, f) => {
    const hecha = Boolean(h.marcas[f]?.[x.id]);
    return `<td><button type="button" class="cruz${hecha ? ' hecha' : toca(x, f) ? '' : ' libre'}" data-marcar="${esc(x.id)}" data-fecha="${f}" aria-pressed="${hecha}"
      aria-label="${esc(x.nombre)}, día ${Number(f.slice(8))}" ${f > hoy ? 'disabled' : ''}>${hecha ? icono('cerrar') : ''}</button></td>`;
  };
  return `<div class="tarjeta con-cuadro"><div class="cuadro"><table class="tabla-habitos" style="width:${NOMBRE + dias.length * COLUMNA}px">
      <colgroup><col style="width:${NOMBRE}px">${`<col style="width:${COLUMNA}px">`.repeat(dias.length)}</colgroup>
      <thead><tr><td></td>${dias.map((f) => `<th scope="col" class="${f === hoy ? 'es-hoy' : ''}">${botonDia(f, `<span>${LETRAS[desdeIso(f).getDay()]}</span><b>${Number(f.slice(8))}</b>`, fechaLarga(f))}</th>`).join('')}</tr></thead>
      <tbody>
        <tr><th scope="row">Peso</th>${dias.map((f) => `<td>${botonDia(f, numPeso(h.peso[f]) || '·', `Peso, ${fechaLarga(f)}: ${numPeso(h.peso[f]) || 'sin apuntar'}`, 'class="peso" data-foco="[data-peso]"')}</td>`).join('')}</tr>
        ${h.lista.map((x) => `<tr><th scope="row"><button type="button" data-editar="${esc(x.id)}">${esc(x.nombre)}</button></th>${dias.map((f) => cruz(x, f)).join('')}</tr>`).join('')}
        <tr class="total"><th scope="row">Puntos</th>${puntos.map((v) => `<td>${v ?? ''}</td>`).join('')}</tr>
        <tr class="fila-curva"><th scope="row"><span><small>${maximo}</small><small>0</small></span></th><td colspan="${dias.length}">${curva(puntos, maximo)}</td></tr>
      </tbody></table></div>
    <p class="suave pequeno nota">Puntos: las cruces del día, más 1 si apuntas el peso.</p></div>`;
}

function marcador(h) {
  const filas = h.lista.map((x) => ({ x, ...cumplimiento(x, h.marcas, mes, hoy), seguidos: racha(x, h.marcas, hoy) }));
  const hechas = filas.reduce((s, f) => s + f.hechas, 0);
  const tocaban = filas.reduce((s, f) => s + f.tocaban, 0);
  const fila = ({ x, hechas: v, tocaban: t, seguidos }) => `<button type="button" class="racha" data-editar="${esc(x.id)}">
    <span><b>${esc(x.nombre)}</b><small>Racha: ${seguidos.actual} ${seguidos.actual === 1 ? 'día' : 'días'} · récord: ${seguidos.mejor}</small></span>
    <em>${pct(t ? v / t : null)}<small>${v} de ${t}</small></em>
    <span class="pista"><i style="width:${t ? Math.round((100 * v) / t) : 0}%"></i></span></button>`;
  return `<div class="tarjeta marcador"><p class="etiqueta">Cumplimiento de ${nombreMes(mes)}</p>
      <p class="cifra">${tocaban ? Math.round((100 * hechas) / tocaban) : '–'} <small>%</small></p>
      ${filas.map(fila).join('')}</div>
    <button type="button" class="boton principal" data-nuevo>Nuevo hábito</button>`;
}

/* ---- Diario: los momentos del día ---- */
function vistaDiario(h) {
  const dias = diasDelMes(mes).filter((f) => f <= hoy);
  return `${cabeceraMes(h)}<div class="tarjeta"><p class="etiqueta">Momentos del día</p>
    ${dias.length ? `<ol class="diario">${dias.map((f) => `<li class="${f === hoy ? 'es-hoy' : ''}"><b>${Number(f.slice(8))}</b>
      <input data-momento="${f}" maxlength="140" autocomplete="off" aria-label="${fechaLarga(f)}" value="${esc(h.momentos[f])}"></li>`).join('')}</ol>`
    : '<p class="suave">Este mes todavía no ha empezado.</p>'}</div>`;
}

/* ---- Objetivos mes a mes ---- */
function filaMeta(m) {
  const total = Math.max(1, m.total || 1);
  const hecho = Math.min(total, m.hecho || 0);
  const id = esc(m.id);
  return `<div class="objetivo${hecho >= total ? ' hecho' : ''}">
    ${total === 1 ? `<input type="checkbox" data-meta="${id}" ${hecho ? 'checked' : ''} aria-label="Cumplido: ${esc(m.texto)}">` : ''}
    <button type="button" class="texto" data-editar-meta="${id}">${esc(m.texto)}</button>
    ${total > 1 ? `<span class="contador">
        <button type="button" data-sumar="${id}" data-paso="-1" aria-label="Quitar una" ${hecho ? '' : 'disabled'}>−</button><b>${hecho}/${total}</b>
        <button type="button" data-sumar="${id}" data-paso="1" aria-label="Sumar una" ${hecho < total ? '' : 'disabled'}>+</button></span>
      <span class="pista"><i style="width:${Math.round((100 * hecho) / total)}%"></i></span>` : ''}</div>`;
}

function vistaObjetivos(h) {
  const lista = h.metas[mesMetas] ?? [];
  const cumplidas = lista.filter((m) => avanceMeta(m) === 1).length;
  const avance = avanceMetas(lista);
  return `<div class="meses">${MESES.map((m) => `<button type="button" data-mes-meta="${m}" aria-pressed="${m === mesMetas}">
      <span>${mesCorto(m)}</span><small>${pct(avanceMetas(h.metas[m]))}</small></button>`).join('')}</div>
    <div class="tarjeta destacada"><p class="etiqueta">Objetivos de ${nombreMes(mesMetas)} ${ANIO}</p>
      <h2>${lista.length ? `${cumplidas} de ${lista.length} cumplidos · ${pct(avance)}` : 'Sin objetivos todavía'}</h2>
      ${lista.length ? `<span class="avance"><i style="width:${Math.round(avance * 100)}%"></i></span>` : ''}
      ${lista.map(filaMeta).join('')}</div>
    <form class="tarjeta" data-nueva-meta>
      <label>Nuevo objetivo<input name="texto" required maxlength="120" autocomplete="off"></label>
      <label>¿Cuántas veces? (opcional)<input name="total" type="number" inputmode="numeric" min="1" max="999" placeholder="1"></label>
      <button type="submit" class="boton principal">Añadir objetivo</button></form>`;
}

/* ---- El año ---- */
function vistaAnio(h) {
  const resumenes = MESES.map((m) => ({ m, ...resumenMes(h, m, hoy), metas: avanceMetas(h.metas[m]) }));
  const elegido = resumenes[mesAnual];
  const barras = resumenes.map((r) => ({ valor: r.puntos ?? 0, etiqueta: mesCorto(r.m), texto: r.puntos == null ? 'sin datos' : `${num(r.puntos)} puntos al día` }));
  const celda = (v, escribir) => `<td>${v == null ? '–' : escribir(v)}</td>`;
  return `<div class="tarjeta destacada"><p class="etiqueta">${ANIO} · puntos al día, de media</p>
      <p class="cifra">${elegido.puntos == null ? '–' : num(elegido.puntos)} <small>en ${nombreMes(elegido.m)}</small></p>
      ${columnas(barras, mesAnual, '')}</div>
    <div class="tarjeta"><table class="anual">
      <thead><tr><th scope="col">Mes</th><th scope="col">Puntos</th><th scope="col">Hábitos</th><th scope="col">Objetivos</th><th scope="col">Peso</th></tr></thead>
      <tbody>${resumenes.map((r, i) => `<tr class="${i === mesAnual ? 'elegido' : ''}"><th scope="row">${mesCorto(r.m)}</th>
        ${celda(r.puntos, num)}<td>${pct(r.habitos)}</td><td>${pct(r.metas)}</td>${celda(r.peso, num)}</tr>`).join('')}</tbody></table></div>`;
}

function pintarZona() {
  const desplazado = zona().querySelector('.cuadro')?.scrollLeft;
  const h = datos();
  const selector = `<div class="selector vistas" role="group" aria-label="Vista">${Object.entries(VISTAS)
    .map(([valor, texto]) => `<button type="button" data-vista="${valor}" aria-pressed="${vista === valor}">${texto}</button>`).join('')}</div>`;
  const vistas = {
    mes: () => cabeceraMes(h) + cuadro(h) + marcador(h),
    diario: () => vistaDiario(h),
    objetivos: () => vistaObjetivos(h),
    anio: () => vistaAnio(h),
  };
  zona().dataset.modo = vista;
  zona().innerHTML = selector + vistas[vista]();
  const caja = zona().querySelector('.cuadro');
  if (caja && desplazado != null) caja.scrollLeft = desplazado;
}

// Deja hoy a la derecha del cuadro, con los días anteriores a la vista.
function irAHoy() {
  const caja = zona().querySelector('.cuadro');
  if (!caja) return;
  const columna = caja.querySelector('thead .es-hoy');
  if (!columna) {
    caja.scrollLeft = 0;
    return;
  }
  // Se miden las columnas porque en el ordenador son de otro ancho.
  const nombre = caja.querySelector('tbody th').offsetWidth;
  const visibles = Math.floor((caja.clientWidth - nombre) / columna.offsetWidth);
  // Se desplaza por columnas enteras para que no quede un día cortado junto a los nombres.
  caja.scrollLeft = columna.offsetLeft - nombre - (visibles - 1) * columna.offsetWidth;
}

/* ---- Hoja: apuntes de un día, hábito u objetivo ---- */
function contenidoHoja() {
  const h = datos();
  const cabecera = (rotulo, titulo) => `<div class="cabecera centrada hoja-cab"><p class="etiqueta">${rotulo}</p>
    <button type="button" class="redondo" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button></div>
    <h2 class="grande" id="editor-titulo">${titulo}</h2>`;

  if (abierta.tipo === 'dia') return cabecera('Apuntes del día', fechaLarga(abierta.id)) + apuntesDelDia(h, abierta.id);

  if (abierta.tipo === 'habito') {
    const x = h.lista.find((y) => y.id === abierta.id);
    const dias = x ? diasQueToca(x) : TODOS_LOS_DIAS;
    return `${cabecera(x ? 'Editar hábito' : 'Hábito', x ? esc(x.nombre) : 'Nuevo hábito')}
      <form data-guardar-habito>
        <label>Nombre<input name="nombre" required maxlength="60" autocomplete="off" value="${esc(x?.nombre)}"></label>
        <p class="etiqueta">Días que toca</p>
        <div class="dias">${SEMANA.map((d) => `<button type="button" data-toca="${d}" aria-pressed="${dias.includes(d)}" aria-label="${DIAS[d]}">${LETRAS[d]}</button>`).join('')}</div>
        <button type="submit" class="boton principal">${x ? 'Guardar' : 'Crear hábito'}</button>
        ${x ? '<button type="button" class="boton peligro" data-borrar-habito>Borrar hábito</button>' : ''}
      </form>`;
  }

  const meta = h.metas[mesMetas]?.find((m) => m.id === abierta.id);
  return `${cabecera(`Objetivo de ${nombreMes(mesMetas)}`, 'Editar objetivo')}
    <form data-guardar-meta>
      <label>Objetivo<input name="texto" required maxlength="120" autocomplete="off" value="${esc(meta?.texto)}"></label>
      <label>¿Cuántas veces?<input name="total" type="number" inputmode="numeric" min="1" max="999" value="${Number(meta?.total) || 1}"></label>
      <button type="submit" class="boton principal">Guardar</button>
      <button type="button" class="boton peligro" data-borrar-meta>Borrar objetivo</button>
    </form>`;
}

function pintarHoja() {
  dialogo().innerHTML = `<div class="hoja-dentro">${contenidoHoja()}</div>`;
}

function abrir(tipo, id, foco) {
  abierta = { tipo, id };
  pintarHoja();
  dialogo().showModal();
  dialogo().scrollTop = 0;
  if (foco) dialogo().querySelector(foco)?.focus();
}

function refrescar() {
  pintarTarjeta();
  pintarZona();
  if (dialogo().open && abierta?.tipo === 'dia') {
    const posicion = dialogo().scrollTop;
    pintarHoja();
    dialogo().scrollTop = posicion;
  }
}

/* ---- Toques y escritura ---- */
function borrarHabito() {
  const h = datos();
  const habito = h.lista.find((x) => x.id === abierta.id);
  if (!habito || !confirm(`¿Borrar «${habito.nombre}»? Se borrarán también todas sus cruces.`)) return;
  h.lista = h.lista.filter((x) => x !== habito);
  for (const [fecha, dia] of Object.entries(h.marcas)) {
    delete dia[habito.id];
    if (!Object.keys(dia).length) delete h.marcas[fecha];
  }
  app.guardar();
  dialogo().close();
  refrescar();
}

function borrarMeta() {
  const h = datos();
  if (!confirm('¿Borrar este objetivo?')) return;
  h.metas[mesMetas] = (h.metas[mesMetas] ?? []).filter((m) => m.id !== abierta.id);
  if (!h.metas[mesMetas].length) delete h.metas[mesMetas];
  app.guardar();
  dialogo().close();
  refrescar();
}

function alPulsar(evento) {
  // Un toque fuera del contenido cae sobre el propio diálogo (el fondo oscuro).
  if (evento.target === dialogo()) return dialogo().close();
  if (evento.target.closest('[data-ver-mes]')) {
    vista = 'mes';
    mes = hoy.slice(0, 7);
    return pintarZona();
  }
  const boton = evento.target.closest('button');
  if (!boton) return;
  const d = boton.dataset;
  if (boton.hasAttribute('data-cerrar')) return dialogo().close();
  if (d.marcar) {
    marcar(d.fecha, d.marcar);
    return refrescar();
  }
  if (d.vista) {
    vista = d.vista;
    pintarZona();
    return irAHoy();
  }
  if (d.mover) {
    mes = moverMes(mes, Number(d.mover));
    pintarZona();
    return irAHoy();
  }
  if (d.dia) return abrir('dia', d.dia, d.foco);
  if (d.editar) return abrir('habito', d.editar);
  if (boton.hasAttribute('data-nuevo')) return abrir('habito', null, '[name="nombre"]');
  if (d.editarMeta) return abrir('meta', d.editarMeta);
  if (boton.hasAttribute('data-borrar-habito')) return borrarHabito();
  if (boton.hasAttribute('data-borrar-meta')) return borrarMeta();
  if (d.toca) {
    const activo = boton.getAttribute('aria-pressed') === 'true';
    // Al menos un día tiene que quedar marcado.
    if (!activo || boton.parentElement.querySelectorAll('[aria-pressed="true"]').length > 1) boton.setAttribute('aria-pressed', !activo);
    return;
  }
  if (d.mesMeta) mesMetas = d.mesMeta;
  else if (d.columna) mesAnual = Number(d.columna);
  else if (d.sumar) {
    const meta = datos().metas[mesMetas]?.find((m) => m.id === d.sumar);
    if (!meta) return;
    meta.hecho = Math.max(0, Math.min(meta.total, (meta.hecho || 0) + Number(d.paso)));
    app.guardar();
  } else return;
  pintarZona();
}

// Se guarda con cada letra y sin repintar lo que se está escribiendo, para no cerrar el teclado.
function alEscribir(evento) {
  const campo = evento.target;
  const h = datos();
  const d = campo.dataset;
  if (d.peso) apuntar(h.peso, d.peso, leerPeso(campo.value));
  else if (d.momento) apuntar(h.momentos, d.momento, campo.value);
  else if (d.mantra) apuntar(h.mantras, d.mantra, campo.value);
  else return;
  if (!zona().contains(campo)) pintarZona();
  if (!tarjeta().contains(campo)) pintarTarjeta();
}

function alMarcarMeta(evento) {
  const casilla = evento.target;
  if (!casilla.dataset.meta) return;
  const meta = datos().metas[mesMetas]?.find((m) => m.id === casilla.dataset.meta);
  if (!meta) return;
  meta.hecho = casilla.checked ? 1 : 0;
  app.guardar();
  pintarZona();
}

function alEnviar(evento) {
  evento.preventDefault();
  const formulario = evento.target;
  const campo = formulario.elements.nombre ?? formulario.elements.texto;
  const texto = campo.value.trim();
  if (!texto) {
    campo.value = '';
    formulario.reportValidity();
    return;
  }
  const total = Math.min(999, Math.max(1, Math.round(Number(formulario.elements.total?.value) || 1)));
  const h = datos();
  if (formulario.matches('[data-nueva-meta]')) {
    (h.metas[mesMetas] ??= []).push({ id: nuevoId('m'), texto, total, hecho: 0 });
  } else if (formulario.matches('[data-guardar-meta]')) {
    const meta = h.metas[mesMetas]?.find((m) => m.id === abierta.id);
    if (meta) Object.assign(meta, { texto, total, hecho: Math.min(meta.hecho || 0, total) });
  } else {
    const dias = [...formulario.querySelectorAll('[data-toca][aria-pressed="true"]')].map((b) => Number(b.dataset.toca));
    const habito = h.lista.find((x) => x.id === abierta.id);
    if (habito) Object.assign(habito, { nombre: texto, dias });
    else h.lista.push({ id: nuevoId('h'), nombre: texto, dias, desde: hoy });
  }
  app.guardar();
  if (dialogo().open) dialogo().close();
  refrescar();
}

/* ---- Pantalla ---- */
export function pintarHabitos({ deFondo = false } = {}) {
  if (!listo) return;
  const ahora = iso(new Date());
  if (ahora !== hoy) {
    if (mes === hoy.slice(0, 7)) mes = ahora.slice(0, 7);
    hoy = ahora;
  }
  // Un repintado no pedido cerraría el teclado mientras se escribe.
  const escribiendo = (caja) => deFondo && caja.contains(document.activeElement) && document.activeElement.matches('input:not([type="checkbox"])');
  if (!escribiendo(tarjeta())) pintarTarjeta();
  if (!escribiendo(zona())) pintarZona();
}

export async function iniciarHabitos(dependencias) {
  app = dependencias;
  try {
    const respuesta = await fetch('data/habitos.json');
    if (!respuesta.ok) throw new Error();
    porDefecto = (await respuesta.json()).habitos;
  } catch {
    // Ese archivo solo hace falta la primera vez, para crear los hábitos de serie.
    if (!Array.isArray(app.datos().habitos?.lista)) {
      const aviso = '<p>No se pudieron cargar los hábitos. Revisa la conexión y vuelve a abrir la app.</p>';
      zona().innerHTML = `<div class="tarjeta">${aviso}</div>`;
      tarjeta().innerHTML = `<p class="etiqueta">Hábitos de hoy</p>${aviso}`;
      return;
    }
  }
  listo = true;
  for (const caja of [zona(), tarjeta(), dialogo()]) {
    caja.addEventListener('click', alPulsar);
    caja.addEventListener('input', alEscribir);
    caja.addEventListener('change', alMarcarMeta);
    caja.addEventListener('submit', alEnviar);
  }
  dialogo().addEventListener('close', () => { abierta = null; });
  addEventListener('hashchange', () => { if (location.hash === '#habitos') irAHoy(); });
  pintarHabitos();
  irAHoy();
}
