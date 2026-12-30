import { iso, desdeIso, sumarDias, lunesDe } from './fechas.js';
import { mapaCuerpo, NOMBRES } from './cuerpo.js';
import { anillo, columnas, linea } from './graficas.js';
import { icono } from './iconos.js';

const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2 });
const num1 = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 });
const corta = (f) => desdeIso(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const leerNumero = (texto) => {
  const n = Number(String(texto).trim().replace(',', '.'));
  return String(texto).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
};

let app;
let rutina;
let elegido = iso(new Date());
let ultimoHoy = elegido;
let vistaMapa = 'dia';
let grafica = '';
let semanaElegida = 5;
let puntoElegido = null;

const registros = () => ((app.datos().gimnasio ??= {}).registros ??= {});
const entrenosHevy = () => Object.values(app.datos().hevy?.entrenos ?? {}).map((w) => ({ ...w, fecha: iso(new Date(w.inicio)) }));
const planDe = (fecha) => rutina.dias[desdeIso(fecha).getDay()];
const tocaCorrer = (fecha) => rutina.running.dias.includes(desdeIso(fecha).getDay());
const registroDe = (fecha) => registros()[fecha] ?? {};

function registroEditable(fecha, id) {
  const dia = (registros()[fecha] ??= {});
  const ejercicios = (dia.ejercicios ??= {});
  return (ejercicios[id] ??= { hecho: false, series: [] });
}

function anterior(id, fecha) {
  const previa = Object.keys(registros())
    .filter((f) => f < fecha && registros()[f].ejercicios?.[id]?.series.some((s) => s && (s.kg != null || s.reps != null)))
    .sort().at(-1);
  return previa ? { fecha: previa, series: registros()[previa].ejercicios[id].series } : null;
}

const textoSerie = (s) => {
  if (!s) return '–';
  if (s.kg != null && s.reps != null) return `${num(s.kg)}×${num(s.reps)}`;
  if (s.reps != null) return `${num(s.reps)} reps`;
  if (s.kg != null) return `${num(s.kg)} kg`;
  if (s.metros) return `${num(s.metros / 1000)} km`;
  if (s.segundos) return `${num(s.segundos / 60)} min`;
  return '–';
};

// Series por músculo: las del músculo principal cuentan 1 y las de apoyo 0,5.
function sumar(total, principales, secundarios, series) {
  for (const m of principales) total[m] = (total[m] ?? 0) + series;
  for (const m of secundarios) total[m] = (total[m] ?? 0) + series / 2;
}

function musculosHevy(entrenos) {
  const total = {};
  const plantillas = app.datos().hevy?.plantillas ?? {};
  for (const w of entrenos) {
    for (const e of w.ejercicios) {
      const p = plantillas[e.plantilla];
      if (p) sumar(total, [p.principal], p.secundarios, e.series.filter((s) => s.tipo !== 'warmup').length);
    }
  }
  return total;
}

/** Músculos de un día: lo hecho en Hevy si lo hay y, si no, lo que marca la rutina. */
function nivelesDia(fecha) {
  const hevy = entrenosHevy().filter((w) => w.fecha === fecha);
  const niveles = {};
  if (hevy.length) {
    for (const [m, series] of Object.entries(musculosHevy(hevy))) niveles[m] = series >= 3 ? 1 : 0.45;
    return { niveles, origen: 'Entrenados según Hevy' };
  }
  for (const e of planDe(fecha)?.ejercicios ?? []) {
    for (const m of e.principal) niveles[m] = 1;
    for (const m of e.secundarios) niveles[m] ??= 0.4;
  }
  return { niveles, origen: 'Previstos por la rutina' };
}

function nivelesSemana(fecha) {
  const lunes = lunesDe(desdeIso(fecha));
  const desde = iso(lunes);
  const hasta = iso(sumarDias(lunes, 6));
  const hevy = entrenosHevy().filter((w) => w.fecha >= desde && w.fecha <= hasta);
  const total = musculosHevy(hevy);
  const conHevy = new Set(hevy.map((w) => w.fecha));
  for (let i = 0; i < 7; i++) {
    const dia = iso(sumarDias(lunes, i));
    if (conHevy.has(dia)) continue;
    for (const e of planDe(dia)?.ejercicios ?? []) {
      const r = registroDe(dia).ejercicios?.[e.id];
      if (r?.hecho) sumar(total, e.principal, e.secundarios, e.series);
    }
  }
  const maximo = Math.max(0, ...Object.values(total));
  const niveles = Object.fromEntries(Object.entries(total).map(([m, v]) => [m, v / maximo]));
  return { niveles, total };
}

const fechasHevy = () => new Set(entrenosHevy().map((w) => w.fecha));
const hizoGimnasio = (fecha, conHevy) => conHevy.has(fecha) || Object.values(registroDe(fecha).ejercicios ?? {}).some((r) => r.hecho);
const corrio = (fecha) => Boolean(registroDe(fecha).running?.hecho);
const nombreDia = (fecha) => desdeIso(fecha).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' });

function semanaDe(fecha) {
  const lunes = lunesDe(fecha);
  return Array.from({ length: 7 }, (_, i) => iso(sumarDias(lunes, i)));
}

const toneladas = (lista, dias) => lista.filter((x) => dias.includes(x.fecha))
  .flatMap((x) => x.series).reduce((t, s) => t + (s.kg ?? 0) * (s.reps ?? 0), 0) / 1000;

function leyenda(niveles) {
  const orden = Object.entries(niveles).filter(([m, v]) => v > 0 && NOMBRES[m]).sort((a, b) => b[1] - a[1]);
  if (!orden.length) return '';
  return `<div class="chips centro">${orden.map(([m, v]) => `<span class="chip${v < 1 ? ' apoyo' : ''}"><i></i>${NOMBRES[m]}</span>`).join('')}</div>`;
}

function tarjetaMapa() {
  let contenido;
  if (vistaMapa === 'dia') {
    const { niveles, origen } = nivelesDia(elegido);
    const chips = leyenda(niveles);
    contenido = `${mapaCuerpo(niveles)}${chips}
      <p class="suave pequeno centrado nota">${chips ? origen : 'Día sin trabajo de fuerza.'}</p>`;
  } else {
    const { niveles, total } = nivelesSemana(elegido);
    const filas = Object.entries(total).filter(([m]) => NOMBRES[m]).sort((a, b) => b[1] - a[1]);
    contenido = `${mapaCuerpo(niveles)}${filas.length
      ? `<p class="etiqueta">Series por músculo</p><ul class="medidas">${filas.map(([m, v]) => `<li><span>${NOMBRES[m]}</span>
          <span class="medida"><i style="width:${Math.round((v / filas[0][1]) * 100)}%"></i></span><b>${num(v)}</b></li>`).join('')}</ul>`
      : '<p class="suave pequeno centrado">Aún no hay ejercicios hechos esta semana.</p>'}`;
  }
  const boton = (valor, texto) => `<button type="button" data-mapa="${valor}" aria-pressed="${vistaMapa === valor}">${texto}</button>`;
  return `<div class="tarjeta"><div class="cabecera centrada"><h2>Músculos</h2><div class="selector">${boton('dia', 'Día')}${boton('semana', 'Semana')}</div></div>
    ${contenido}</div>`;
}

function tiraSemana() {
  const dias = semanaDe(desdeIso(elegido));
  const conHevy = fechasHevy();
  const botones = dias.map((f, i) => {
    const hecho = hizoGimnasio(f, conHevy) || corrio(f);
    return `<button type="button" data-dia="${f}" aria-pressed="${f === elegido}" class="${f === iso(new Date()) ? 'es-hoy' : ''}">
      <span>${LETRAS[i]}</span><b>${desdeIso(f).getDate()}</b><small>${esc(planDe(f)?.nombre ?? (tocaCorrer(f) ? 'Correr' : 'Libre'))}</small><i class="${hecho ? 'hecho' : ''}"></i></button>`;
  }).join('');
  return `<div class="semana-nav">
      <button type="button" class="redondo" data-semana="-7" aria-label="Semana anterior">${icono('izquierda')}</button>
      <p>${corta(dias[0])} – ${corta(dias[6])}</p>
      <button type="button" class="redondo" data-semana="7" aria-label="Semana siguiente">${icono('derecha')}</button>
    </div><div class="semana">${botones}</div>`;
}

function tarjetaEjercicio(e) {
  const r = registroDe(elegido).ejercicios?.[e.id];
  const previa = anterior(e.id, elegido);
  const filas = Array.from({ length: e.series }, (_, i) => {
    const s = r?.series[i];
    const p = previa?.series[i];
    const campo = (tipo, etiqueta) => `<input data-ej="${e.id}" data-serie="${i}" data-campo="${tipo}" inputmode="decimal"
      value="${s?.[tipo] != null ? num(s[tipo]).replace(/\./g, '') : ''}" placeholder="${p?.[tipo] != null ? num(p[tipo]).replace(/\./g, '') : '–'}"
      aria-label="${etiqueta} de la serie ${i + 1} de ${esc(e.nombre)}">`;
    return `<div class="serie"><span>${i + 1}</span>${campo('kg', 'Kilos')}${campo('reps', 'Repeticiones')}</div>`;
  }).join('');
  return `<div class="ejercicio${r?.hecho ? ' hecho' : ''}">
    <input type="checkbox" data-hecho="${e.id}" ${r?.hecho ? 'checked' : ''} aria-label="Hecho: ${esc(e.nombre)}">
    <details data-abierto="${e.id}"><summary><span><b>${esc(e.nombre)}</b><small>${e.series} × ${esc(e.reps)}${previa ? ` · ${corta(previa.fecha)}: ${previa.series.map(textoSerie).join(', ')}` : ''}</small></span>${icono('chevron')}</summary>
      <div class="series"><div class="serie cab"><span>Serie</span><span>Kg</span><span>Reps</span></div>${filas}</div></details></div>`;
}

function tarjetaRutina() {
  const plan = planDe(elegido);
  if (!plan) {
    return `<div class="tarjeta destacada"><div class="fila"><span class="circulo">${icono('luna')}</span><div>
      <p class="etiqueta">${nombreDia(elegido)}</p><h2 class="grande">Descanso</h2>
      <p class="suave pequeno">Sin pesas${tocaCorrer(elegido) ? ', solo running' : ''}.</p></div></div></div>`;
  }
  const hechos = plan.ejercicios.filter((e) => registroDe(elegido).ejercicios?.[e.id]?.hecho).length;
  const series = plan.ejercicios.reduce((t, e) => t + e.series, 0);
  return `<div class="tarjeta destacada"><div class="cabecera"><div>
      <p class="etiqueta">${nombreDia(elegido)}</p><h2 class="grande">${esc(plan.nombre)}</h2>
      <p class="suave pequeno">${plan.ejercicios.length} ejercicios · ${series} series${plan.nota ? ` · ${esc(plan.nota.toLowerCase())}` : ''}</p>
    </div>${anillo(hechos, plan.ejercicios.length)}</div>
    ${plan.ejercicios.map(tarjetaEjercicio).join('')}</div>`;
}

function tarjetaRunning() {
  if (!tocaCorrer(elegido)) return '';
  const r = registroDe(elegido).running ?? {};
  const valor = (n) => (n != null ? String(Number(n)).replace('.', ',') : '');
  return `<div class="tarjeta"><div class="fila"><span class="circulo">${icono('running')}</span>
      <div class="crece"><h2>Running</h2><p class="suave pequeno">${rutina.running.minutos} min de base, variando la distancia</p></div>
      <input type="checkbox" data-correr="hecho" ${r.hecho ? 'checked' : ''} aria-label="Running hecho"></div>
    <div class="campos">
      <label>Distancia (km)<input data-correr="km" inputmode="decimal" value="${valor(r.km)}" placeholder="–"></label>
      <label>Tiempo (min)<input data-correr="min" inputmode="decimal" value="${valor(r.min)}" placeholder="${rutina.running.minutos}"></label>
    </div></div>`;
}

function tarjetaHevy() {
  return entrenosHevy().filter((w) => w.fecha === elegido).map((w) => {
    const minutos = Math.round((Date.parse(w.fin) - Date.parse(w.inicio)) / 60000);
    return `<div class="tarjeta"><div class="cabecera"><div><p class="etiqueta">Registrado en Hevy</p><h2>${esc(w.titulo)}</h2></div>
        ${minutos > 0 ? `<span class="chip">${minutos} min</span>` : ''}</div>
      <ul class="lista">${w.ejercicios.map((e) => `<li><b>${esc(e.titulo)}</b><small>${e.series.map(textoSerie).join(' · ')}</small></li>`).join('')}</ul></div>`;
  }).join('');
}

// Si un día tiene entreno de Hevy, lo apuntado a mano ese día no se vuelve a contar.
function historial() {
  const lista = [];
  const hevy = entrenosHevy();
  const conHevy = new Set(hevy.map((w) => w.fecha));
  for (const w of hevy) {
    for (const e of w.ejercicios) lista.push({ clave: `h:${e.plantilla}`, nombre: `${e.titulo} (Hevy)`, fecha: w.fecha, series: e.series.filter((s) => s.tipo !== 'warmup') });
  }
  const nombres = Object.fromEntries(Object.values(rutina.dias).flatMap((d) => d.ejercicios.map((e) => [e.id, e.nombre])));
  for (const [fecha, dia] of Object.entries(registros())) {
    if (conHevy.has(fecha)) continue;
    for (const [id, r] of Object.entries(dia.ejercicios ?? {})) {
      lista.push({ clave: `r:${id}`, nombre: nombres[id] ?? id, fecha, series: r.series.filter(Boolean) });
    }
  }
  return lista;
}

function tarjetaVolumen(lista) {
  const actual = lunesDe(new Date());
  const elementos = Array.from({ length: 6 }, (_, i) => {
    const dias = semanaDe(sumarDias(actual, (i - 5) * 7));
    const valor = toneladas(lista, dias);
    return { valor, etiqueta: corta(dias[0]), texto: `${num1(valor)} toneladas` };
  });
  if (!elementos.some((e) => e.valor)) {
    return '<div class="tarjeta"><p class="etiqueta">Volumen semanal</p><p class="suave pequeno">Aparecerá cuando apuntes kilos y repeticiones.</p></div>';
  }
  const s = elementos[semanaElegida];
  return `<div class="tarjeta"><p class="etiqueta">Volumen semanal</p><p class="cifra">${num1(s.valor)}<small> t</small></p>
    <p class="suave pequeno">${semanaElegida === 5 ? 'Esta semana' : `Semana del ${s.etiqueta}`} · kilos × repeticiones</p>
    ${columnas(elementos, semanaElegida)}</div>`;
}

function tarjetaProgresion(lista) {
  const conPeso = lista.filter((x) => x.series.some((s) => s.kg != null));
  const nombres = new Map(conPeso.map((x) => [x.clave, x.nombre]));
  if (!nombres.size) return '<div class="tarjeta"><p class="etiqueta">Progresión</p><p class="suave pequeno">Aparecerá cuando apuntes pesos o conectes Hevy.</p></div>';
  if (!nombres.has(grafica)) grafica = nombres.keys().next().value;
  const porFecha = {};
  for (const x of conPeso.filter((y) => y.clave === grafica)) {
    for (const s of x.series) {
      const mejor = porFecha[x.fecha];
      if (s.kg != null && (!mejor || s.kg > mejor.kg || (s.kg === mejor.kg && s.reps > mejor.reps))) porFecha[x.fecha] = s;
    }
  }
  const fechas = Object.keys(porFecha).sort().slice(-10);
  const i = puntoElegido != null && puntoElegido < fechas.length ? puntoElegido : fechas.length - 1;
  const s = porFecha[fechas[i]];
  const opciones = [...nombres].sort((a, b) => a[1].localeCompare(b[1], 'es'))
    .map(([clave, nombre]) => `<option value="${esc(clave)}" ${clave === grafica ? 'selected' : ''}>${esc(nombre)}</option>`).join('');
  return `<div class="tarjeta"><p class="etiqueta">Progresión</p><select data-grafica aria-label="Ejercicio">${opciones}</select>
    <p class="cifra">${num(s.kg)}<small> kg${s.reps != null ? ` × ${num(s.reps)}` : ''}</small></p>
    <p class="suave pequeno">Mejor serie · ${corta(fechas[i])}</p>
    ${fechas.length > 1
      ? linea(fechas.map((f) => ({ valor: porFecha[f].kg, etiqueta: corta(f) })), i, num)
      : '<p class="suave pequeno">Con dos días apuntados verás la línea de evolución.</p>'}</div>`;
}

function pintarHoy() {
  const hoy = iso(new Date());
  const plan = planDe(hoy);
  const hevy = entrenosHevy().filter((w) => w.fecha === hoy);
  const hechos = plan?.ejercicios.filter((e) => registroDe(hoy).ejercicios?.[e.id]?.hecho).length ?? 0;
  const chips = [];
  if (plan?.nota) chips.push(plan.nota);
  if (tocaCorrer(hoy)) chips.push(`Running ${rutina.running.minutos} min${corrio(hoy) ? ' ✓' : ''}`);
  if (hevy.length) chips.push('Registrado en Hevy ✓');

  let cuerpo = '';
  if (plan || hevy.length) {
    const { niveles } = nivelesDia(hoy);
    cuerpo = mapaCuerpo(niveles) + leyenda(Object.fromEntries(Object.entries(niveles).filter(([, v]) => v === 1)));
  }
  document.querySelector('#hoy-entreno').innerHTML = `<div class="cabecera"><div>
      <p class="etiqueta">Entrenamiento</p><h2 class="grande">${esc(plan?.nombre ?? 'Descanso')}</h2>
      ${chips.length ? `<div class="chips">${chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}
    </div>${plan ? anillo(hechos, plan.ejercicios.length) : `<span class="circulo">${icono('luna')}</span>`}</div>
    ${cuerpo}<a class="boton principal" href="#gimnasio" data-ir-hoy>Abrir gimnasio</a>`;

  const dias = semanaDe(new Date());
  const conHevy = fechasHevy();
  const km = dias.reduce((t, f) => t + (Number(registroDe(f).running?.km) || 0), 0);
  const puntos = dias.map((f, i) => {
    const hecho = hizoGimnasio(f, conHevy) || corrio(f);
    return `<li class="${hecho ? 'hecho' : ''} ${f === hoy ? 'es-hoy' : ''}" aria-label="${nombreDia(f)}${hecho ? ': entrenado' : ''}"><i>${hecho ? icono('check') : ''}</i>${LETRAS[i]}</li>`;
  }).join('');
  const resumen = document.querySelector('#hoy-semana');
  resumen.hidden = false;
  resumen.innerHTML = `<p class="etiqueta">Tu semana</p><ul class="puntos">${puntos}</ul>
    <div class="datos">
      <div><b>${dias.filter((f) => hizoGimnasio(f, conHevy)).length}<small>/${dias.filter(planDe).length}</small></b><span>días de gym</span></div>
      <div><b>${num1(km)}<small> km</small></b><span>corriendo</span></div>
      <div><b>${num1(toneladas(historial(), dias))}<small> t</small></b><span>levantadas</span></div>
    </div>`;
}

export function pintarGimnasio({ deFondo = false } = {}) {
  if (!rutina) return;
  const zona = document.querySelector('#zona-gimnasio');
  pintarHoy();
  // Un repintado no pedido (sincronización) cerraría el teclado mientras se escribe.
  if (deFondo && zona.contains(document.activeElement) && document.activeElement.matches('input[inputmode]')) return;
  const hoy = iso(new Date());
  if (hoy !== ultimoHoy) {
    if (elegido === ultimoHoy) elegido = hoy;
    ultimoHoy = hoy;
  }
  const abiertos = [...zona.querySelectorAll('details[open]')].map((d) => d.dataset.abierto);
  const lista = historial();
  zona.innerHTML = `${tiraSemana()}<div class="columna">${tarjetaRutina()}${tarjetaHevy()}${tarjetaRunning()}</div>
    <div class="columna">${tarjetaMapa()}${tarjetaVolumen(lista)}${tarjetaProgresion(lista)}</div>`;
  for (const d of zona.querySelectorAll('details')) d.open = abiertos.includes(d.dataset.abierto);
}

// Se guarda con cada pulsación y sin repintar, para no cerrar el teclado.
function alEscribir(evento) {
  const campo = evento.target;
  if (!campo.matches('input[inputmode]')) return;
  if (campo.dataset.ej) {
    const r = registroEditable(elegido, campo.dataset.ej);
    (r.series[campo.dataset.serie] ??= {})[campo.dataset.campo] = leerNumero(campo.value);
  } else {
    ((registros()[elegido] ??= {}).running ??= {})[campo.dataset.correr] = leerNumero(campo.value);
  }
  app.guardar();
}

function alCambiar(evento) {
  const campo = evento.target;
  if (campo.matches('[data-grafica]')) {
    grafica = campo.value;
    puntoElegido = null;
  } else if (campo.dataset.hecho) {
    registroEditable(elegido, campo.dataset.hecho).hecho = campo.checked;
    app.guardar();
  } else if (campo.dataset.correr === 'hecho') {
    ((registros()[elegido] ??= {}).running ??= {}).hecho = campo.checked;
    app.guardar();
  } else return;
  pintarGimnasio();
}

function alPulsar(evento) {
  const punto = evento.target.closest('[data-punto]');
  if (punto) {
    puntoElegido = Number(punto.dataset.punto);
    pintarGimnasio();
    return;
  }
  const boton = evento.target.closest('button');
  if (!boton) return;
  if (boton.dataset.dia) elegido = boton.dataset.dia;
  else if (boton.dataset.semana) elegido = iso(sumarDias(desdeIso(elegido), Number(boton.dataset.semana)));
  else if (boton.dataset.mapa) vistaMapa = boton.dataset.mapa;
  else if (boton.dataset.columna) semanaElegida = Number(boton.dataset.columna);
  else return;
  pintarGimnasio();
}

export async function iniciarGimnasio(dependencias) {
  app = dependencias;
  const zona = document.querySelector('#zona-gimnasio');
  try {
    const respuesta = await fetch('data/rutina.json');
    if (!respuesta.ok) throw new Error();
    rutina = await respuesta.json();
  } catch {
    zona.innerHTML = '<div class="tarjeta"><p>No se pudo cargar la rutina. Revisa la conexión y vuelve a abrir la app.</p></div>';
    return;
  }
  zona.addEventListener('input', alEscribir);
  zona.addEventListener('change', alCambiar);
  zona.addEventListener('click', alPulsar);
  document.querySelector('#hoy-entreno').addEventListener('click', (e) => {
    if (e.target.closest('[data-ir-hoy]')) { elegido = iso(new Date()); pintarGimnasio(); }
  });
  pintarGimnasio();
}
