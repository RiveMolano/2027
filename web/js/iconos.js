// Iconos de línea propios; toman el color del texto que los rodea.
const TRAZOS = {
  running: '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  izquierda: '<path d="m14 6-6 6 6 6"/>',
  derecha: '<path d="m10 6 6 6-6 6"/>',
  luna: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
};

export const icono = (nombre) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[nombre]}</svg>`;
