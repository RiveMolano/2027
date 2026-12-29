// Las cuentas de los hábitos, sin nada de pantalla: rachas, cumplimiento y puntos.
import { iso, desdeIso, sumarDias } from './fechas.js';

export const TODOS_LOS_DIAS = [0, 1, 2, 3, 4, 5, 6];

export const diasQueToca = (habito) => (habito.dias?.length ? habito.dias : TODOS_LOS_DIAS);
export const toca = (habito, fecha) => diasQueToca(habito).includes(desdeIso(fecha).getDay());
const marcada = (marcas, fecha, id) => Boolean(marcas[fecha]?.[id]);

export function diasDelMes(mes) {
  const [anio, numero] = mes.split('-').map(Number);
  const cuantos = new Date(anio, numero, 0).getDate();
  return Array.from({ length: cuantos }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);
}

export function moverMes(mes, pasos) {
  const [anio, numero] = mes.split('-').map(Number);
  return iso(new Date(anio, numero - 1 + pasos, 1, 12)).slice(0, 7);
}

/** Desde cuándo cuenta un hábito: desde que se creó o desde su primera cruz, lo que llegue antes. */
export function inicioDe(habito, marcas) {
  return Object.keys(marcas).reduce((primero, f) => (f < primero && marcada(marcas, f, habito.id) ? f : primero), habito.desde ?? '9999');
}

export function racha(habito, marcas, hoy) {
  let actual = 0;
  let mejor = 0;
  for (let f = inicioDe(habito, marcas); f <= hoy; f = iso(sumarDias(desdeIso(f), 1))) {
    if (marcada(marcas, f, habito.id)) actual++;
    // Los días que no toca no la rompen, y hoy sin marcar tampoco: el día no ha terminado.
    else if (f !== hoy && toca(habito, f)) actual = 0;
    mejor = Math.max(mejor, actual);
  }
  return { actual, mejor };
}

/** Veces hechas y veces que tocaba en un mes, contando solo hasta hoy. */
export function cumplimiento(habito, marcas, mes, hoy) {
  const inicio = inicioDe(habito, marcas);
  let hechas = 0;
  let tocaban = 0;
  for (const f of diasDelMes(mes)) {
    if (f < inicio || f > hoy) continue;
    const hecha = marcada(marcas, f, habito.id);
    if (hecha) hechas++;
    if (toca(habito, f) && (f !== hoy || hecha)) tocaban++;
  }
  // Hacerlo un día que no tocaba compensa otro, sin pasar del 100 %.
  return { hechas: Math.min(hechas, tocaban), tocaban };
}

/** Como en el cuaderno: las cruces del día, más 1 si se apuntó el peso. */
export function puntosDia(fecha, { lista, marcas, peso }) {
  return lista.reduce((n, h) => n + (marcada(marcas, fecha, h.id) ? 1 : 0), peso[fecha] != null ? 1 : 0);
}

const media = (valores) => (valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null);

export function resumenMes(datos, mes, hoy) {
  const { lista, marcas, peso } = datos;
  const inicio = [...lista.map((h) => inicioDe(h, marcas)), ...Object.keys(peso)].sort()[0] ?? '9999';
  const dias = diasDelMes(mes).filter((f) => f >= inicio && f <= hoy && (f !== hoy || puntosDia(f, datos) > 0));
  let hechas = 0;
  let tocaban = 0;
  for (const h of lista) {
    const c = cumplimiento(h, marcas, mes, hoy);
    hechas += c.hechas;
    tocaban += c.tocaban;
  }
  return {
    puntos: media(dias.map((f) => puntosDia(f, datos))),
    habitos: tocaban ? hechas / tocaban : null,
    peso: media(diasDelMes(mes).filter((f) => peso[f] != null).map((f) => peso[f])),
  };
}

export const avanceMeta = (meta) => Math.min(1, (meta.hecho || 0) / Math.max(1, meta.total || 1));
export const avanceMetas = (metas = []) => media(metas.map(avanceMeta));
