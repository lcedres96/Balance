BALANCE — v1.1
Para probar en Mac: abrir Terminal en esta carpeta y ejecutar python3 -m http.server 8000; abrir http://localhost:8000.
Para instalar en iPhone con funcionamiento offline se necesita publicar los archivos en un alojamiento HTTPS estático (por ejemplo GitHub Pages gratuito, con código público pero registros locales). En Safari: Compartir > Añadir a pantalla de inicio. No subir respaldos ni fotos al repositorio.
Implementado: registro manual, consulta por código escrito, peso, medidas, fotos vinculadas por fecha, gráficos, línea base, actividad manual, respaldo JSON y exportación por período, importación de devoluciones de texto.
Pendiente: texto libre, Apple Salud, modelo predictivo, comparación fotográfica avanzada, recetas y validación en iPhone.

PUBLICACIÓN Y ACTUALIZACIONES
GitHub Pages publica automáticamente los cambios de main en https://lcedres96.github.io/Balance/.
Para cada cambio en los archivos de la aplicación listados en sw.js, cambiá el identificador CACHE en sw.js en el mismo commit. Probá la app en una rama antes de integrar los cambios en main. Después comprobá el resultado de pages-build-deployment en GitHub y abrí la URL publicada.
Balance busca actualizaciones al abrirse, al volver al primer plano y al recuperar la conexión. Tras descargar la versión completa, esta se usa en la siguiente navegación o apertura. Si la app sigue abierta en el iPhone, cerrala y volvé a abrirla para ver la nueva versión. La actualización reemplaza la caché de archivos y conserva la base de datos local del mismo origen.

NUTRICIÓN
El catálogo usa valores orientativos por 100 g o 100 ml. Las fotos de etiquetas y códigos se procesan en el dispositivo. El código se consulta en Open Food Facts cuando el producto aún no está guardado. El lector de etiquetas descarga el motor Tesseract.js y los modelos de idioma cuando se usa. Los códigos se leen con ZXing 0.21.3, incluido con su licencia en vendor/.

El catálogo ampliado agrega una selección de 957 entradas genéricas de USDA FoodData Central, FNDDS 2021–2023 (https://fdc.nal.usda.gov/download-datasets/). Sus valores corresponden a 100 g y sus identificadores conservan el número FDC original. La selección da prioridad a preparaciones cotidianas y distribuye los ejemplos entre grupos de alimentos. Las descripciones se adaptaron al español y el buscador también reconoce su nombre original.
