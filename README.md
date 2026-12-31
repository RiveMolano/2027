# 2027

App web instalable (PWA) para organizar el año: hoy, gimnasio, cardio, dieta y hábitos.

- `web/`: la app. Es lo único que se publica.
- `web/data/rutina.json`: la rutina semanal y el running.
- `web/data/menu.json`: qué plato toca en cada comida de cada día (`1` es lunes y `0` domingo).
- `web/data/habitos.json`: los hábitos con los que empieza la app. Después se crean, cambian y borran desde ella. `dias` son los que toca (`1` lunes … `0` domingo); sin él, todos.
- `web/data/recetas.json`: ingredientes, cantidades, pasos y macros de cada receta. La lista de la compra sale de aquí.
- `.github/workflows/publicar.yml`: publica `web/` en GitHub Pages al fusionar en `main`.

Los datos personales se guardan solo en el dispositivo. No los añadas al repositorio. Las claves de Hevy e intervals.icu tampoco: se escriben en Ajustes.

Para probarla en un ordenador: `python3 -m http.server -d web` y abrir `http://localhost:8000`.

## Fases

- [x] 1. Estructura e instalación
- [x] 2. Gimnasio (con conexión a Hevy)
- [x] 3. Dieta
- [x] 4. Hábitos
- [x] Cardio: resumen, running y sueño y pasos, con gráficas y objetivos, y datos de Garmin a través de intervals.icu
- [ ] 5. Widget
