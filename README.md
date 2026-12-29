# 2027

App web instalable (PWA) para organizar el año: hoy, gimnasio, dieta y hábitos.

- `web/`: la app. Es lo único que se publica.
- `.github/workflows/publicar.yml`: publica `web/` en GitHub Pages al fusionar en `main`.

Los datos personales se guardan solo en el dispositivo. No los añadas al repositorio.

Para probarla en un ordenador: `python3 -m http.server -d web` y abrir `http://localhost:8000`.

## Fases

- [x] 1. Estructura e instalación
- [ ] 2. Gimnasio
- [ ] 3. Dieta
- [ ] 4. Hábitos
- [ ] 5. Widget
