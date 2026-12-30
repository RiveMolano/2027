import { sumarDias, lunesDe } from './fechas.js';
import { icono } from './iconos.js';

const SEMANA = [1, 2, 3, 4, 5, 6, 0]; // de lunes a domingo, como en rutina.json
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const VISTAS = { dia: 'Día', semana: 'Semana', recetas: 'Recetas', compra: 'Compra' };
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => Math.round(n).toLocaleString('es-ES');
const signo = (d) => (Math.round(d) > 0 ? `+${num(d)}` : Math.round(d) < 0 ? `−${num(-d)}` : '±0');

let app;
let menu;
let catalogo;
let secciones;
let recetas; // Map: id → receta
let vista = 'dia';
let hoy = new Date().getDay();
let diaElegido = hoy;
let abierta = null; // la receta de la hoja: { id, dia, momento, metodo }

const zona = () => document.querySelector('#zona-dieta');
const hoja = () => document.querySelector('#receta');
const objetivos = () => app.datos().ajustes.objetivos;
const hayCambios = () => Object.keys(app.datos().dieta?.cambios ?? {}).length > 0;
const fechaDe = (dia) => sumarDias(lunesDe(new Date()), SEMANA.indexOf(dia));
function nombreDia(dia) {
  const nombre = fechaDe(dia).toLocaleDateString('es-ES', { weekday: 'long' });
  return nombre[0].toUpperCase() + nombre.slice(1);
}

/** Los platos de un día de la semana, con los cambios hechos desde la app. */
function platosDe(dia) {
  const cambios = app.datos().dieta?.cambios?.[dia] ?? {};
  return menu.momentos.map((momento) => {
    const original = menu.dias[dia]?.[momento.id];
    const id = recetas.has(cambios[momento.id]) ? cambios[momento.id] : original;
    return { dia, momento, original, receta: recetas.get(id), cambiado: id !== original };
  }).filter((p) => p.receta);
}

function sumar(platos) {
  const total = { kcal: 0, proteina: 0, carbos: 0, grasa: 0 };
  for (const { receta } of platos) for (const macro of Object.keys(total)) total[macro] += receta[macro];
  return total;
}

function cambiar(dia, momento, id) {
  const dieta = (app.datos().dieta ??= {});
  const cambios = (dieta.cambios ??= {});
  const delDia = (cambios[dia] ??= {});
  if (id === menu.dias[dia][momento]) delete delDia[momento];
  else delDia[momento] = id;
  if (!Object.keys(delDia).length) delete cambios[dia];
  app.guardar();
}

/* ---- Piezas comunes ---- */
function meta(nombre, valor, objetivo, unidad) {
  let barra = '';
  if (objetivo) {
    const d = Math.round(valor - objetivo);
    const texto = d === 0 ? 'en el objetivo' : d > 0 ? `${num(d)} ${unidad} de más` : `faltan ${num(-d)} ${unidad}`;
    barra = `<span class="pista"><i style="width:${Math.min(100, Math.round((valor / objetivo) * 100))}%"></i></span><em>${texto}</em>`;
  }
  return `<div class="meta"><span>${nombre}</span><b>${num(valor)}<small>${objetivo ? ` / ${num(objetivo)}` : ''} ${unidad}</small></b>${barra}</div>`;
}

function totales(t) {
  const o = objetivos();
  return `<div class="metas una">${meta('Calorías', t.kcal, o.kcal, 'kcal')}</div>
    <div class="metas">${meta('Proteína', t.proteina, o.proteina, 'g')}${meta('Carbos', t.carbos, o.carbos, 'g')}${meta('Grasa', t.grasa, o.grasa, 'g')}</div>
    ${o.kcal || o.proteina ? '' : '<p class="suave pequeno nota">Apunta tus objetivos en <a href="#ajustes">Ajustes</a> para compararlos.</p>'}`;
}

const macros = (r) => `${num(r.kcal)} kcal · P ${num(r.proteina)} · C ${num(r.carbos)} · G ${num(r.grasa)}`;

function filaPlato({ dia, momento, receta, cambiado }) {
  return `<button type="button" class="plato" data-receta="${esc(receta.id)}" data-dia="${dia}" data-momento="${momento.id}">
    <span class="crece"><span class="momento">${esc(momento.nombre)}${cambiado ? ' · cambiado' : ''}</span>
    <b>${esc(receta.nombre)}</b><small>${macros(receta)}</small></span>${icono('derecha')}</button>`;
}

/* ---- Vistas de la pantalla Dieta ---- */
function vistaDia() {
  const botones = SEMANA.map((d, i) => `<button type="button" data-ver-dia="${d}" aria-pressed="${d === diaElegido}" class="${d === hoy ? 'es-hoy' : ''}">
      <span>${LETRAS[i]}</span><b>${fechaDe(d).getDate()}</b><small>${num(sumar(platosDe(d)).kcal)}</small></button>`).join('');
  const platos = platosDe(diaElegido);
  return `<div class="semana">${botones}</div>
    <div class="tarjeta destacada"><p class="etiqueta">${nombreDia(diaElegido)}${diaElegido === hoy ? ' · hoy' : ''}</p>${totales(sumar(platos))}</div>
    <div class="tarjeta platos">${platos.map(filaPlato).join('')}</div>
    ${platos.some((p) => p.cambiado) ? '<button type="button" class="boton" data-restaurar="dia">Volver al menú original de este día</button>' : ''}`;
}

function vistaSemana() {
  const o = objetivos();
  const semana = SEMANA.map((d) => ({ d, platos: platosDe(d) }));
  const porDia = semana.map(({ platos }) => sumar(platos));
  const cabeza = SEMANA.map((d, i) => `<th scope="col" class="${d === hoy ? 'es-hoy' : ''}">${LETRAS[i]} ${fechaDe(d).getDate()}</th>`).join('');
  const filas = menu.momentos.map((m) => `<tr><th scope="row">${esc(m.nombre)}</th>${semana.map(({ d, platos }) => {
    const p = platos.find((x) => x.momento.id === m.id);
    return `<td>${p ? `<button type="button" class="${p.cambiado ? 'cambiado' : ''}" data-receta="${esc(p.receta.id)}" data-dia="${d}" data-momento="${m.id}"
      aria-label="${nombreDia(d)}, ${esc(m.nombre)}: ${esc(p.receta.nombre)}">${esc(p.receta.corto)}</button>` : ''}</td>`;
  }).join('')}</tr>`).join('');
  const pie = (nombre, macro) => `<tr><th scope="row">${nombre}</th>${porDia.map((t) => `<td><b>${num(t[macro])}</b>${o[macro] ? `<small>${signo(t[macro] - o[macro])}</small>` : ''}</td>`).join('')}</tr>`;
  const media = Object.fromEntries(Object.keys(porDia[0]).map((macro) => [macro, porDia.reduce((s, t) => s + t[macro], 0) / porDia.length]));
  return `<div class="tarjeta rejilla"><div class="desliza"><table>
      <thead><tr><td></td>${cabeza}</tr></thead><tbody>${filas}</tbody>
      <tfoot>${pie('Kcal', 'kcal')}${pie('Proteína', 'proteina')}</tfoot></table></div></div>
    <div class="tarjeta"><p class="etiqueta">Media diaria de la semana</p>${totales(media)}</div>
    ${hayCambios() ? '<button type="button" class="boton" data-restaurar="todo">Volver al menú original</button>' : ''}`;
}

function vistaRecetas() {
  const grupo = (titulo, lista) => `<div class="tarjeta platos recetas"><p class="etiqueta">${titulo}</p>${lista.map((r) => `
    <button type="button" class="plato" data-receta="${esc(r.id)}"><span class="crece"><b>${esc(r.nombre)}</b><small>${macros(r)}</small></span>${icono('derecha')}</button>`).join('')}</div>`;
  const todas = [...recetas.values()];
  return `${grupo('En tu menú', todas.filter((r) => !r.reserva))}${grupo('De reserva', todas.filter((r) => r.reserva))}
    <p class="suave pequeno centrado">Para cambiar un plato, ábrelo desde Día o Semana.</p>`;
}

// Cantidad que hay que comprar, sumando todos los platos de la semana.
function cantidadCompra(ingrediente, total) {
  if (ingrediente.despensa) return 'en casa';
  const arriba = (n) => Math.ceil(n - 1e-9);
  const { envase, unidad } = ingrediente;
  if (envase) {
    const n = arriba(total / envase.cantidad);
    return `${n} ${n === 1 ? envase.uno : envase.varios}`;
  }
  if (unidad === 'g' || unidad === 'ml') return `${num(total)} ${unidad}`;
  const n = arriba(total);
  return unidad === 'ud' ? `${n}` : `${n} ${unidad}${n === 1 ? '' : 's'}`;
}

function listaCompra() {
  const total = new Map();
  for (const d of SEMANA) {
    for (const { receta } of platosDe(d)) {
      for (const { id, cantidad = 0 } of receta.ingredientes) total.set(id, (total.get(id) ?? 0) + cantidad);
    }
  }
  return secciones.map((seccion) => ({
    seccion,
    cosas: [...total].filter(([id]) => catalogo[id]?.seccion === seccion)
      .map(([id, q]) => ({ id, nombre: catalogo[id].nombre, cantidad: cantidadCompra(catalogo[id], q) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  })).filter((s) => s.cosas.length);
}

function vistaCompra() {
  const grupos = listaCompra();
  const marcas = app.datos().dieta?.compra ?? {};
  const cosas = grupos.flatMap((g) => g.cosas);
  const hechas = cosas.filter((c) => marcas[c.id]).length;
  const fila = (c) => `<label class="${marcas[c.id] ? 'hecho' : ''}"><input type="checkbox" data-comprar="${esc(c.id)}" ${marcas[c.id] ? 'checked' : ''}>
    <span class="crece">${esc(c.nombre)}</span><b>${esc(c.cantidad)}</b></label>`;
  return `<div class="tarjeta destacada"><div class="cabecera centrada"><div><p class="etiqueta">Lista de la compra</p><h2>${hechas} de ${cosas.length} en el carro</h2></div>
      <button type="button" class="enlace" data-desmarcar ${Object.keys(marcas).length ? '' : 'disabled'}>Quitar marcas</button></div>
      <p class="suave pequeno">Para una semana, según tu menú${hayCambios() ? ' y los platos que has cambiado' : ''}.</p></div>
    <div class="secciones">${grupos.map((g) => `<div class="tarjeta compra"><p class="etiqueta">${esc(g.seccion)}</p>${g.cosas.map(fila).join('')}</div>`).join('')}</div>`;
}

/* ---- Tarjeta de Hoy ---- */
function pintarHoy() {
  const platos = platosDe(hoy);
  const t = sumar(platos);
  const o = objetivos();
  document.querySelector('#hoy-comidas').innerHTML = `<div class="cabecera centrada"><p class="etiqueta">Comidas de hoy</p><a class="enlace" href="#dieta" data-ver-hoy>Ver dieta</a></div>
    <div class="platos">${platos.map(filaPlato).join('')}</div>
    <div class="metas dos">${meta('Calorías', t.kcal, o.kcal, 'kcal')}${meta('Proteína', t.proteina, o.proteina, 'g')}</div>
    <p class="suave pequeno nota">Carbohidratos ${num(t.carbos)} g · Grasa ${num(t.grasa)} g</p>`;
}

/* ---- Hoja de receta ---- */
function lineaIngrediente({ id, cantidad }) {
  const ing = catalogo[id];
  if (!ing) return id;
  const nombre = ing.nombre.toLocaleLowerCase('es-ES');
  if (cantidad == null) return `${ing.nombre}, al gusto`;
  const n = cantidad.toLocaleString('es-ES');
  if (ing.unidad === 'g' || ing.unidad === 'ml') return `${n} ${ing.unidad} de ${nombre}`;
  if (ing.unidad === 'ud') {
    if (cantidad === 0.5) return `1/2 ${ing.uno}`;
    if (cantidad === 0.25) return `1/4 de ${ing.uno}`;
    return `${n} ${cantidad === 1 ? ing.uno : ing.varios}`;
  }
  return `${n} ${ing.unidad}${cantidad === 1 ? '' : 's'} de ${nombre}`;
}

function cambiarPor({ momento, receta, original, cambiado }) {
  const otras = [...recetas.values()].filter((r) => r.momentos.includes(momento.id) && r.id !== receta.id && !(cambiado && r.id === original));
  const fila = (r) => `<button type="button" class="plato" data-cambiar="${esc(r.id)}">
    <span class="crece"><b>${esc(r.nombre)}</b><small>${num(r.kcal)} kcal · ${num(r.proteina)} g proteína${r.reserva ? ' · reserva' : ''}</small></span>
    <span class="dif"><small>${signo(r.kcal - receta.kcal)} kcal</small><small>${signo(r.proteina - receta.proteina)} g prot.</small></span></button>`;
  return `<h3>Cambiar por otro plato</h3>
    ${cambiado ? `<button type="button" class="boton" data-cambiar="${esc(original)}">Volver a ${esc(recetas.get(original)?.nombre)}</button>` : ''}
    <div class="platos">${otras.map(fila).join('')}</div>`;
}

function pintarHoja() {
  const r = recetas.get(abierta.id);
  const plato = abierta.momento ? platosDe(abierta.dia).find((p) => p.momento.id === abierta.momento) : null;
  const metodo = r.preparacion[abierta.metodo] ?? r.preparacion[0];
  const rotulo = plato ? `${plato.momento.nombre} · ${nombreDia(abierta.dia)}` : r.reserva ? 'Receta de reserva' : 'Receta';
  const chips = [plato?.cambiado && 'Cambiado', r.reserva && plato && 'De reserva', r.estimado && 'Cifras estimadas'].filter(Boolean);
  const dato = (valor, unidad, nombre) => `<div><b>${num(valor)}<small>${unidad}</small></b><span>${nombre}</span></div>`;
  hoja().innerHTML = `<div class="hoja-dentro">
    <div class="cabecera centrada hoja-cab"><p class="etiqueta">${esc(rotulo)}</p><button type="button" class="redondo" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button></div>
    <h2 class="grande" id="receta-titulo">${esc(r.nombre)}</h2>
    ${chips.length ? `<div class="chips">${chips.map((c) => `<span class="chip">${c}</span>`).join('')}</div>` : ''}
    <div class="datos cuatro">${dato(r.kcal, '', 'kcal')}${dato(r.proteina, ' g', 'proteína')}${dato(r.carbos, ' g', 'carbos')}${dato(r.grasa, ' g', 'grasa')}</div>
    <h3>Ingredientes</h3><ul class="lista">${r.ingredientes.map((i) => `<li>${esc(lineaIngrediente(i))}</li>`).join('')}</ul>
    <h3>Preparación</h3>
    ${r.preparacion.length > 1
      ? `<div class="selector">${r.preparacion.map((p, i) => `<button type="button" data-metodo="${i}" aria-pressed="${p === metodo}">${esc(p.metodo)}</button>`).join('')}</div>`
      : `<p class="suave pequeno">${esc(metodo.metodo)}</p>`}
    <ol class="pasos">${metodo.pasos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
    ${plato ? cambiarPor(plato) : ''}
  </div>`;
}

function abrir({ receta, dia, momento }) {
  if (!recetas.has(receta)) return;
  abierta = { id: receta, dia: momento ? Number(dia) : null, momento: momento ?? null, metodo: 0 };
  pintarHoja();
  hoja().showModal();
  hoja().scrollTop = 0;
}

function alPulsarHoja(evento) {
  // Un toque fuera del contenido cae sobre el propio diálogo (el fondo oscuro).
  if (evento.target === hoja()) return hoja().close();
  const boton = evento.target.closest('button');
  if (!boton) return;
  if (boton.hasAttribute('data-cerrar')) return hoja().close();
  if (boton.dataset.metodo) abierta.metodo = Number(boton.dataset.metodo);
  else if (boton.dataset.cambiar) {
    cambiar(abierta.dia, abierta.momento, boton.dataset.cambiar);
    abierta = { ...abierta, id: boton.dataset.cambiar, metodo: 0 };
    pintarDieta();
  } else return;
  const posicion = hoja().scrollTop;
  pintarHoja();
  hoja().scrollTop = boton.dataset.cambiar ? 0 : posicion;
}

/* ---- Pantalla ---- */
export function pintarDieta() {
  if (!menu) return;
  const ahora = new Date().getDay();
  if (ahora !== hoy) {
    if (diaElegido === hoy) diaElegido = ahora;
    hoy = ahora;
  }
  pintarHoy();
  const desplazado = zona().querySelector('.desliza')?.scrollLeft;
  const selector = `<div class="selector vistas" role="group" aria-label="Vista">${Object.entries(VISTAS)
    .map(([valor, texto]) => `<button type="button" data-vista="${valor}" aria-pressed="${vista === valor}">${texto}</button>`).join('')}</div>`;
  const vistas = { dia: vistaDia, semana: vistaSemana, recetas: vistaRecetas, compra: vistaCompra };
  zona().dataset.modo = vista;
  zona().innerHTML = selector + vistas[vista]();
  const tabla = zona().querySelector('.desliza');
  if (tabla && desplazado != null) tabla.scrollLeft = desplazado;
}

// En la rejilla se deja a la vista la columna de hoy.
function irAHoy() {
  const tabla = zona().querySelector('.desliza');
  const columna = tabla?.querySelector('thead .es-hoy');
  if (columna) tabla.scrollLeft = columna.offsetLeft - tabla.querySelector('tbody th').offsetWidth;
}

function alPulsar(evento) {
  const boton = evento.target.closest('button');
  if (!boton) return;
  if (boton.dataset.receta) return abrir(boton.dataset);
  if (boton.dataset.vista) {
    vista = boton.dataset.vista;
    pintarDieta();
    if (vista === 'semana') irAHoy();
    return;
  }
  const dieta = (app.datos().dieta ??= {});
  if (boton.dataset.verDia) diaElegido = Number(boton.dataset.verDia);
  else if (boton.dataset.restaurar === 'dia') delete dieta.cambios?.[diaElegido];
  else if (boton.dataset.restaurar === 'todo') {
    if (!confirm('Se quitarán todos los platos que has cambiado. ¿Continuar?')) return;
    delete dieta.cambios;
  } else if (boton.hasAttribute('data-desmarcar')) {
    if (!confirm('¿Quitar todas las marcas de la lista?')) return;
    delete dieta.compra;
  } else return;
  app.guardar();
  pintarDieta();
}

function alMarcar(evento) {
  const casilla = evento.target;
  if (!casilla.dataset.comprar) return;
  const marcas = ((app.datos().dieta ??= {}).compra ??= {});
  if (casilla.checked) marcas[casilla.dataset.comprar] = true;
  else delete marcas[casilla.dataset.comprar];
  app.guardar();
  pintarDieta();
}

export async function iniciarDieta(dependencias) {
  app = dependencias;
  try {
    const [plan, libro] = await Promise.all(['data/menu.json', 'data/recetas.json'].map(async (url) => {
      const respuesta = await fetch(url);
      if (!respuesta.ok) throw new Error();
      return respuesta.json();
    }));
    menu = plan;
    ({ ingredientes: catalogo, secciones } = libro);
    recetas = new Map(libro.recetas.map((r) => [r.id, r]));
  } catch {
    const aviso = '<p>No se pudo cargar el menú. Revisa la conexión y vuelve a abrir la app.</p>';
    zona().innerHTML = `<div class="tarjeta">${aviso}</div>`;
    document.querySelector('#hoy-comidas').innerHTML = `<p class="etiqueta">Comidas de hoy</p>${aviso}`;
    return;
  }
  zona().addEventListener('click', alPulsar);
  zona().addEventListener('change', alMarcar);
  document.querySelector('#hoy-comidas').addEventListener('click', (evento) => {
    const plato = evento.target.closest('[data-receta]');
    if (plato) return abrir(plato.dataset);
    if (evento.target.closest('[data-ver-hoy]')) {
      vista = 'dia';
      diaElegido = hoy;
      pintarDieta();
    }
  });
  hoja().addEventListener('click', alPulsarHoja);
  pintarDieta();
}
