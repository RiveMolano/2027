// Cómo se escriben los números y las fechas en toda la zona de Cardio.
import { desdeIso } from './fechas.js';

export const num = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2 });
export const num1 = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 });
export const miles = (n) => Number(n).toLocaleString('es-ES', { useGrouping: 'always', maximumFractionDigits: 0 });
// Para que las cifras grandes quepan en una casilla.
export const compacto = (n) => (n >= 1e6 ? `${num1(n / 1e6)} M` : n >= 1e4 ? `${num1(n / 1000)}k` : miles(n));
export const corta = (f) => desdeIso(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
export const conDia = (f) => desdeIso(f).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

// Minutos como «45 min» o «7 h 05 min».
export const duracion = (min) => {
  const total = Math.round(min);
  return total >= 60 ? `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')} min` : `${num1(min)} min`;
};

export const media = (valores) => (valores.length ? valores.reduce((t, v) => t + v, 0) / valores.length : null);

export const leerNumero = (texto) => {
  const n = Number(String(texto).trim().replace(',', '.'));
  return String(texto).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
};
