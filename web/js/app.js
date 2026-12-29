import { leer, guardar, crearCopia, leerCopia } from './almacen.js';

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
  scrollTo(0, 0);
}

function aplicarTema() {
  document.documentElement.dataset.tema = datos.ajustes.tema;
  const fondo = getComputedStyle(document.documentElement).getPropertyValue('--fondo').trim();
  $('meta[name="theme-color"]').content = fondo;
}

function pintarAjustes() {
  for (const campo of formulario.querySelectorAll('input')) campo.value = datos.ajustes.objetivos[campo.name] ?? '';
  $('#tema').value = datos.ajustes.tema;
  $('#ultima-copia').textContent = datos.ajustes.ultimaCopia
    ? `Última copia: ${new Date(datos.ajustes.ultimaCopia).toLocaleDateString('es-ES')}`
    : 'Todavía no has guardado ninguna copia.';
}

function pintarFecha() {
  $('#fecha').textContent = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const objetivos = {};
  for (const campo of formulario.querySelectorAll('input')) {
    if (campo.value !== '') objetivos[campo.name] = Number(campo.value);
  }
  datos.ajustes.objetivos = objetivos;
  guardar(datos);
  avisar('Objetivos guardados.');
});

$('#tema').addEventListener('change', (evento) => {
  datos.ajustes.tema = evento.target.value;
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
    avisar('Copia importada.');
  } catch (error) {
    avisar(error.message);
  }
});

addEventListener('hashchange', mostrarPantalla);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pintarFecha(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);

mostrarPantalla();
aplicarTema();
pintarAjustes();
pintarFecha();

const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('#aviso-instalar').hidden = !esIOS || instalada;

// Pide al sistema que no borre los datos para liberar espacio.
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');
