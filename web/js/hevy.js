// Lectura de entrenos desde la API de Hevy. Solo se hacen peticiones de lectura.
const BASE = 'https://api.hevyapp.com/v1';
// La clave va aparte de los datos para que nunca acabe dentro de una copia exportada.
const CLAVE_API = 'mi2027-hevy-clave';

export const leerClave = () => localStorage.getItem(CLAVE_API) ?? '';
export const guardarClave = (clave) => localStorage.setItem(CLAVE_API, clave);
export const borrarClave = () => localStorage.removeItem(CLAVE_API);

async function pedir(ruta, parametros, clave) {
  const url = `${BASE}/${ruta}?${new URLSearchParams(parametros)}`;
  let respuesta;
  try {
    respuesta = await fetch(url, { headers: { 'api-key': clave }, signal: AbortSignal.timeout(20000) });
  } catch {
    throw new Error('No se pudo conectar con Hevy. Revisa la conexión.');
  }
  if (respuesta.status === 401 || respuesta.status === 403) throw new Error('Hevy no acepta la clave. Cópiala de nuevo (requiere Hevy Pro).');
  if (!respuesta.ok) throw new Error(`Hevy ha respondido con un error (${respuesta.status}).`);
  return respuesta.json();
}

async function todas(ruta, campo, parametros, clave) {
  const elementos = [];
  let paginas = 1;
  for (let pagina = 1; pagina <= paginas; pagina++) {
    const datos = await pedir(ruta, { ...parametros, page: pagina }, clave);
    elementos.push(...(datos[campo] ?? []));
    paginas = datos.page_count ?? 1;
  }
  return elementos;
}

const resumir = (w) => ({
  titulo: w.title,
  inicio: w.start_time,
  fin: w.end_time,
  ejercicios: (w.exercises ?? []).map((e) => ({
    titulo: e.title,
    plantilla: e.exercise_template_id,
    series: (e.sets ?? []).map((s) => ({ tipo: s.type, kg: s.weight_kg, reps: s.reps, metros: s.distance_meters, segundos: s.duration_seconds })),
  })),
});

/** Devuelve el estado de Hevy actualizado sin modificar el anterior (si algo falla, no cambia nada). */
export async function sincronizar(previo, clave) {
  const inicio = new Date();
  const entrenos = { ...(previo?.entrenos ?? {}) };
  const plantillas = { ...(previo?.plantillas ?? {}) };

  if (previo?.ultimaSync) {
    // Un día de margen: repetir un cambio no duplica nada.
    const desde = new Date(Date.parse(previo.ultimaSync) - 86400000).toISOString();
    const eventos = await todas('workouts/events', 'events', { pageSize: 10, since: desde }, clave);
    // Llegan del más nuevo al más antiguo: se aplican al revés.
    for (const evento of eventos.reverse()) {
      if (evento.type === 'deleted') delete entrenos[evento.id];
      else {
        const w = evento.workout ?? evento;
        entrenos[w.id] = resumir(w);
      }
    }
  } else {
    for (const w of await todas('workouts', 'workouts', { pageSize: 10 }, clave)) entrenos[w.id] = resumir(w);
  }

  const faltan = Object.values(entrenos).some((w) => w.ejercicios.some((e) => !plantillas[e.plantilla]));
  if (faltan) {
    for (const p of await todas('exercise_templates', 'exercise_templates', { pageSize: 100 }, clave)) {
      plantillas[p.id] = { principal: p.primary_muscle_group, secundarios: p.secondary_muscle_groups ?? [] };
    }
    // Un ejercicio que ya no exista no debe obligar a descargar la lista cada vez.
    for (const w of Object.values(entrenos)) {
      for (const e of w.ejercicios) plantillas[e.plantilla] ??= { principal: 'other', secundarios: [] };
    }
  }
  return { entrenos, plantillas, ultimaSync: inicio.toISOString() };
}
