import { iso, desdeIso, sumarDias, lunesDe } from './fechas.js';
import { mapaCuerpo, NOMBRES } from './cuerpo.js';

const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2 });
const corta = (f) => desdeIso(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const leerNumero = (texto) => {
  const n = Number(String(texto).trim().replace(',', '.'));
  return String(texto).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
};

let app;
let rutina;
let elegido = iso(new Date());
let vistaMapa = 'dia';
let grafica = '';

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

function tarjetaMapa() {
  let cuerpo;
  let pie;
  if (vistaMapa === 'dia') {
    const { niveles, origen } = nivelesDia(elegido);
    cuerpo = mapaCuerpo(niveles);
    const principales = Object.keys(niveles).filter((m) => niveles[m] === 1).map((m) => NOMBRES[m] ?? m);
    pie = principales.length ? `${origen}: ${principales.join(', ')}.` : 'Día sin trabajo de fuerza.';
  } else {
    const { niveles, total } = nivelesSemana(elegido);
    cuerpo = mapaCuerpo(niveles);
    const lista = Object.entries(total).sort((a, b) => b[1] - a[1]).map(([m, v]) => `${NOMBRES[m] ?? m} ${num(v)}`);
    pie = lista.length ? `Series esta semana: ${lista.join(' · ')}.` : 'Aún no hay ejercicios hechos esta semana.';
  }
  const boton = (valor, texto) => `<button type="button" data-mapa="${valor}" aria-pressed="${vistaMapa === valor}">${texto}</button>`;
  return `<div class="tarjeta"><div class="cabecera"><h2>Músculos</h2><div class="selector">${boton('dia', 'Día')}${boton('semana', 'Semana')}</div></div>
    ${cuerpo}<p class="suave pequeno">${esc(pie)}</p></div>`;
}

function tarjetaSemana() {
  const lunes = lunesDe(desdeIso(elegido));
  const dias = LETRAS.map((letra, i) => {
    const fecha = sumarDias(lunes, i);
    const f = iso(fecha);
    const plan = planDe(f);
    return `<button type="button" data-dia="${f}" aria-pressed="${f === elegido}" class="${f === iso(new Date()) ? 'es-hoy' : ''}">
      <span>${letra}</span><b>${fecha.getDate()}</b><small>${esc(plan?.nombre ?? (tocaCorrer(f) ? 'Correr' : 'Libre'))}</small></button>`;
  }).join('');
  return `<div class="tarjeta"><div class="cabecera">
    <button type="button" class="flecha" data-semana="-7" aria-label="Semana anterior">‹</button>
    <h2>Semana del ${corta(iso(lunes))}</h2>
    <button type="button" class="flecha" data-semana="7" aria-label="Semana siguiente">›</button></div>
    <div class="semana">${dias}</div></div>`;
}

function tarjetaEjercicio(e) {
  const r = registroDe(elegido).ejercicios?.[e.id];
  const previa = anterior(e.id, elegido);
  const filas = Array.from({ length: e.series }, (_, i) => {
    const s = r?.series[i];
    const p = previa?.series[i];
    const campo = (tipo, etiqueta) => `<input data-ej="${e.id}" data-serie="${i}" data-campo="${tipo}" inputmode="decimal"
      value="${s?.[tipo] != null ? num(s[tipo]).replace(/\./g, '') : ''}" placeholder="${p?.[tipo] != null ? num(p[tipo]).replace(/\./g, '') : etiqueta}"
      aria-label="${etiqueta} de la serie ${i + 1} de ${esc(e.nombre)}">`;
    return `<div class="serie"><span>${i + 1}</span>${campo('kg', 'kg')}${campo('reps', 'reps')}</div>`;
  }).join('');
  return `<div class="ejercicio">
    <input type="checkbox" data-hecho="${e.id}" ${r?.hecho ? 'checked' : ''} aria-label="Hecho: ${esc(e.nombre)}">
    <details data-abierto="${e.id}"><summary><b>${esc(e.nombre)}</b><span class="suave">${e.series}×${esc(e.reps)}${previa ? ` · ${corta(previa.fecha)}: ${previa.series.map(textoSerie).join(', ')}` : ''}</span></summary>
    <div class="series">${filas}</div></details></div>`;
}

function tarjetaRutina() {
  const plan = planDe(elegido);
  const titulo = desdeIso(elegido).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' });
  if (!plan) return `<div class="tarjeta"><h2 class="mayuscula">${titulo} · Descanso de gimnasio</h2></div>`;
  return `<div class="tarjeta"><h2 class="mayuscula">${titulo} · <span class="acento">${esc(plan.nombre)}</span></h2>
    ${plan.nota ? `<p class="suave">${esc(plan.nota)}</p>` : ''}
    <p class="suave pequeno">Toca un ejercicio para apuntar kg y repeticiones.</p>
    ${plan.ejercicios.map(tarjetaEjercicio).join('')}</div>`;
}

function tarjetaRunning() {
  if (!tocaCorrer(elegido)) return '';
  const r = registroDe(elegido).running ?? {};
  return `<div class="tarjeta"><h2>Running</h2><p class="suave">${rutina.running.minutos} minutos de base, variando la distancia.</p>
    <label class="linea"><input type="checkbox" data-correr="hecho" ${r.hecho ? 'checked' : ''}> Hecho</label>
    <div class="campos">
      <label>Distancia (km)<input data-correr="km" inputmode="decimal" value="${r.km != null ? String(Number(r.km)).replace('.', ',') : ''}"></label>
      <label>Tiempo (min)<input data-correr="min" inputmode="decimal" value="${r.min != null ? String(Number(r.min)).replace('.', ',') : ''}" placeholder="${rutina.running.minutos}"></label>
    </div></div>`;
}

function tarjetaHevy() {
  return entrenosHevy().filter((w) => w.fecha === elegido).map((w) => {
    const minutos = Math.round((Date.parse(w.fin) - Date.parse(w.inicio)) / 60000);
    return `<div class="tarjeta"><h2>Hevy · ${esc(w.titulo)}</h2>${minutos > 0 ? `<p class="suave">${minutos} min</p>` : ''}
      ${w.ejercicios.map((e) => `<p><b>${esc(e.titulo)}</b><br><span class="suave">${e.series.map(textoSerie).join(' · ')}</span></p>`).join('')}</div>`;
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

function barras(valores, etiquetas, textos) {
  const maximo = Math.max(...valores, 1);
  return `<div class="barras">${valores.map((v, i) => `<div><small>${v ? textos[i] : ''}</small>
    <i style="height:${Math.round((v / maximo) * 90)}px"></i><span>${etiquetas[i]}</span></div>`).join('')}</div>`;
}

function tarjetaVolumen(lista) {
  const actual = lunesDe(new Date());
  const semanas = Array.from({ length: 6 }, (_, i) => sumarDias(actual, (i - 5) * 7));
  const kilos = semanas.map((lunes) => {
    const desde = iso(lunes);
    const hasta = iso(sumarDias(lunes, 6));
    return lista.filter((x) => x.fecha >= desde && x.fecha <= hasta)
      .flatMap((x) => x.series).reduce((t, s) => t + (s.kg ?? 0) * (s.reps ?? 0), 0);
  });
  return `<div class="tarjeta"><h2>Volumen semanal</h2><p class="suave pequeno">Kilos × repeticiones, en toneladas.</p>
    ${barras(kilos, semanas.map((s) => corta(iso(s))), kilos.map((k) => `${num(k / 1000)} t`))}</div>`;
}

function tarjetaProgresion(lista) {
  const conPeso = lista.filter((x) => x.series.some((s) => s.kg != null));
  const nombres = new Map(conPeso.map((x) => [x.clave, x.nombre]));
  if (!nombres.size) return '<div class="tarjeta"><h2>Progresión</h2><p class="suave">Aparecerá cuando apuntes pesos o conectes Hevy.</p></div>';
  if (!nombres.has(grafica)) grafica = nombres.keys().next().value;
  const porFecha = {};
  for (const x of conPeso.filter((y) => y.clave === grafica)) {
    for (const s of x.series) {
      const mejor = porFecha[x.fecha];
      if (s.kg != null && (!mejor || s.kg > mejor.kg || (s.kg === mejor.kg && s.reps > mejor.reps))) porFecha[x.fecha] = s;
    }
  }
  const fechas = Object.keys(porFecha).sort().slice(-8);
  const opciones = [...nombres].sort((a, b) => a[1].localeCompare(b[1], 'es'))
    .map(([clave, nombre]) => `<option value="${esc(clave)}" ${clave === grafica ? 'selected' : ''}>${esc(nombre)}</option>`).join('');
  return `<div class="tarjeta"><h2>Progresión</h2><select data-grafica aria-label="Ejercicio">${opciones}</select>
    <p class="suave pequeno">Mejor serie de cada día (kg).</p>
    ${barras(fechas.map((f) => porFecha[f].kg), fechas.map(corta), fechas.map((f) => num(porFecha[f].kg)))}
    <p class="suave pequeno">Última: ${textoSerie(porFecha[fechas.at(-1)])}</p></div>`;
}

function pintarHoy() {
  const hoy = iso(new Date());
  const plan = planDe(hoy);
  const r = registroDe(hoy);
  const hechos = plan?.ejercicios.filter((e) => r.ejercicios?.[e.id]?.hecho).length ?? 0;
  const hevy = entrenosHevy().filter((w) => w.fecha === hoy);
  const lineas = [];
  if (plan) lineas.push(`${hechos} de ${plan.ejercicios.length} ejercicios marcados`);
  if (hevy.length) lineas.push(`Registrado en Hevy: ${hevy.map((w) => w.titulo).join(', ')}`);
  if (tocaCorrer(hoy)) lineas.push(`Running ${rutina.running.minutos} min${r.running?.hecho ? ' ✓' : ''}`);
  document.querySelector('#hoy-entreno').innerHTML = `<h2>Entrenamiento · <span class="acento">${esc(plan?.nombre ?? 'Descanso')}</span></h2>
    ${lineas.map((l) => `<p>${esc(l)}</p>`).join('')}${plan ? mapaCuerpo(nivelesDia(hoy).niveles) : ''}
    <a class="boton" href="#gimnasio" data-ir-hoy>Abrir gimnasio</a>`;
}

export function pintarGimnasio({ deFondo = false } = {}) {
  if (!rutina) return;
  const zona = document.querySelector('#gimnasio');
  pintarHoy();
  // Un repintado no pedido (sincronización) cerraría el teclado mientras se escribe.
  if (deFondo && zona.contains(document.activeElement) && document.activeElement.matches('input[inputmode]')) return;
  const abiertos = [...zona.querySelectorAll('details[open]')].map((d) => d.dataset.abierto);
  const lista = historial();
  zona.innerHTML = tarjetaSemana() + tarjetaRutina() + tarjetaHevy() + tarjetaRunning() + tarjetaMapa() + tarjetaVolumen(lista) + tarjetaProgresion(lista);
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
  const boton = evento.target.closest('button');
  if (!boton) return;
  if (boton.dataset.dia) elegido = boton.dataset.dia;
  else if (boton.dataset.semana) elegido = iso(sumarDias(desdeIso(elegido), Number(boton.dataset.semana)));
  else if (boton.dataset.mapa) vistaMapa = boton.dataset.mapa;
  else return;
  pintarGimnasio();
}

export async function iniciarGimnasio(dependencias) {
  app = dependencias;
  const zona = document.querySelector('#gimnasio');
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
