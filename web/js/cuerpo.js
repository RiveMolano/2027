// Mapa muscular propio (delante y detrás). Los nombres de músculo son los de Hevy.
export const NOMBRES = {
  chest: 'Pecho', shoulders: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', forearms: 'Antebrazos',
  abdominals: 'Abdomen', quadriceps: 'Cuádriceps', hamstrings: 'Femoral', calves: 'Gemelos', glutes: 'Glúteos',
  abductors: 'Abductores', adductors: 'Aductores', lats: 'Dorsales', upper_back: 'Espalda alta', traps: 'Trapecio',
  lower_back: 'Lumbar', neck: 'Cuello', full_body: 'Cuerpo entero', cardio: 'Cardio', other: 'Otros',
};

// Cada trazado dibuja el lado izquierdo de la figura (ancho 200); el derecho es su espejo.
const SILUETA = 'M100 8C86 8 81 19 82 31C83 42 88 49 92 52L91 62C80 68 66 69 56 74C42 80 38 95 39 112C36 128 32 140 29 155C24 173 19 192 17 208L12 222C10 232 16 240 21 236L27 222C33 206 42 188 47 170C52 156 57 140 60 124C63 140 68 158 70 176C68 190 63 204 62 220C58 248 62 280 70 302C66 320 64 342 70 368L74 392L66 406C70 412 84 411 90 406L89 388C93 366 97 340 93 312C97 290 99 250 100 226'; // sin cerrar: así no se dibuja una raya en el centro
const DELANTE = {
  neck: ['M92 52C94 56 97 58 99 59L99 69L92 62Z'],
  traps: ['M90 62L92 63L98 70L70 72C78 69 84 66 90 62Z'],
  shoulders: ['M68 73C52 74 42 86 41 108C49 104 58 98 64 90C66 84 69 78 74 73Z'],
  chest: ['M98 74L76 74C68 80 64 90 62 102C68 114 84 117 98 110Z'],
  biceps: ['M42 112C50 106 58 104 60 108C58 126 52 142 44 150C38 152 35 148 36 140C38 130 40 120 42 112Z'],
  forearms: ['M34 154C40 155 46 154 49 158C45 176 36 194 27 210L19 208C21 190 27 172 34 154Z'],
  abdominals: ['M98 115L85 118L84 134L98 134Z', 'M98 137L84 137L83 154L98 154Z', 'M98 157L83 157L84 175L98 177Z', 'M98 180L85 178L87 193L98 204Z', 'M81 120L66 112C68 134 73 158 76 178L82 186C79 164 79 140 81 120Z'],
  abductors: ['M73 188C68 198 64 210 64 222L72 238C73 220 74 204 78 194Z'],
  quadriceps: ['M80 200C72 224 64 248 68 272C70 286 73 296 76 300L90 298C94 276 94 244 89 222Z'],
  adductors: ['M84 198L98 212C98 232 96 250 94 262C92 240 88 218 84 198Z'],
  calves: ['M71 312C66 326 68 346 74 362L79 366C80 346 78 326 75 312Z', 'M84 312C92 322 92 342 87 362L83 364C83 346 82 328 84 312Z'],
};
const DETRAS = {
  neck: ['M92 50L99 52L99 60L92 62Z'],
  traps: ['M99 61L92 64L70 72L86 82L99 112Z'],
  shoulders: ['M68 73C52 74 42 86 41 108C50 104 60 98 68 88L72 76Z'],
  upper_back: ['M73 78L85 84L97 112L84 116L68 92Z'],
  lats: ['M64 96L83 119L97 116L92 160L76 172C72 150 66 122 64 96Z'],
  lower_back: ['M98 122L93 162L84 182L98 188Z'],
  triceps: ['M42 111C50 105 58 101 62 100C60 120 56 140 46 150L36 148C36 134 39 122 42 111Z'],
  forearms: ['M34 154C40 155 46 154 49 158C45 176 36 194 27 210L19 208C21 190 27 172 34 154Z'],
  abductors: ['M74 178C68 186 64 196 63 206L70 204C73 196 77 188 82 184Z'],
  glutes: ['M98 192C86 184 72 192 68 208C66 224 76 236 98 232Z'],
  hamstrings: ['M68 238C66 258 68 282 75 300L82 298L84 240C78 242 72 241 68 238Z', 'M87 240L98 236C98 258 95 282 91 298L85 298Z'],
  calves: ['M72 310C64 322 66 342 74 354L81 342L81 312Z', 'M84 312L84 342L90 354C96 340 95 322 90 310Z'],
};

function figura(zonas, niveles, x, titulo) {
  const lado = Object.entries(zonas).map(([musculo, trazados]) => {
    const nivel = Math.max(niveles[musculo] ?? 0, (niveles.full_body ?? 0) * 0.5);
    const estilo = nivel > 0 ? ` class="activo" style="fill-opacity:${(0.3 + 0.7 * Math.min(nivel, 1)).toFixed(2)}"` : '';
    return trazados.map((d) => `<path d="${d}"${estilo}><title>${NOMBRES[musculo]}</title></path>`).join('');
  }).join('');
  const mitad = `<path class="silueta" d="${SILUETA}"/>${lado}`;
  return `<g transform="translate(${x} 0)">${mitad}<g transform="matrix(-1 0 0 1 200 0)">${mitad}</g>
    <text x="100" y="432" text-anchor="middle">${titulo}</text></g>`;
}

export function mapaCuerpo(niveles) {
  const activos = Object.keys(niveles).filter((m) => niveles[m] > 0).map((m) => NOMBRES[m]).filter(Boolean);
  const etiqueta = activos.length ? `Músculos trabajados: ${activos.join(', ')}` : 'Sin músculos trabajados';
  return `<svg class="cuerpo" viewBox="0 0 420 440" role="img" aria-label="${etiqueta}">
    ${figura(DELANTE, niveles, 0, 'Delante')}${figura(DETRAS, niveles, 220, 'Detrás')}</svg>`;
}
