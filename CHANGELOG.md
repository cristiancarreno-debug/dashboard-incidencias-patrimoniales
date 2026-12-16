# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y este proyecto adhiere a [Versionamiento Semántico](https://semver.org/lang/es/).

## [No publicado]

### Corregido
- Se corrigió el conteo de Arrendamiento 2024-2025: nueva fase de extracción en `fetch-jira-data.mjs` con el criterio del informe de referencia (summary con SAI, Arrendamiento, Libertador o SIOS, o Categoría/Ítem Aplicaciones Empresariales → SAI, SAI WEB o SIOS) y clasificación como Arrendamiento cuando la Tribu/Squad de Jira está vacía. 2026 no cambia.
- Se restringió la clasificación por texto de Arrendamiento en 2024-2025 al criterio del informe, para no contar tickets que mencionan SAI solo en la descripción o los comentarios.


### Eliminado
- Se eliminó dependencia `@tanstack/react-query` (no se usaba — el código usa useEffect+setState)
- Se eliminó dependencia `axios` (no se usaba — el código usa fetch nativo)
- Se eliminó dependencia `react-router-dom` (no se usaba — SPA de una sola página)
- Se eliminó `QueryClientProvider` de `main.tsx` (wrapper sin uso real)
