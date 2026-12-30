// Cardio: running, fútbol, pádel y demás, apuntado a mano o llegado de Garmin.
import { iso, desdeIso, sumarDias, lunesDe } from './fechas.js';
import { columnas, linea } from './graficas.js';
import { icono } from './iconos.js';

const DEPORTES = { correr: 'Correr', futbol: 'Fútbol', padel: 'Pádel', bici: 'Bici', caminar: 'Caminar', natacion: 'Natación', otro: 'Otro' };
const ESFUERZOS = { suave: 'Suave', medio: 'Medio', fuerte: 'Fuerte' };
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2 });
const num1 = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 });
const miles = (n) => Number(n).toLocaleString('es-ES', { useGrouping: 'always', maximumFractionDigits: 0 });
const corta = (f) => desdeIso(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const conDia = (f) => desdeIso(f).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const suma = (lista, campo) => lista.reduce((t, a) => t + (Number(a[campo]) || 0), 0);
const leerNumero = (texto) => {
  const n = Number(String(texto).trim().replace(',', '.'));
  return String(texto).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
};

export const nombreActividad = (a) => (a.tipo === 'otro' && a.nombre ? a.nombre : DEPORTES[a.tipo] ?? 'Otro');

const duracion = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min` : `${num1(min)} min`);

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
let mostradas = 8;
let semanaKm = 5;
let diaPasos = 6;
let puntoRitmo = null;
let editando = null;

const zona = () => document.querySelector('#zona-cardio');
const dialogo = () => document.querySelector('#actividad');
const semanaDe = (fecha) => Array.from({ length: 7 }, (_, i) => iso(sumarDias(lunesDe(fecha), i)));
const tocaCorrer = (fecha) => plan.dias.includes(desdeIso(fecha).getDay());

/* ---- Pantalla ---- */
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
  return `<div class="tarjeta destacada c-semana"><p class="etiqueta">Esta semana</p>
    <p class="cifra">${miles(suma(semana, 'min'))} <small>min de cardio</small></p>
    <p class="suave pequeno">${semana.length} ${semana.length === 1 ? 'actividad' : 'actividades'} · ${num1(kmCorriendo(semana, dias))} km corriendo</p>
    <ul class="puntos">${puntos}</ul>
    ${aviso ? `<p class="suave pequeno centrado">${aviso}</p>` : ''}
    <button type="button" class="boton principal" data-apuntar>Apuntar actividad</button></div>`;
}

// Lo que manda Garmin cada día: solo aparece si está conectado.
function tarjetaDiaria(datos) {
  if (!datos.garmin?.ultimaSync) return '';
  const diario = datos.garmin.diario ?? {};
  const dias = Array.from({ length: 7 }, (_, i) => iso(sumarDias(new Date(), i - 6)));
  const elementos = dias.map((f) => {
    const pasos = diario[f]?.pasos ?? 0;
    return { valor: pasos, etiqueta: LETRAS[(desdeIso(f).getDay() + 6) % 7], texto: `${miles(pasos)} pasos` };
  });
  const elegido = diario[dias[diaPasos]] ?? {};
  const sueno = elegido.sueno ? duracion(Math.round(elegido.sueno / 60)).replace(' min', '') : null;
  return `<div class="tarjeta c-diario" data-serie="pasos"><p class="etiqueta">Garmin · ${diaPasos === 6 ? 'hoy' : conDia(dias[diaPasos])}</p>
    <div class="datos">
      <div><b>${elegido.pasos != null ? miles(elegido.pasos) : '–'}</b><span>pasos</span></div>
      <div><b>${elegido.pulso != null ? `${elegido.pulso}<small> ppm</small>` : '–'}</b><span>pulso en reposo</span></div>
      <div><b>${sueno ?? '–'}</b><span>de sueño</span></div>
    </div>
    ${columnas(elementos, diaPasos, 'Día ')}</div>`;
}

function tarjetaRunning(datos, carreras) {
  const semanas = Array.from({ length: 6 }, (_, i) => semanaDe(sumarDias(new Date(), (i - 5) * 7)));
  const elementos = semanas.map((dias) => {
    const km = kmCorriendo(carreras, dias);
    return { valor: km, etiqueta: corta(dias[0]), texto: `${num1(km)} kilómetros` };
  });
  const actual = elementos[5].valor;
  const meta = datos.cardio?.objetivoKm;
  const elegida = elementos[semanaKm];
  return `<div class="tarjeta" data-serie="km"><p class="etiqueta">Running</p>
    <p class="cifra">${num1(actual)} <small>${meta ? `de ${num1(meta)} ` : ''}km esta semana</small></p>
    ${meta ? `<span class="avance meta-km"><i style="width:${Math.min(100, Math.round((100 * actual) / meta))}%"></i></span>
      <p class="suave pequeno">${actual >= meta ? '¡Objetivo de la semana cumplido!' : `Te faltan ${num1(meta - actual)} km`}</p>` : ''}
    <label class="objetivo-km">Objetivo semanal (km)<input data-objetivo-km inputmode="decimal" autocomplete="off" value="${meta ? num(meta) : ''}" placeholder="Sin objetivo"></label>
    ${elementos.some((e) => e.valor)
      ? `${columnas(elementos, semanaKm)}<p class="suave pequeno centrado nota">${semanaKm === 5 ? 'Esta semana' : `Semana del ${elegida.etiqueta}`}: ${num1(elegida.valor)} km</p>`
      : '<p class="suave pequeno">Cuando apuntes carreras verás aquí los kilómetros de cada semana.</p>'}</div>`;
}

function tarjetaRitmo(carreras) {
  if (!carreras.length) return '';
  const mes = iso(new Date()).slice(0, 7);
  const larga = carreras.filter((a) => a.km > 0).sort((a, b) => b.km - a.km)[0];
  // Las salidas de menos de un kilómetro no sirven para comparar ritmos.
  const mejor = carreras.filter((a) => ritmoDe(a) && a.km >= 1).sort((a, b) => ritmoDe(a) - ritmoDe(b))[0];
  const conRitmo = carreras.filter((a) => ritmoDe(a)).slice(0, 10).reverse();
  const i = puntoRitmo != null && puntoRitmo < conRitmo.length ? puntoRitmo : conRitmo.length - 1;
  let grafica = '<p class="suave pequeno nota">Con dos carreras con distancia y tiempo verás cómo cambia tu ritmo.</p>';
  if (conRitmo.length > 1) {
    const elegida = conRitmo[i];
    grafica = `<p class="cifra">${textoRitmo(ritmoDe(elegida))} <small>min/km</small></p>
      <p class="suave pequeno">${corta(elegida.fecha)} · ${num(elegida.km)} km · más abajo es más rápido</p>
      ${linea(conRitmo.map((a) => ({ valor: ritmoDe(a), etiqueta: corta(a.fecha) })), i, textoRitmo, 'min/km')}`;
  }
  return `<div class="tarjeta" data-serie="ritmo"><p class="etiqueta">Marcas y ritmo</p>
    <div class="datos">
      <div><b>${larga ? `${num1(larga.km)}<small> km</small>` : '–'}</b><span>más larga</span></div>
      <div><b>${mejor ? textoRitmo(ritmoDe(mejor)) : '–'}</b><span>mejor ritmo</span></div>
      <div><b>${num1(suma(carreras.filter((a) => a.fecha.startsWith(mes)), 'km'))}<small> km</small></b><span>este mes</span></div>
    </div>${grafica}</div>`;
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

export function pintarCardio({ deFondo = false } = {}) {
  if (!app) return;
  // Un repintado no pedido (sincronización) cerraría el teclado mientras se escribe.
  if (deFondo && zona().contains(document.activeElement) && document.activeElement.matches('input')) return;
  const datos = app.datos();
  const lista = actividades(datos);
  const carreras = lista.filter((a) => a.tipo === 'correr');
  zona().innerHTML = `${tarjetaSemana(lista)}${tarjetaDiaria(datos)}
    <div class="columna c-running">${tarjetaRunning(datos, carreras)}${tarjetaRitmo(carreras)}</div>
    ${tarjetaLista(lista)}`;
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

function alPulsar(evento) {
  const punto = evento.target.closest('[data-punto]');
  if (punto) {
    puntoRitmo = Number(punto.dataset.punto);
    return pintarCardio();
  }
  const boton = evento.target.closest('button');
  if (!boton) return;
  const d = boton.dataset;
  if (boton.hasAttribute('data-apuntar')) return abrirActividad();
  if (d.actividad) return abrirActividad(actividades(app.datos()).find((a) => a.id === d.actividad));
  if (boton.hasAttribute('data-mas')) mostradas += 20;
  else if (d.columna) {
    if (boton.closest('[data-serie="pasos"]')) diaPasos = Number(d.columna);
    else semanaKm = Number(d.columna);
  } else return;
  pintarCardio();
}

// El objetivo se guarda al escribir y la tarjeta se repinta al salir del campo.
function alEscribir(evento) {
  if (!evento.target.matches('[data-objetivo-km]')) return;
  const km = leerNumero(evento.target.value);
  const cardio = (app.datos().cardio ??= {});
  if (km > 0 && km <= 1000) cardio.objetivoKm = km;
  else delete cardio.objetivoKm;
  app.guardar();
}

export async function iniciarCardio(dependencias) {
  app = dependencias;
  zona().addEventListener('click', alPulsar);
  zona().addEventListener('input', alEscribir);
  zona().addEventListener('change', (e) => { if (e.target.matches('[data-objetivo-km]')) pintarCardio(); });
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
