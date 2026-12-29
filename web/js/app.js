import { leer, guardar, crearCopia, leerCopia } from './almacen.js';

import { iniciarGimnasio, pintarGimnasio } from './gimnasio.js';
import { iniciarDieta, pintarDieta } from './dieta.js';
import { iniciarHabitos, pintarHabitos } from './habitos.js';
import { leerClave, guardarClave, borrarClave, sincronizar } from './hevy.js';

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

let sincronizando = false;

function pintarHevy() {
  const conectado = leerClave() !== '';
  const hevy = datos.hevy;
  $('#hevy-sync').hidden = $('#hevy-quitar').hidden = !conectado;
  $('#hevy-sync').disabled = sincronizando;
  $('#hevy-estado').textContent = sincronizando
    ? 'Sincronizando…'
    : hevy?.ultimaSync
      ? `${Object.keys(hevy.entrenos).length} entrenos. Última sincronización: ${new Date(hevy.ultimaSync).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}.`
      : conectado ? 'Clave guardada, aún sin sincronizar.' : 'Tus entrenos de Hevy aparecerán en Gimnasio.';
}

async function actualizarHevy({ silencioso = false } = {}) {
  const clave = leerClave();
  if (!clave || sincronizando) return;
  sincronizando = true;
  pintarHevy();
  const origen = datos;
  try {
    const hevy = await sincronizar(origen.hevy, clave);
    // Si mientras tanto se importó una copia o se cambió la clave, se descarta.
    if (origen === datos && clave === leerClave()) {
      datos.hevy = hevy;
      guardar(datos);
      pintarGimnasio({ deFondo: true });
      if (!silencioso) avisar('Hevy sincronizado.');
    }
  } catch (error) {
    if (!silencioso) avisar(error.name === 'QuotaExceededError' ? 'No queda espacio para guardar los entrenos.' : error.message);
  } finally {
    sincronizando = false;
    pintarHevy();
  }
}

$('#form-hevy').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const campo = evento.target.elements.clave;
  if (!campo.value.trim()) return;
  guardarClave(campo.value.trim());
  campo.value = '';
  // Puede ser otra cuenta: se vuelve a descargar todo.
  delete datos.hevy;
  guardar(datos);
  pintarGimnasio();
  actualizarHevy();
});

$('#hevy-sync').addEventListener('click', () => actualizarHevy());

$('#hevy-quitar').addEventListener('click', () => {
  if (!confirm('Se borrarán la clave y los entrenos descargados de este móvil. En Hevy no se borra nada.')) return;
  borrarClave();
  delete datos.hevy;
  guardar(datos);
  pintarGimnasio();
  pintarHevy();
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
    pintarHevy();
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
  pintarDieta();
  pintarHabitos({ deFondo: true });
  // Al volver de Hevy se traen los entrenos nuevos.
  actualizarHevy({ silencioso: true });
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);

mostrarPantalla();
aplicarTema();
pintarAjustes();
pintarHevy();
iniciarDieta({ datos: () => datos, guardar: () => guardar(datos) });
iniciarHabitos({ datos: () => datos, guardar: () => guardar(datos) });
iniciarGimnasio({ datos: () => datos, guardar: () => guardar(datos) }).then(() => actualizarHevy({ silencioso: true }));

const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('#aviso-instalar').hidden = !esIOS || instalada;

// Pide al sistema que no borre los datos para liberar espacio.
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');
