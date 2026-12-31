// Cardio: running, fútbol, pádel y demás, apuntado a mano o llegado de Garmin.
import { iso, desdeIso, sumarDias, semanaDe, tramos, rotulos } from './fechas.js';
import { barras, conectarBarras, escalaBarras, linea } from './graficas.js';
import { num, num1, miles, corta, conDia, duracion, media, leerNumero } from './formato.js';
import { vistaSalud, tarjetaHoy, selectorRango } from './salud.js';
import { icono } from './iconos.js';

const DEPORTES = { correr: 'Correr', futbol: 'Fútbol', padel: 'Pádel', bici: 'Bici', caminar: 'Caminar', natacion: 'Natación', otro: 'Otro' };
const ESFUERZOS = { suave: 'Suave', medio: 'Medio', fuerte: 'Fuerte' };
const VISTAS = { resumen: 'Resumen', running: 'Running', salud: 'Sueño y pasos' };
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const suma = (lista, campo) => lista.reduce((t, a) => t + (Number(a[campo]) || 0), 0);
const veces = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export const nombreActividad = (a) => (a.tipo === 'otro' && a.nombre ? a.nombre : DEPORTES[a.tipo] ?? 'Otro');

// Minutos por kilómetro, escrito como minutos:segundos.
const textoRitmo = (ritmo) => {
  const segundos = Math.round(ritmo * 60);
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
};
const ritmoDe = (a) => (a.tipo === 'correr' && a.km > 0 && a.min > 0 ? a.min / a.km : null);

/** Todas las actividades, de la más reciente a la más antigua. */
export function actividades(datos) {
  const garmin = Object.entries(datos.garmin?.actividades ?? {}).map(([id, a]) => ({ ...a, id, garmin: true }));
  // Lo apuntado a mano no se cuenta otra vez si Garmin ya trae ese deporte ese mismo día.
  const repetidas = new Set(garmin.filter((a) => a.tipo !== 'otro').map((a) => `${a.fecha}|${a.tipo}`));
  const mano = Object.entries(datos.cardio?.actividades ?? {}).map(([id, a]) => ({ ...a, id }))
    .filter((a) => !repetidas.has(`${a.fecha}|${a.tipo}`));
  return [...garmin, ...mano].sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.hora ?? '').localeCompare(a.hora ?? '') || b.id.localeCompare(a.id));
}

export const actividadesDe = (datos, fecha) => actividades(datos).filter((a) => a.fecha === fecha);

export const kmCorriendo = (lista, fechas) => suma(lista.filter((a) => a.tipo === 'correr' && fechas.includes(a.fecha)), 'km');

let app;
let plan = { minutos: 30, dias: [] };
let vista = 'resumen';
let rango = 30;
// La barra o el punto elegido en cada gráfica.
let elegidas = {};
let mostradas = 8;
let editando = null;

const zona = () => document.querySelector('#zona-cardio');
const dialogo = () => document.querySelector('#actividad');
const tocaCorrer = (fecha) => plan.dias.includes(desdeIso(fecha).getDay());

/* ---- Resumen ---- */
function tarjetaSemana(lista) {
  const hoy = iso(new Date());
  const dias = semanaDe(new Date());
  const semana = lista.filter((a) => dias.includes(a.fecha));
  const puntos = dias.map((f, i) => {
    const hecho = semana.some((a) => a.fecha === f);
    return `<li class="${hecho ? 'hecho' : ''} ${f === hoy ? 'es-hoy' : ''}" aria-label="${conDia(f)}${hecho ? ': con actividad' : ''}"><i>${hecho ? icono('check') : ''}</i>${LETRAS[i]}</li>`;
  }).join('');
  let aviso = '';
  if (tocaCorrer(hoy)) {
    aviso = semana.some((a) => a.fecha === hoy && a.tipo === 'correr') ? 'Running de hoy hecho ✓' : `Hoy toca correr ${plan.minutos} min`;
  }
  // Se compara con los mismos días de la semana anterior, no con la semana entera.
  const mismos = dias.slice(0, dias.indexOf(hoy) + 1).map((f) => iso(sumarDias(desdeIso(f), -7)));
  const antes = suma(lista.filter((a) => mismos.includes(a.fecha)), 'min');
  const diferencia = Math.round(suma(semana, 'min') - antes);
  let comparado = '';
  if (antes) {
    comparado = diferencia
      ? `${duracion(Math.abs(diferencia))} ${diferencia > 0 ? 'más' : 'menos'} que la semana pasada a estas alturas`
      : 'Igual que la semana pasada a estas alturas';
  }
  return `<div class="tarjeta destacada c-semana"><p class="etiqueta">Esta semana</p>
    <p class="cifra">${miles(suma(semana, 'min'))} <small>min de cardio</small></p>
    <p class="suave pequeno">${veces(semana.length, 'actividad', 'actividades')} · ${num1(kmCorriendo(semana, dias))} km corriendo</p>
    ${comparado ? `<p class="suave pequeno">${comparado}</p>` : ''}
    <ul class="puntos">${puntos}</ul>
    ${aviso ? `<p class="suave pequeno centrado">${aviso}</p>` : ''}
    <button type="button" class="boton principal" data-apuntar>Apuntar actividad</button></div>`;
}

function tarjetaDeportes(lista) {
  const desde = iso(sumarDias(new Date(), -29));
  const grupos = new Map();
  for (const a of lista.filter((x) => x.fecha >= desde)) {
    const nombre = nombreActividad(a);
    const g = grupos.get(nombre) ?? { nombre, min: 0, km: 0, n: 0 };
    g.min += Number(a.min) || 0;
    g.km += Number(a.km) || 0;
    g.n += 1;
    grupos.set(nombre, g);
  }
  if (!grupos.size) return '';
  const filas = [...grupos.values()].sort((a, b) => b.min - a.min || b.n - a.n);
  const maximo = Math.max(1, ...filas.map((g) => g.min));
  return `<div class="tarjeta"><p class="etiqueta">Por deporte · 30 días</p><ul class="por-deporte">${filas.map((g) => `<li>
    <span><b>${esc(g.nombre)}</b><small>${veces(g.n, 'vez', 'veces')}${g.km ? ` · ${num1(g.km)} km` : ''}</small></span>
    <em>${g.min ? duracion(g.min) : '–'}</em><span class="avance"><i style="width:${Math.round((100 * g.min) / maximo)}%"></i></span></li>`).join('')}</ul></div>`;
}

const detalle = (a) => [
  a.min > 0 ? duracion(a.min) : '',
  a.km > 0 ? `${num(a.km)} km` : '',
  ritmoDe(a) ? `${textoRitmo(ritmoDe(a))} /km` : '',
  ESFUERZOS[a.esfuerzo] ?? '',
].filter(Boolean).join(' · ');

function tarjetaLista(lista) {
  if (!lista.length) {
    return '<div class="tarjeta c-lista"><p class="etiqueta">Actividades</p><p class="suave pequeno">Aquí saldrá todo lo que apuntes: correr, fútbol, pádel…</p></div>';
  }
  const fila = (a) => `<button type="button" class="actividad" data-actividad="${esc(a.id)}">
    <span class="circulo">${icono(DEPORTES[a.tipo] ? a.tipo : 'otro')}</span>
    <span class="crece"><b>${esc(nombreActividad(a))}</b><small>${conDia(a.fecha)}${detalle(a) ? ` · ${detalle(a)}` : ''}</small></span>${icono('derecha')}</button>`;
  return `<div class="tarjeta c-lista"><p class="etiqueta">Actividades</p>${lista.slice(0, mostradas).map(fila).join('')}
    ${lista.length > mostradas ? '<button type="button" class="enlace" data-mas>Ver más</button>' : ''}</div>`;
}

function vistaResumen(datos) {
  const lista = actividades(datos);
  return `<div class="cardio-cols"><div class="columna">${tarjetaSemana(lista)}${tarjetaHoy(datos)}</div>
    <div class="columna">${tarjetaDeportes(lista)}${tarjetaLista(lista)}</div></div>`;
}

/* ---- Running ---- */
function tarjetaObjetivo(datos, carreras) {
  const actual = kmCorriendo(carreras, semanaDe(new Date()));
  const meta = datos.cardio?.objetivoKm;
  return `<div class="tarjeta destacada"><p class="etiqueta">Running · esta semana</p>
    <p class="cifra">${num1(actual)} <small>${meta ? `de ${num1(meta)} ` : ''}km</small></p>
    ${meta ? `<span class="avance meta-km"><i style="width:${Math.min(100, Math.round((100 * actual) / meta))}%"></i></span>
      <p class="suave pequeno">${actual >= meta ? '¡Objetivo de la semana cumplido!' : `Te faltan ${num1(meta - actual)} km`}</p>` : ''}
    <label class="campo-meta">Objetivo semanal (km)<input data-meta="objetivoKm" data-max="1000" inputmode="decimal" autocomplete="off" value="${meta ? num(meta) : ''}" placeholder="Sin objetivo"></label></div>`;
}

function tarjetaKm(datos, carreras, lista) {
  const semanal = lista[0].length > 1;
  const porTramo = lista.map((t) => carreras.filter((a) => t.includes(a.fecha)));
  const todas = porTramo.flat();
  if (!todas.length) {
    return '<div class="tarjeta" data-serie="km"><p class="etiqueta">Kilómetros</p><p class="suave pequeno">No hay carreras en este periodo.</p></div>';
  }
  const valores = porTramo.map((salidas) => suma(salidas, 'km'));
  // El objetivo es semanal: solo tiene sentido cuando cada barra es una semana.
  const meta = semanal ? datos.cardio?.objetivoKm : null;
  const { tope, marcas } = escalaBarras(Math.max(meta ?? 0, ...valores));
  const lecturas = lista.map((t, i) => {
    const salidas = porTramo[i];
    const min = suma(salidas, 'min');
    const resto = salidas.length
      ? [semanal ? veces(salidas.length, 'salida', 'salidas') : '', min ? duracion(min) : '']
      : ['sin carreras'];
    return { valor: num1(valores[i]), unidad: 'km', detalle: [semanal ? `Semana del ${corta(t[0])}` : conDia(t[0]), ...resto].filter(Boolean).join(' · ') };
  });
  let ultima = valores.length - 1;
  while (ultima > 0 && !porTramo[ultima].length) ultima--;
  const min = suma(todas, 'min');
  return `<div class="tarjeta" data-serie="km"><p class="etiqueta">Kilómetros</p>
    ${barras({
      valores, lecturas, elegida: Math.min(elegidas.km ?? ultima, valores.length - 1), tope, rotulos: rotulos(lista),
      marcas: marcas.map((v) => ({ valor: v, texto: num1(v) })), meta: meta ? { valor: meta, texto: num1(meta), clave: `Objetivo semanal: ${num1(meta)} km` } : null,
      descripcion: 'Gráfica de kilómetros corriendo',
    })}
    <div class="datos">
      <div><b>${num1(suma(todas, 'km'))}<small> km</small></b><span>en total</span></div>
      <div><b>${todas.length}</b><span>${todas.length === 1 ? 'salida' : 'salidas'}</span></div>
      <div><b>${min ? duracion(min).replace(' min', '') : '–'}</b><span>${min >= 60 ? 'corriendo' : 'minutos'}</span></div>
    </div></div>`;
}

function tarjetaRitmo(datos, carreras) {
  if (!carreras.length) return '';
  const conRitmo = carreras.filter((a) => ritmoDe(a)).reverse();
  const larga = Math.max(0, ...carreras.map((a) => a.km || 0));
  // Las salidas de menos de un kilómetro no sirven para comparar ritmos.
  const mejor = carreras.filter((a) => ritmoDe(a) && a.km >= 1).sort((a, b) => ritmoDe(a) - ritmoDe(b))[0];
  const pulso = media(carreras.map((a) => a.pulso).filter((v) => v > 0));
  const diario = datos.garmin?.diario ?? {};
  const conVo2 = Object.keys(diario).filter((f) => diario[f].vo2 > 0).sort().at(-1);
  let grafica = '<p class="suave pequeno">Con dos carreras con distancia y tiempo verás cómo cambia tu ritmo.</p>';
  if (conRitmo.length > 1) {
    const i = Math.min(elegidas.ritmo ?? conRitmo.length - 1, conRitmo.length - 1);
    const a = conRitmo[i];
    grafica = `<p class="cifra">${textoRitmo(ritmoDe(a))} <small>min/km</small></p>
      <p class="suave pequeno">${[conDia(a.fecha), `${num(a.km)} km`, a.pulso > 0 ? `${a.pulso} ppm` : ''].filter(Boolean).join(' · ')}</p>
      ${linea(conRitmo.map((c) => ({ valor: ritmoDe(c), etiqueta: corta(c.fecha) })), i, textoRitmo, 'min/km')}
      <p class="suave pequeno centrado">Cuanto más abajo, más rápido</p>`;
  }
  return `<div class="tarjeta" data-serie="ritmo"><p class="etiqueta">Ritmo y marcas</p>${grafica}
    <div class="datos">
      <div><b>${larga ? `${num1(larga)}<small> km</small>` : '–'}</b><span>más larga</span></div>
      <div><b>${mejor ? textoRitmo(ritmoDe(mejor)) : '–'}</b><span>mejor ritmo</span></div>
      <div><b>${pulso ? `${Math.round(pulso)}<small> ppm</small>` : '–'}</b><span>pulso medio</span></div>
    </div>
    ${conVo2 ? `<p class="suave pequeno nota">VO2 máx según Garmin: <b>${num1(diario[conVo2].vo2)}</b></p>` : ''}</div>`;
}

function vistaRunning(datos) {
  const carreras = actividades(datos).filter((a) => a.tipo === 'correr');
  const lista = tramos(rango);
  const enRango = carreras.filter((a) => a.fecha >= lista[0][0]);
  return `${tarjetaObjetivo(datos, carreras)}${selectorRango(rango)}<div class="cardio-cols">
    <div class="columna">${tarjetaKm(datos, enRango, lista)}</div><div class="columna">${tarjetaRitmo(datos, enRango)}</div></div>`;
}

export function pintarCardio({ deFondo = false } = {}) {
  if (!app) return;
  // Un repintado no pedido (sincronización) cerraría el teclado mientras se escribe.
  if (deFondo && zona().contains(document.activeElement) && document.activeElement.matches('input')) return;
  const datos = app.datos();
  const abiertas = [...zona().querySelectorAll('details[open]')].map((d) => d.dataset.id);
  const contenido = { resumen: () => vistaResumen(datos), running: () => vistaRunning(datos), salud: () => vistaSalud(datos, rango, elegidas) };
  zona().innerHTML = `<div class="selector vistas pestanas" role="group" aria-label="Vista">${Object.entries(VISTAS)
    .map(([clave, texto]) => `<button type="button" data-vista="${clave}" aria-pressed="${vista === clave}">${texto}</button>`).join('')}</div>${contenido[vista]()}`;
  for (const id of abiertas) zona().querySelector(`details[data-id="${id}"]`)?.setAttribute('open', '');
}

/* ---- Hoja para apuntar o ver una actividad ---- */
function contenidoHoja() {
  const a = editando;
  const cabecera = (rotulo, titulo) => `<div class="cabecera centrada hoja-cab"><p class="etiqueta">${rotulo}</p>
    <button type="button" class="redondo" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button></div>
    <h2 class="grande" id="actividad-titulo">${titulo}</h2>`;

  if (a.garmin) {
    const dato = (valor, texto) => (valor ? `<div><b>${valor}</b><span>${texto}</span></div>` : '');
    return `${cabecera(`Desde Garmin · ${conDia(a.fecha)}${a.hora ? ` · ${a.hora}` : ''}`, esc(nombreActividad(a)))}
      <div class="datos hoja-datos">
        ${dato(a.min > 0 && duracion(a.min), 'tiempo')}
        ${dato(a.km > 0 && `${num(a.km)}<small> km</small>`, 'distancia')}
        ${dato(ritmoDe(a) && textoRitmo(ritmoDe(a)), 'min/km')}
        ${dato(a.pulso && `${a.pulso}<small> ppm</small>`, 'pulso medio')}
        ${dato(a.pulsoMax && `${a.pulsoMax}<small> ppm</small>`, 'pulso máximo')}
        ${dato(a.desnivel > 0 && `${miles(a.desnivel)}<small> m</small>`, 'de subida')}
        ${dato(a.kcal && `${miles(a.kcal)}<small> kcal</small>`, 'gastadas')}
      </div>
      <p class="suave pequeno nota">Se cambia o se borra en Garmin.</p>`;
  }

  const campo = (nombre, etiqueta, extra) => `<label>${etiqueta}<input name="${nombre}" ${extra}></label>`;
  const valor = (n) => (n != null ? String(n).replace('.', ',') : '');
  return `${cabecera(a.id ? 'Actividad' : 'Cardio', a.id ? esc(nombreActividad(a)) : 'Apuntar actividad')}
    <form data-guardar-actividad>
      <p class="etiqueta">Deporte</p>
      <div class="deportes">${Object.entries(DEPORTES).map(([tipo, texto]) => `<button type="button" data-tipo="${tipo}" aria-pressed="${a.tipo === tipo}">${icono(tipo)}<span>${texto}</span></button>`).join('')}</div>
      <label data-otro ${a.tipo === 'otro' ? '' : 'hidden'}>¿Qué deporte?<input name="nombre" maxlength="40" autocomplete="off" value="${esc(a.nombre)}"></label>
      <div class="campos">
        ${campo('min', 'Duración (min)', `inputmode="decimal" autocomplete="off" value="${valor(a.min)}"`)}
        ${campo('km', 'Distancia (km)', `inputmode="decimal" autocomplete="off" value="${valor(a.km)}" placeholder="Opcional"`)}
      </div>
      ${campo('fecha', 'Fecha', `type="date" required max="${iso(new Date())}" value="${esc(a.fecha)}"`)}
      <p class="etiqueta">¿Cómo fue?</p>
      <div class="selector" role="group" aria-label="Cómo fue">${Object.entries(ESFUERZOS).map(([clave, texto]) => `<button type="button" data-esfuerzo="${clave}" aria-pressed="${a.esfuerzo === clave}">${texto}</button>`).join('')}</div>
      <button type="submit" class="boton principal">Guardar</button>
      ${a.id ? '<button type="button" class="boton peligro" data-borrar-actividad>Borrar</button>' : ''}
    </form>`;
}

export function abrirActividad(actividad) {
  if (!app) return;
  editando = actividad ? { ...actividad } : { fecha: iso(new Date()), tipo: 'correr' };
  dialogo().innerHTML = `<div class="hoja-dentro">${contenidoHoja()}</div>`;
  dialogo().showModal();
  dialogo().scrollTop = 0;
}

function trasCambiar() {
  app.guardar();
  dialogo().close();
  pintarCardio();
  app.alCambiar();
}

function guardarActividad(formulario) {
  const f = formulario.elements;
  const min = leerNumero(f.min.value);
  const km = leerNumero(f.km.value);
  let fallo = !(min > 0) && !(km > 0) ? [f.min, 'Apunta la duración o la distancia.'] : null;
  const raro = [f.min, f.km].find((campo) => campo.value.trim() && leerNumero(campo.value) == null);
  if (raro) fallo = [raro, 'Escribe solo un número.'];
  if (min > 1440) fallo = [f.min, 'Como mucho 1440 minutos.'];
  if (km > 1000) fallo = [f.km, 'Como mucho 1000 kilómetros.'];
  if (fallo) {
    fallo[0].setCustomValidity(fallo[1]);
    fallo[0].reportValidity();
    return;
  }
  const { tipo, esfuerzo } = editando;
  const fecha = f.fecha.value;
  const id = editando.id ?? `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const cardio = (app.datos().cardio ??= {});
  (cardio.actividades ??= {})[id] = { fecha, tipo, nombre: tipo === 'otro' ? f.nombre.value.trim() : undefined, min, km, esfuerzo };
  trasCambiar();
  if (!actividades(app.datos()).some((a) => a.id === id)) app.avisar('Ya la había traído Garmin: se cuenta una sola vez.');
}

function borrarActividad() {
  if (!confirm('¿Borrar esta actividad?')) return;
  delete app.datos().cardio?.actividades?.[editando.id];
  trasCambiar();
}

/* ---- Toques y escritura ---- */
function alPulsarHoja(evento) {
  // Un toque fuera del contenido cae sobre el propio diálogo (el fondo oscuro).
  if (evento.target === dialogo()) return dialogo().close();
  const boton = evento.target.closest('button');
  if (!boton) return;
  const d = boton.dataset;
  if (boton.hasAttribute('data-cerrar')) return dialogo().close();
  if (boton.hasAttribute('data-borrar-actividad')) return borrarActividad();
  const marcar = (atributo, valor) => {
    for (const b of dialogo().querySelectorAll(`[${atributo}]`)) b.setAttribute('aria-pressed', b.getAttribute(atributo) === valor);
  };
  if (d.tipo) {
    editando.tipo = d.tipo;
    marcar('data-tipo', d.tipo);
    dialogo().querySelector('[data-otro]').hidden = d.tipo !== 'otro';
  } else if (d.esfuerzo) {
    // Tocar el marcado lo quita.
    editando.esfuerzo = editando.esfuerzo === d.esfuerzo ? undefined : d.esfuerzo;
    marcar('data-esfuerzo', editando.esfuerzo);
  }
}

async function actualizar(boton) {
  boton.disabled = true;
  boton.textContent = 'Actualizando…';
  await app.sincronizar();
  pintarCardio();
}

function alPulsar(evento) {
  const punto = evento.target.closest('[data-punto]');
  if (punto) {
    elegidas[punto.closest('[data-serie]').dataset.serie] = Number(punto.dataset.punto);
    return pintarCardio();
  }
  const boton = evento.target.closest('button');
  if (!boton) return;
  const d = boton.dataset;
  if (boton.hasAttribute('data-apuntar')) return abrirActividad();
  if (d.actividad) return abrirActividad(actividades(app.datos()).find((a) => a.id === d.actividad));
  if (boton.hasAttribute('data-actualizar')) return actualizar(boton);
  if (d.ir) {
    vista = d.ir;
    pintarCardio();
    return scrollTo(0, 0);
  }
  if (d.vista) vista = d.vista;
  else if (d.rango) {
    rango = Number(d.rango);
    elegidas = {};
  } else if (boton.hasAttribute('data-mas')) mostradas += 20;
  else return;
  pintarCardio();
}

// Los objetivos se guardan al escribir y la pantalla se repinta al salir del campo.
function alEscribir(evento) {
  const campo = evento.target.closest('[data-meta]');
  if (!campo) return;
  // En los pasos el punto separa millares: «8.000» son ocho mil.
  const n = leerNumero(campo.hasAttribute('data-entero') ? campo.value.replace(/[.\s]/g, '') : campo.value);
  const cardio = (app.datos().cardio ??= {});
  if (n > 0 && n <= Number(campo.dataset.max)) cardio[campo.dataset.meta] = n;
  else delete cardio[campo.dataset.meta];
  app.guardar();
}

export async function iniciarCardio(dependencias) {
  app = dependencias;
  zona().addEventListener('click', alPulsar);
  zona().addEventListener('input', alEscribir);
  zona().addEventListener('change', (e) => { if (e.target.matches('[data-meta]')) pintarCardio(); });
  conectarBarras(zona(), (caja, n) => { elegidas[caja.closest('[data-serie]').dataset.serie] = n; });
  document.querySelector('#hoy-entreno').addEventListener('click', (e) => { if (e.target.closest('[data-apuntar]')) abrirActividad(); });
  dialogo().addEventListener('click', alPulsarHoja);
  // Al corregir cualquier campo se retiran los avisos: el que falta puede rellenarse en otro.
  dialogo().addEventListener('input', () => { for (const campo of dialogo().querySelectorAll('input')) campo.setCustomValidity(''); });
  dialogo().addEventListener('submit', (e) => { e.preventDefault(); guardarActividad(e.target); });
  dialogo().addEventListener('close', () => { editando = null; });
  pintarCardio();
  try {
    const respuesta = await fetch('data/rutina.json');
    if (respuesta.ok) plan = (await respuesta.json()).running ?? plan;
  } catch {
    // Sin la rutina solo falta el recordatorio de los días de correr.
  }
  pintarCardio({ deFondo: true });
}
