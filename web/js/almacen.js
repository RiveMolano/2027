// Todo lo personal vive aquí, en el almacenamiento del propio móvil.
const CLAVE = 'mi2027';
const APP = 'organizador-2027';
const VERSION = 1;

const vacio = () => ({ ajustes: { tema: 'auto', objetivos: {} } });

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

// El running que antes se apuntaba en Gimnasio pasa a ser una actividad de Cardio.
// Se hace al leer, así que también vale para las copias antiguas que se importen.
function pasarRunning(datos) {
  const registros = datos.gimnasio?.registros;
  if (!esObjeto(registros)) return;
  for (const [fecha, dia] of Object.entries(registros)) {
    const r = dia?.running;
    if (!r) continue;
    if (r.hecho || r.km != null || r.min != null) {
      ((datos.cardio ??= {}).actividades ??= {})[`r-${fecha}`] = { fecha, tipo: 'correr', min: r.min ?? null, km: r.km ?? null };
    }
    delete dia.running;
  }
}

function completar(datos) {
  pasarRunning(datos);
  const base = vacio();
  const ajustes = esObjeto(datos.ajustes) ? datos.ajustes : {};
  return {
    ...base,
    ...datos,
    ajustes: {
      ...base.ajustes,
      ...ajustes,
      objetivos: esObjeto(ajustes.objetivos) ? ajustes.objetivos : {},
    },
  };
}

export function leer() {
  const texto = localStorage.getItem(CLAVE);
  if (!texto) return vacio();
  try {
    return completar(JSON.parse(texto));
  } catch {
    // Se aparta lo ilegible para no sobrescribirlo sin querer.
    localStorage.setItem(`${CLAVE}-ilegible`, texto);
    return vacio();
  }
}

export function guardar(datos) {
  localStorage.setItem(CLAVE, JSON.stringify(datos));
}

export function crearCopia() {
  return JSON.stringify({ app: APP, version: VERSION, fecha: new Date().toISOString(), datos: leer() }, null, 2);
}

export function leerCopia(texto) {
  let copia;
  try {
    copia = JSON.parse(texto);
  } catch {
    throw new Error('El archivo no es una copia válida.');
  }
  if (copia?.app !== APP || !esObjeto(copia.datos)) throw new Error('El archivo no es una copia de esta app.');
  if (copia.version > VERSION) throw new Error('La copia es de una versión más nueva. Actualiza la app.');
  return completar(copia.datos);
}
