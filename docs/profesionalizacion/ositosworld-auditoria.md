# Auditoría de OsitosWorld

## Hallazgos

- La pantalla anterior reunía una bienvenida narrativa, estadísticas por rol, búsqueda, favoritos, fichas de personaje, lugares, tres sagas y un vídeo. Los datos procedían de un único catálogo estático del frontend.
- Ese catálogo contiene 8 personajes (4 con ilustración), 5 lugares, 3 sagas con 9 títulos y textos breves de capítulo, y una referencia de vídeo. No hay cuerpos narrativos completos de capítulos en ese catálogo.
- El historial del repositorio muestra que el catálogo llegó en una implementación anterior, pero no demuestra que el contenido fuese aportado o aprobado por la persona usuaria. Por eso se considera de origen no verificado; el informe no afirma que se generara automáticamente.
- La inspección local del servicio y del esquema no encontró una tabla ni migración exclusiva de OsitosWorld. La aplicación tiene una tabla genérica `content`, que admite el documento `ositos_world`; el progreso puede guardarse por usuario en `user_progress`.
- Las imágenes y el vídeo son URL de medios ya existentes. Esta retirada de la interfaz no elimina ni reemplaza esos archivos.

## Tratamiento

- El catálogo quedó en `tamp/src/data/ositos-data.archive.js` y solo se importa de forma diferida desde Archivo, dentro del Estudio creativo para administradores.
- Los textos narrativos heredados no se copian al catálogo activo ni se publican automáticamente. La vista pública filtra por `status: "published"`; los registros nuevos del Estudio comienzan como borradores.
- Tras la confirmación de la persona usuaria de que los personajes son suyos, se restauraron los ocho registros originales, con nombres, ilustraciones disponibles, descripción, personalidad, rol, detalle, lugar y amistades. Si existe un registro archivado/borrador con el mismo ID, se conserva intacto y se proyecta una ficha publicada independiente; los registros publicados conservan sus campos y solo se completan los vacíos con el catálogo original.
- Comprobación posterior a la incidencia: Personajes muestra ocho nombres y la ficha de Batón Gordito presenta la información original en navegador local (cuatro personajes tienen ilustración). La restauración es una proyección al cargar la pantalla; no se ha escrito en la base remota. Los documentos archivados y sus medios siguen intactos.
- La vista pública se recorrió en navegador: Personajes muestra ocho fichas; el filtro Favoritos y la búsqueda de Bolita devuelven resultados correctos y la ficha individual muestra datos restaurados. En el Estudio se observan nueve registros: la Princesa Bruma archivada permanece intacta junto a su ficha restaurada publicada.
- La normalización conserva campos desconocidos y colecciones adicionales en cada nivel de los datos antes de un guardado del Estudio. Una regresión específica verifica que ese contenido heredado sobrevive al ciclo de normalización.
- El archivo se conserva íntegro, incluidas las referencias multimedia y los campos de curiosidades, para que pueda revisarse. No se ejecutó una migración ni una escritura de contenido real durante esta auditoría.
- `ositos_world` y `ositos_world_progress` reutilizan las tablas genéricas existentes. Las escrituras de contenido exigen rol administrador; el progreso usa el usuario actual y una caché local por usuario.

## Límites de la verificación

La auditoría cubrió el código, el historial disponible, el esquema local y la pantalla servida en el navegador. No permite atribuir el origen narrativo de cada entrada ni verificar archivos fuente fuera del repositorio. El estado vacío en la UI no prueba por sí solo la ausencia de filas en una cuenta o entorno distinto.
