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
- Se agregó el motivo de exclusión `cia2` en `scripts/exclusiones.mjs`: se excluyen del análisis, de cualquier año y clasificación, los tickets que hacen referencia a CIA 2 (productos de salud y vida) en la Categoría/Ítem de Configuración cf[10409] (padre e hijo), el summary o la línea "Indicar aplicación afectada" de la descripción. Coincide con "CIA 2", "CIA2", "CIA-2" y "CIA  2" sin distinguir mayúsculas, y no con "CIA 3", "CIA 20" ni "ASOCIA 2". Incluye pruebas en `scripts/exclusiones.test.mjs` y el conteo en el log de `fetch-jira-data.mjs`.
- Se agregaron en `scripts/exclusiones.mjs` los motivos de exclusión `apps-otra-tribu` (Oracle IPM / Stelent / Stellent, aplicación que lleva otra tribu) y `apps-sin-tribu` (Portal Avalúos, Tienda Seguros y Cien Cuadras, aplicaciones sin tribu), de cualquier año y clasificación, según categoría cf[10409] (padre e hijo), summary o línea "Indicar aplicación afectada". Coincidencia por palabra completa sin distinguir tildes ni mayúsculas; "IPM" suelto solo cuenta en la categoría o junto a Oracle, y el singular "avalúo" no cuenta. Se registran sus conteos en el log de `fetch-jira-data.mjs`, con pruebas en `scripts/exclusiones.test.mjs` (incluye MDSB-1113280 y la exclusión de tickets que mencionan CIA 2 y CIA 3 a la vez).
- Se agregó `mencionaPymes` y `squadParaPymesSinHijo` en `scripts/squads.mjs` y la clasificación por mención de Pymes (palabra completa en summary, categoría/ítem o aplicación afectada) para tickets con squad vacío que no habían quedado asociados a un producto.
- Se agregó `scripts/pymes.mjs` (`ticketMencionaPymes`, `productoPorMencionPymes`) y `scripts/pymes.test.mjs`: la mención de "pymes"/"pyme" (palabra completa) cuenta en cualquier parte del ticket (summary, descripción, comentarios, categoría cf[10409] y aplicación afectada) para los tickets con squad vacío cuyo producto no se determinó por otras señales; se ignoran las líneas de plantilla del formulario, correos, URLs y dominios. Un ticket con producto ya detectado no cambia. `npm test` ejecuta también estas pruebas.
### Cambiado
- Se cambió el script `npm test` para ejecutar también `scripts/exclusiones.test.mjs`.
- Se cambió la clasificación de `fetch-jira-data.mjs`: el squad sale del valor hijo de `customfield_27826`, la tribu se deriva del squad y los squads con valor fuera de la lista (p. ej. "El Libertador", "Arrendamiento - Plataformas digitales") se excluyen. Masivos Digitales y Decenal y Maquinaria pasan a la tribu Vivienda.
- Se unificaron las variantes "Decenal, Maquinaria" / "Decenal y maquinaria" y "Pymes, Agro y Transporte" en los squads "Decenal y Maquinaria" y "Agro, Transporte y Pymes"; el squad de Arrendamiento pasa a ser "Arrendamiento - SAI".
- Se actualizaron `src/types.ts` y `src/data/mappings.ts` con los nuevos squads y tribus (sin prefijos "Tribu de"/"Squad"), All Risk, Equipo Electrónico y "Sin identificar".

- Se cambió el squad de los tickets de Pymes sin squad hijo informado en Jira (padre "Empresas" o squad vacío con Pymes inferido por texto, p. ej. "TRONADOR CIA 3-PYMES"): ahora quedan en tribu Empresas, squad "Agro, Transporte y Pymes", producto Pymes (antes, squad "Pymes" o "Sin identificar"). Un squad hijo informado en Jira no se modifica.
### Corregido
- Se corrigió la regla `apps-sin-tribu`: "Avalúos" suelto ya no se excluye (p. ej. "MOTOR- Avalúos", MDSB-655784, es una aplicación de la tribu de Vivienda); solo se excluye la frase "Portal Avalúos" / "Portal Avaluos" (palabras completas, sin distinguir tildes ni mayúsculas, con espacios, guiones o guiones bajos entre palabras). "Tienda Seguros" y "Cien Cuadras" se mantienen.
- Se corrigió la regla de equipos/accesos de las "Sin identificar" 2025-26: los nombres de módulo en el summary ("SIMON - Cotizadores", "SIMON WEB EMISION") y la palabra "cotizadores" ya no vetan el descarte como si fueran un proceso de negocio (caso MDSB-1074973, clave de asesor). Los términos "cotización" y "cotizar" siguen vetando.
- Se corrigió el conteo de Arrendamiento 2024-2025: nueva fase de extracción en `fetch-jira-data.mjs` con el criterio del informe de referencia (summary con SAI, Arrendamiento, Libertador o SIOS, o Categoría/Ítem Aplicaciones Empresariales → SAI, SAI WEB o SIOS) y clasificación como Arrendamiento cuando la Tribu/Squad de Jira está vacía. 2026 no cambia.
- Se restringió la clasificación por texto de Arrendamiento en 2024-2025 al criterio del informe, para no contar tickets que mencionan SAI solo en la descripción o los comentarios.


- Se amplió la regla de equipos/accesos con señales de acceso ya otorgado y fallo al abrir, visualizar o descargar el archivo de PYG ("recibí el acceso", "acceso a PYG", "visualizar el archivo", "descargarlo", "presento error al visualizar/descargar"), conservando el veto de términos de negocio (caso MDSB-1158803).
### Eliminado
- Se eliminó dependencia `@tanstack/react-query` (no se usaba — el código usa useEffect+setState)
- Se eliminó dependencia `axios` (no se usaba — el código usa fetch nativo)
- Se eliminó dependencia `react-router-dom` (no se usaba — SPA de una sola página)
- Se eliminó `QueryClientProvider` de `main.tsx` (wrapper sin uso real)
