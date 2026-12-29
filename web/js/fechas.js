export const iso = (fecha) => fecha.toLocaleDateString('sv-SE');
export const desdeIso = (texto) => new Date(`${texto}T12:00:00`);
export function sumarDias(fecha, dias) {
  const nueva = new Date(fecha);
  nueva.setDate(nueva.getDate() + dias);
  return nueva;
}
export const lunesDe = (fecha) => sumarDias(fecha, -((fecha.getDay() + 6) % 7));
