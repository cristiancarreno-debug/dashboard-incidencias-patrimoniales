# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y este proyecto adhiere a [Versionamiento Semántico](https://semver.org/lang/es/).

## [No publicado]
### Agregado
- Se agregó `scripts/squads.mjs` con la normalización de squads (tildes, mayúsculas, guiones, comas/" y ", orden de palabras), la relación squad → tribu, el producto por squad y el fallback producto → squad, y `scripts/squads.test.mjs` con pruebas `node --test` (`npm test`).
- Se agregó el descubrimiento en tiempo de ejecución de las opciones hijo del campo Tribu/Squad (`customfield_27826`) con consulta por `cascadeOption` y registro en log de las opciones descartadas por no estar en la lista de squads.
- Se agregó el valor "Sin identificar" (tribu, squad y producto) para incidencias con squad vacío que no se pueden asociar a un squad definido.
- Se agregó `scripts/exclusiones.mjs` con las reglas de exclusión del análisis y `scripts/exclusiones.test.mjs` con sus pruebas (`npm test`): (1) se excluyen las incidencias "Sin identificar" (producto, tribu o squad) creadas en 2024; (2) se descartan las "Sin identificar" de 2025 y 2026 cuyo tema es de equipos o accesos y no de un error de proceso de negocio (grupo de asignación Gestor de Usuarios / Seguridad TI, o señales de acceso y equipo en el summary y la descripción, vetadas por términos de negocio); (3) se excluyen los tickets de las aplicaciones "SOFTWARE PIPOL" y "PIPOL" de cualquier año y clasificación (palabra completa en el summary o en "Indicar aplicación afectada" de la descripción).
- Se agregó en `fetch-jira-data.mjs` el registro en el log de los conteos excluidos por cada motivo (Sin identificar 2024, equipos/accesos 2025-26 y PIPOL) y de las keys descartadas por equipos/accesos.
### Cambiado
- Se cambió el script `npm test` para ejecutar también `scripts/exclusiones.test.mjs`.
- Se cambió la clasificación de `fetch-jira-data.mjs`: el squad sale del valor hijo de `customfield_27826`, la tribu se deriva del squad y los squads con valor fuera de la lista (p. ej. "El Libertador", "Arrendamiento - Plataformas digitales") se excluyen. Masivos Digitales y Decenal y Maquinaria pasan a la tribu Vivienda.
- Se unificaron las variantes "Decenal, Maquinaria" / "Decenal y maquinaria" y "Pymes, Agro y Transporte" en los squads "Decenal y Maquinaria" y "Agro, Transporte y Pymes"; el squad de Arrendamiento pasa a ser "Arrendamiento - SAI".
- Se actualizaron `src/types.ts` y `src/data/mappings.ts` con los nuevos squads y tribus (sin prefijos "Tribu de"/"Squad"), All Risk, Equipo Electrónico y "Sin identificar".

### Corregido
- Se corrigió el conteo de Arrendamiento 2024-2025: nueva fase de extracción en `fetch-jira-data.mjs` con el criterio del informe de referencia (summary con SAI, Arrendamiento, Libertador o SIOS, o Categoría/Ítem Aplicaciones Empresariales → SAI, SAI WEB o SIOS) y clasificación como Arrendamiento cuando la Tribu/Squad de Jira está vacía. 2026 no cambia.
- Se restringió la clasificación por texto de Arrendamiento en 2024-2025 al criterio del informe, para no contar tickets que mencionan SAI solo en la descripción o los comentarios.


### Eliminado
- Se eliminó dependencia `@tanstack/react-query` (no se usaba — el código usa useEffect+setState)
- Se eliminó dependencia `axios` (no se usaba — el código usa fetch nativo)
- Se eliminó dependencia `react-router-dom` (no se usaba — SPA de una sola página)
- Se eliminó `QueryClientProvider` de `main.tsx` (wrapper sin uso real)
