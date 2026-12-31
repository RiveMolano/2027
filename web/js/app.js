import { leer, guardar, crearCopia, leerCopia } from './almacen.js';

import { iniciarGimnasio, pintarGimnasio } from './gimnasio.js';
import { iniciarCardio, pintarCardio } from './cardio.js';
import { iniciarDieta, pintarDieta } from './dieta.js';
import { iniciarHabitos, pintarHabitos } from './habitos.js';
import * as apiHevy from './hevy.js';
import * as apiGarmin from './intervals.js';

const $ = (selector) => document.querySelector(selector);
const pantallas = [...document.querySelectorAll('[data-pantalla]')];
const formulario = $('#form-objetivos');
let datos = leer();
let temporizador;

function avisar(texto) {
  clearTimeout(temporizador);
  $('#mensaje').textContent = texto;
  temporizador = setTimeout(() => { $('#mensaje').textContent = ''; }, 4000);
}

function mostrarPantalla() {
  const nombre = location.hash.slice(1);
  const actual = pantallas.find((p) => p.dataset.pantalla === nombre) ?? pantallas[0];
  for (const p of pantallas) p.hidden = p !== actual;
  $('#titulo').textContent = actual.dataset.titulo;
  for (const enlace of document.querySelectorAll('nav a')) {
    if (enlace.hash === `#${actual.dataset.pantalla}`) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }
  pintarAntetitulo();
  scrollTo(0, 0);
}

function aplicarTema() {
  document.documentElement.dataset.tema = datos.ajustes.tema;
  const fondo = getComputedStyle(document.documentElement).getPropertyValue('--fondo').trim();
  $('meta[name="theme-color"]').content = fondo;
  for (const boton of document.querySelectorAll('[data-tema-valor]')) {
    boton.setAttribute('aria-pressed', boton.dataset.temaValor === datos.ajustes.tema);
  }
}

function pintarAjustes() {
  for (const campo of formulario.querySelectorAll('input')) campo.value = datos.ajustes.objetivos[campo.name] ?? '';
  $('#ultima-copia').textContent = datos.ajustes.ultimaCopia
    ? `Última copia: ${new Date(datos.ajustes.ultimaCopia).toLocaleDateString('es-ES')}`
    : 'Todavía no has guardado ninguna copia.';
}

// Encima del título: la fecha en Hoy y un rótulo en las demás pantallas.
function pintarAntetitulo() {
  const actual = pantallas.find((p) => !p.hidden);
  $('#antetitulo').textContent = actual.dataset.antetitulo
    ?? new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}

const cuantos = (lista, uno, varios) => {
  const n = Object.keys(lista).length;
  return `${n} ${n === 1 ? uno : varios}`;
};

// Hevy y Garmin funcionan igual: una clave que solo está en este móvil y lo descargado en datos[nombre].
function conexion({ nombre, api, marca, contar, sinConectar, sinEspacio, avisoQuitar, repintar, cada = 0 }) {
  let sincronizando = false;
  const parte = (sufijo) => $(`#${nombre}-${sufijo}`);

  function pintar() {
    const conectado = api.leerClave() !== '';
    const previo = datos[nombre];
    parte('sync').hidden = parte('quitar').hidden = !conectado;
    parte('sync').disabled = sincronizando;
    parte('estado').textContent = sincronizando
      ? 'Sincronizando…'
      : previo?.ultimaSync
        ? `${contar(previo)}. Última sincronización: ${new Date(previo.ultimaSync).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}.`
        : conectado ? 'Clave guardada, aún sin sincronizar.' : sinConectar;
  }

  async function actualizar({ silencioso = false } = {}) {
    const clave = api.leerClave();
    if (!clave || sincronizando) return;
    // Las sincronizaciones automáticas no se repiten si la anterior es de hace muy poco.
    if (silencioso && Date.now() - Date.parse(datos[nombre]?.ultimaSync) < cada) return;
    sincronizando = true;
    pintar();
    const origen = datos;
    try {
      const nuevo = await api.sincronizar(origen[nombre], clave);
      // Si mientras tanto se importó una copia o se cambió la clave, se descarta.
      if (origen === datos && clave === api.leerClave()) {
        datos[nombre] = nuevo;
        guardar(datos);
        repintar({ deFondo: true });
        if (!silencioso) avisar(`${marca} sincronizado.`);
      }
    } catch (error) {
      if (!silencioso) avisar(error.name === 'QuotaExceededError' ? sinEspacio : error.message);
    } finally {
      sincronizando = false;
      pintar();
    }
  }

  $(`#form-${nombre}`).addEventListener('submit', (evento) => {
    evento.preventDefault();
    const campo = evento.target.elements.clave;
    if (!campo.value.trim()) return;
    api.guardarClave(campo.value.trim());
    campo.value = '';
    // Puede ser otra cuenta: se vuelve a descargar todo.
    delete datos[nombre];
    guardar(datos);
    repintar();
    actualizar();
  });

  parte('sync').addEventListener('click', () => actualizar());

  parte('quitar').addEventListener('click', () => {
    if (!confirm(avisoQuitar)) return;
    api.borrarClave();
    delete datos[nombre];
    guardar(datos);
    repintar();
    pintar();
  });

  return { pintar, actualizar };
}

const hevy = conexion({
  nombre: 'hevy',
  api: apiHevy,
  marca: 'Hevy',
  contar: (h) => cuantos(h.entrenos, 'entreno', 'entrenos'),
  sinConectar: 'Tus entrenos de Hevy aparecerán en Gimnasio.',
  sinEspacio: 'No queda espacio para guardar los entrenos.',
  avisoQuitar: 'Se borrarán la clave y los entrenos descargados de este móvil. En Hevy no se borra nada.',
  repintar: (opciones) => pintarGimnasio(opciones),
});

const garmin = conexion({
  nombre: 'garmin',
  api: apiGarmin,
  marca: 'Garmin',
  cada: 5 * 60000,
  contar: (g) => `${cuantos(g.actividades, 'actividad', 'actividades')} y ${cuantos(g.diario, 'día', 'días')} de datos`,
  sinConectar: 'Tus pasos, sueño y actividades de Garmin aparecerán en Cardio.',
  sinEspacio: 'No queda espacio para guardar los datos de Garmin.',
  avisoQuitar: 'Se borrarán la clave y los datos de Garmin descargados en este móvil. En Garmin y en intervals.icu no se borra nada.',
  repintar: (opciones) => { pintarCardio(opciones); pintarGimnasio(opciones); },
});

formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const objetivos = {};
  for (const campo of formulario.querySelectorAll('input')) {
    if (campo.value !== '') objetivos[campo.name] = Number(campo.value);
  }
  datos.ajustes.objetivos = objetivos;
  guardar(datos);
  pintarDieta();
  avisar('Objetivos guardados.');
});

$('#tema').addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-tema-valor]');
  if (!boton) return;
  datos.ajustes.tema = boton.dataset.temaValor;
  guardar(datos);
  aplicarTema();
});

$('#exportar').addEventListener('click', async () => {
  const nombre = `copia-2027-${new Date().toLocaleDateString('sv-SE')}.json`;
  const archivo = new File([crearCopia()], nombre, { type: 'application/json' });
  // En el iPhone, el menú Compartir permite "Guardar en Archivos".
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo] });
    } catch (error) {
      if (error.name !== 'AbortError') avisar('No se pudo exportar la copia.');
      return;
    }
  } else {
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
  }
  datos.ajustes.ultimaCopia = new Date().toISOString();
  guardar(datos);
  pintarAjustes();
});

$('#importar').addEventListener('click', () => $('#archivo').click());

$('#archivo').addEventListener('change', async (evento) => {
  const [archivo] = evento.target.files;
  evento.target.value = '';
  if (!archivo) return;
  try {
    const nuevos = leerCopia(await archivo.text());
    if (!confirm('Se sustituirán todos los datos de este móvil por los de la copia. ¿Continuar?')) return;
    guardar(nuevos);
    datos = nuevos;
    aplicarTema();
    pintarAjustes();
    hevy.pintar();
    garmin.pintar();
    pintarCardio();
    pintarGimnasio();
    pintarDieta();
    pintarHabitos();
    avisar('Copia importada.');
  } catch (error) {
    avisar(error.message);
  }
});

addEventListener('hashchange', mostrarPantalla);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  pintarAntetitulo();
  pintarGimnasio({ deFondo: true });
  pintarCardio({ deFondo: true });
  pintarDieta();
  pintarHabitos({ deFondo: true });
  // Al volver de Hevy o de Garmin se trae lo nuevo.
  hevy.actualizar({ silencioso: true });
  garmin.actualizar({ silencioso: true });
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);

mostrarPantalla();
aplicarTema();
pintarAjustes();
hevy.pintar();
garmin.pintar();
iniciarDieta({ datos: () => datos, guardar: () => guardar(datos) });
iniciarHabitos({ datos: () => datos, guardar: () => guardar(datos) });
iniciarGimnasio({ datos: () => datos, guardar: () => guardar(datos) }).then(() => hevy.actualizar({ silencioso: true }));
iniciarCardio({ datos: () => datos, guardar: () => guardar(datos), avisar, alCambiar: () => pintarGimnasio(), sincronizar: () => garmin.actualizar() }).then(() => garmin.actualizar({ silencioso: true }));

const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('#aviso-instalar').hidden = !esIOS || instalada;

// Pide al sistema que no borre los datos para liberar espacio.
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');
