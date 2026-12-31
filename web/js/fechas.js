export const iso = (fecha) => fecha.toLocaleDateString('sv-SE');
export const desdeIso = (texto) => new Date(`${texto}T12:00:00`);
export function sumarDias(fecha, dias) {
  const nueva = new Date(fecha);
  nueva.setDate(nueva.getDate() + dias);
  return nueva;
}
export const lunesDe = (fecha) => sumarDias(fecha, -((fecha.getDay() + 6) % 7));
export const semanaDe = (fecha) => {
  const lunes = lunesDe(fecha);
  return Array.from({ length: 7 }, (_, i) => iso(sumarDias(lunes, i)));
};

/** Los tramos de una gráfica, del más antiguo a hoy: un día cada uno, o una semana cuando se miran seis meses. */
export function tramos(rango) {
  const hoy = new Date();
  if (rango < 180) return Array.from({ length: rango }, (_, i) => [iso(sumarDias(hoy, i - rango + 1))]);
  return Array.from({ length: 26 }, (_, i) => semanaDe(sumarDias(hoy, (i - 25) * 7)));
}

/** Rótulos del eje: cada día en una semana, cada siete días en un mes y cada mes en seis. */
export function rotulos(lista) {
  const primeros = lista.map((t) => desdeIso(t[0]));
  const texto = (f, opciones) => f.toLocaleDateString('es-ES', opciones);
  if (lista.length <= 7) return primeros.map((f, i) => ({ i, texto: 'DLMXJVS'[f.getDay()] }));
  if (lista[0].length === 1) {
    return [3, 2, 1, 0].map((n) => lista.length - 1 - 7 * n).map((i) => ({ i, texto: texto(primeros[i], { day: 'numeric', month: 'short' }) }));
  }
  return primeros.flatMap((f, i) => (i && f.getMonth() !== primeros[i - 1].getMonth() ? [{ i, texto: texto(f, { month: 'short' }) }] : []));
}
