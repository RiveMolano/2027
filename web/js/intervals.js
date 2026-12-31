// Datos de Garmin leídos a través de intervals.icu: Garmin no deja que una web los lea directamente.
// Solo se hacen peticiones de lectura.
import { iso, sumarDias } from './fechas.js';

const BASE = 'https://intervals.icu/api/v1/athlete/0';
// La clave va aparte de los datos para que nunca acabe dentro de una copia exportada.
const CLAVE_API = 'mi2027-intervals-clave';

export const leerClave = () => localStorage.getItem(CLAVE_API) ?? '';
export const guardarClave = (clave) => localStorage.setItem(CLAVE_API, clave);
export const borrarClave = () => localStorage.removeItem(CLAVE_API);

const TIPOS = {
  Run: 'correr', TrailRun: 'correr', VirtualRun: 'correr',
  Soccer: 'futbol', Padel: 'padel',
  Ride: 'bici', VirtualRide: 'bici', GravelRide: 'bici', MountainBikeRide: 'bici', EBikeRide: 'bici', EMountainBikeRide: 'bici', TrackRide: 'bici', Cyclocross: 'bici',
  Walk: 'caminar', Hike: 'caminar',
  Swim: 'natacion', OpenWaterSwim: 'natacion',
};
const OTROS = {
  Tennis: 'Tenis', Badminton: 'Bádminton', Squash: 'Squash', Pickleball: 'Pickleball', TableTennis: 'Tenis de mesa',
  Elliptical: 'Elíptica', Rowing: 'Remo', VirtualRow: 'Remo', StairStepper: 'Escaladora',
  HighIntensityIntervalTraining: 'HIIT', Crossfit: 'CrossFit', RockClimbing: 'Escalada',
  AlpineSki: 'Esquí', Snowboard: 'Snowboard', Surfing: 'Surf', InlineSkate: 'Patines',
};
// Esto no es cardio: las pesas van en Gimnasio.
const FUERA = new Set(['WeightTraining', 'Yoga', 'Pilates']);

async function pedir(ruta, parametros, clave) {
  let cabecera;
  try {
    cabecera = `Basic ${btoa(`API_KEY:${clave}`)}`;
  } catch {
    throw new Error('La clave tiene caracteres raros. Cópiala de nuevo.');
  }
  let respuesta;
  try {
    respuesta = await fetch(`${BASE}/${ruta}?${new URLSearchParams(parametros)}`, { headers: { Authorization: cabecera }, signal: AbortSignal.timeout(20000) });
  } catch {
    throw new Error('No se pudo conectar con intervals.icu. Revisa la conexión.');
  }
  if (respuesta.status === 401 || respuesta.status === 403) throw new Error('intervals.icu no acepta la clave. Cópiala de nuevo.');
  if (!respuesta.ok) throw new Error(`intervals.icu ha respondido con un error (${respuesta.status}).`);
  return respuesta.json();
}

const resumir = (a) => ({
  fecha: a.start_date_local.slice(0, 10),
  hora: a.start_date_local.slice(11, 16),
  tipo: TIPOS[a.type] ?? 'otro',
  nombre: TIPOS[a.type] ? undefined : OTROS[a.type] ?? a.name ?? 'Otro',
  min: a.moving_time ? Math.round(a.moving_time / 60) : null,
  km: a.distance ? Math.round(a.distance / 10) / 100 : null,
  pulso: a.average_heartrate ?? null,
  pulsoMax: a.max_heartrate ?? null,
  desnivel: a.total_elevation_gain != null ? Math.round(a.total_elevation_gain) : null,
  kcal: a.calories ?? null,
});

const resumirDia = (d) => ({
  pasos: d.steps ?? null, sueno: d.sleepSecs ?? null, nota: d.sleepScore ?? null,
  pulso: d.restingHR ?? null, vfc: d.hrv ?? null, vo2: d.vo2max ?? null,
});

/** Devuelve el estado de Garmin actualizado sin modificar el anterior (si algo falla, no cambia nada). */
export async function sincronizar(previo, clave) {
  const inicio = new Date();
  // Siempre seis meses: el historial puede llegar a intervals.icu después de la primera vez. Son pocos datos.
  const desde = iso(sumarDias(inicio, -180));
  const [lista, registros] = await Promise.all([
    pedir('activities', { oldest: desde, fields: 'id,type,name,start_date_local,distance,moving_time,average_heartrate,max_heartrate,total_elevation_gain,calories' }, clave),
    pedir('wellness', { oldest: desde, newest: iso(inicio), fields: 'id,steps,restingHR,sleepSecs,sleepScore,hrv,vo2max' }, clave),
  ]);

  const actividades = Object.fromEntries(Object.entries(previo?.actividades ?? {}).filter(([, a]) => a.fecha < desde));
  for (const a of lista) {
    if (a.type && a.start_date_local && !FUERA.has(a.type)) actividades[`g${a.id}`] = resumir(a);
  }
  const diario = Object.fromEntries(Object.entries(previo?.diario ?? {}).filter(([fecha]) => fecha < desde));
  for (const d of registros) {
    const dia = resumirDia(d);
    if (Object.values(dia).some((v) => v > 0)) diario[d.id] = dia;
  }
  return { actividades, diario, ultimaSync: inicio.toISOString() };
}
