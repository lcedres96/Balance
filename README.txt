BALANCE — prototipo local v1
Para probar en Mac: abrir Terminal en esta carpeta y ejecutar python3 -m http.server 8000; abrir http://localhost:8000.
Para instalar en iPhone con funcionamiento offline se necesita publicar los archivos en un alojamiento HTTPS estático (por ejemplo GitHub Pages gratuito, con código público pero registros locales). En Safari: Compartir > Añadir a pantalla de inicio. No subir respaldos ni fotos al repositorio.
Implementado: registro manual, consulta por código escrito, peso, medidas, fotos vinculadas por fecha, gráficos, línea base, actividad manual, respaldo JSON y exportación por período, importación de devoluciones de texto.
Pendiente: cámara para códigos, OCR, texto libre, Apple Salud, modelo predictivo, comparación fotográfica avanzada, recetas y validación en iPhone. No se han realizado pruebas de navegador.

PUBLICACIÓN Y ACTUALIZACIONES
GitHub Pages publica automáticamente los cambios de main en https://lcedres96.github.io/Balance/.
Para cada cambio en index.html, manifest.json o icon.png, cambiá el identificador CACHE en sw.js en el mismo commit. Probá la app en una rama antes de integrar los cambios en main. Después comprobá el resultado de pages-build-deployment en GitHub y abrí la URL publicada.
Balance busca actualizaciones al abrirse, al volver al primer plano y al recuperar la conexión. Tras descargar la versión completa, esta se usa en la siguiente navegación o apertura. Si la app sigue abierta en el iPhone, cerrala y volvé a abrirla para ver la nueva versión. La actualización reemplaza la caché de archivos y conserva la base de datos local del mismo origen.
