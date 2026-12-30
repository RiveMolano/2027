// Iconos de línea propios; toman el color del texto que los rodea.
const TRAZOS = {
  otro: '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
  correr: '<circle cx="15" cy="4.5" r="1.8"/><path d="m7 10 3.5-2.5 3.5 3 4 1M12.5 9l-2.5 5 4 3-.5 4M10 14l-2.5 3.5H4"/>',
  futbol: '<circle cx="12" cy="12" r="8.5"/><path d="m12 8.6 3.2 2.3-1.2 3.8h-4l-1.2-3.8zM12 8.6V3.5M15.2 10.9l4.9-1.6M14 14.7l3 4.1M10 14.7l-3 4.1M8.8 10.9 3.9 9.3"/>',
  padel: '<circle cx="14" cy="9.5" r="6.5"/><path d="M9.4 14.1 4 19.5M11.5 8h.01M15 7h.01M13.5 11h.01M17 10.5h.01"/>',
  bici: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16 9.5 9h5.5l3 7M9.5 9l2.8 7H6M14 6h2.5"/>',
  caminar: '<circle cx="12.5" cy="4.5" r="1.8"/><path d="M12 8.5 11 14l3 3 .5 4.5M11 14l-2.5 7M11.5 9 8.5 11v3M12.5 10l3 2.5"/>',
  natacion: '<circle cx="16.5" cy="7" r="1.8"/><path d="m7 12 4.5-3.5 4 4M3 16.5c1.5 0 1.5-1.5 3-1.5s1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5M3 20c1.5 0 1.5-1.5 3-1.5s1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  izquierda: '<path d="m14 6-6 6 6 6"/>',
  derecha: '<path d="m10 6 6 6-6 6"/>',
  luna: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
};

export const icono = (nombre) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[nombre]}</svg>`;
