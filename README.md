# CartaViva

Plataforma de administración y publicación de cartas digitales, hecha con React, Vite y Tailwind CSS. Incluye el catálogo de demostración de Sabor Guajiro, un restaurante ficticio de La Guajira.

## CartaViva SaaS con Firebase

El modo SaaS separa la administración de CartaViva en `/admin`, la cuenta del restaurante en `/panel` y la carta publicada en `/menu/:slug`. Los restaurantes pueden registrarse y consultar su solicitud en `/solicitar-acceso`.

Para iniciar la aplicación con el Firebase de CartaViva, sigue la [guía de activación del panel administrativo](docs/firebase-produccion.md). Con los valores del proyecto configurados, `npm run dev` usa Firebase en el puerto 5173.

Sigue [el arranque con emuladores](docs/firebase-emulators.md) para iniciar el modo SaaS y cargar las cuentas de prueba. Desde el panel central puedes asignar planes, registrar pagos manuales, renovar y publicar plantillas. Desde el panel del restaurante, los cambios se guardan en el borrador y la carta pública se actualiza al confirmar **Publicar carta**.

Para importar una carta del navegador, reserva `sabor-guajiro` al aprobar el restaurante que realmente la administra. Inicia sesión como su propietario en el origen que contiene la carta local y, en **Mi suscripción**, confirma la importación escribiendo el slug. El destino debe estar vacío y contar con los módulos de los datos importados.

Los diseños base vienen con la aplicación. Para publicar un diseño compartido desde **Plantillas de CartaViva**, usa el [ejemplo de definición gráfica](public/examples/plantilla-carta.json). Un grupo dinámico muestra los productos del restaurante que selecciona la plantilla.

## Iniciar la demo

Con Node.js 20.19+ o 22.12+:

```sh
npm install
npm run dev:local
```

Abre la dirección que imprima Vite. Por defecto, el [panel](http://localhost:5173/panel) está en `/panel` y la [carta pública](http://localhost:5173/menu/sabor-guajiro) está en `/menu/sabor-guajiro`. La raíz abre el panel.

```sh
npm run build
npm run preview
```

## Recorrido de presentación

1. En el panel, edita el precio de **Patacones con hogao** y guarda.
2. En el listado, cambia su disponibilidad a **Agotado**.
3. Pulsa **Ver carta**. Verás el precio actualizado y la etiqueta **Agotado**, incluso después de recargar.
4. Regresa al panel y pulsa **Descargar QR**. El archivo `sabor-guajiro-qr.png` contiene la URL de la carta y su ruta se conserva al renombrar el restaurante.

El estado de publicación, la vista previa y el QR están en **Carta y catálogo**, al final de **Resumen**, y en **Carta digital y QR**. En **Productos**, abre una foto o un nombre para consultar el detalle y editar su precio o disponibilidad. En pantallas estrechas, el panel aparece desde el borde inferior. **Configuración** guarda las preferencias de vista y navegación en este navegador.

## Probar las estadísticas

1. Abre **Resumen** y selecciona **Hoy**.
2. En otra pestaña del mismo navegador, abre la carta pública y consulta uno o más productos.
3. Vuelve a **Resumen**. Los indicadores, gráficos y ranking se actualizan con esa actividad. Usa **Exportar CSV** para descargar el período seleccionado.

Las estadísticas empiezan vacías y corresponden al navegador, perfil y dirección usados. Los visitantes únicos se estiman con un identificador anónimo del navegador. Las vistas previas de administración no cuentan como visitas. Los QR nuevos añaden `?origen=qr` para identificar el acceso. Los QR impresos antes del cambio siguen abriendo la misma carta y sus visitas se contabilizan como accesos sin etiqueta.

## Probar el QR desde un celular

Un QR generado en `localhost` apunta a ese mismo equipo. Usa una URL accesible desde el teléfono. Por ejemplo, ejecuta `npm run dev:local -- --host 0.0.0.0`, conecta ambos dispositivos a la misma red y abre el panel con la dirección **Network** que muestre Vite antes de descargar el QR. La red y el firewall deben permitir el acceso.

Los cambios de localStorage se conservan por navegador, perfil y origen (protocolo, host y puerto). En un navegador distinto, la carta empieza con los datos de ejemplo. Para una demo de cambios en vivo, abre el panel y la carta desde el mismo navegador y la misma dirección. Para alojar el build, configura el host para servir `index.html` al abrir directamente cualquiera de las dos rutas.

Las fotos de ejemplo se generaron para el proyecto. El detalle del pargo incluye un clip local de demostración. Los enlaces de YouTube, Vimeo y archivos de video compatibles se reproducen bajo demanda. Otros enlaces abren el sitio que aloja el video.

## Diseños y plantillas

En el panel, abre **Diseños y plantillas** y explora los 63 diseños base o tus plantillas personales. Busca por nombre, combina filtros de cocina, estilo y formato, o guarda diseños con la estrella para encontrarlos en **Favoritos**. **Carta desde cero** abre un lienzo vacío.

Busca **Gastronomía internacional** o **Diseños creativos** para ver las dos colecciones de diez plantillas. Cada diseño tiene composiciones editables para celular, tablet y escritorio. El catálogo publicado usa los platos, precios, variantes y disponibilidad guardados por el restaurante.

Usa **Vista previa** para probar una plantilla con tu catálogo en celular, tablet y escritorio. **Personalizar diseño** la abre en el editor. **Aplicar plantilla** actualiza la carta tras confirmar y conserva el borrador que ya tenías en el editor. La dirección pública y el QR siguen siendo los mismos.

El nombre, los platos y las categorías se editan desde sus apartados habituales. Cuando la composición tiene un logotipo vinculado, muestra el del restaurante. Puedes reemplazarlo con una imagen propia desde el editor.

## Editor de diseño

La galería carga miniaturas WebP de las composiciones base. Las miniaturas personales se generan cuando aparecen y se guardan en el navegador hasta que cambia su documento. La vista previa interactiva se carga al abrir un diseño.

La colección gastronómica reciente añade Seoul Street, Guajira Ancestral, Retro Diner, Botanical Atelier, Royal Masala, Sunday Brunch, Bauhaus Kitchen, Artisan Bakery, Bodega Española y Midnight Jazz. Cada una tiene composiciones propias para escritorio, tablet y celular. Los catálogos largos se distribuyen entre páginas y conservan la tipografía, los colores y los vínculos de cada producto. Los platos nuevos aparecen en páginas de continuación y quedan disponibles para editar cuando vuelves a abrir el editor.

En **Editor de diseño** (`/panel/editor`), ajusta el zoom del lienzo con Ctrl + rueda, un pellizco o el deslizador. Mantén la barra espaciadora y arrastra para recorrer el documento. Selecciona varios objetos con un marco, Mayús + clic o Ctrl + clic. Ctrl + A selecciona todos los elementos editables de la página. Usa la barra contextual para transformar la selección y los paneles **Páginas** y **Capas** para organizarla. La biblioteca admite imágenes PNG, JPG, WebP y SVG. Los SVG subidos se sanitizan y se guardan como imágenes rasterizadas.

En **Gráficos**, abre **Ilustraciones de comida** para buscar recursos por nombre, gastronomía y estilo. Inserta una ilustración con un clic o arrástrala al lienzo. Puedes moverla, girarla o cambiar su escala desde la selección. Los grabados monocromos también admiten cambio de tinta.

Haz doble clic en un texto para editarlo en el lienzo. Los nombres y las descripciones vinculados ofrecen acciones para actualizar el catálogo, personalizar el diseño o restaurar el valor vinculado. Los precios se leen del catálogo. Edita en **Productos** los importes calculados a partir de varias opciones.

La composición libre conserva las proporciones. Para cambiar su distribución en celular o tablet, selecciona el dispositivo y crea una versión propia desde el inspector de página. El modo adaptable reorganiza los objetos cuando el dispositivo carece de una versión propia. El editor adaptable anterior sigue disponible en `/panel/editor/bloques`.

El borrador se guarda automáticamente en este navegador. **Vista previa** muestra el resultado con el renderizador público y **Publicar** requiere confirmación. Los precios vinculados usan el catálogo actual aunque cambien después de publicar. El QR conserva su URL.

El detalle público conserva la portada y ocupa el lugar del catálogo. **Volver a la carta** recupera el punto de lectura. Para ajustar dónde termina la portada, selecciona la primera página, abre sus propiedades y activa la separación manual.

Los documentos gráficos guardan páginas y objetos en JSON. `src/graphic/graphic-collection.js` registra las composiciones nuevas. `graphic-model.js` migra y resuelve las variantes, y `CanvasElement.jsx` dibuja los mismos objetos en el lienzo, la galería y la carta publicada.

## Catálogo avanzado

En **Productos**, abre **Nuevo producto** y sigue los cinco pasos. Elige el tipo, completa los datos, define los precios, añade fotos o extras y revisa el detalle interactivo antes de guardar. Puedes volver a un paso anterior con los datos que ya escribiste. Los importes en pesos colombianos aceptan formatos como `3000`, `3.000` o `$3.000`.

Los productos simples admiten un precio promocional opcional. En las variantes puedes generar combinaciones y editar precios y disponibilidad en grupo. Los combos admiten componentes fijos y opciones para elegir. Cada grupo de complementos tiene sus propios límites y disponibilidad. Las promociones programadas se muestran durante su vigencia según la hora de Colombia.

Las vistas tabulares comparten controles, orden y paginación. Las acciones disponibles dependen de cada módulo. En pantallas estrechas, cada registro muestra sus campos como una ficha. El panel **Datos** del editor gráfico sigue vinculando estos campos a los objetos de la composición y la carta lee el catálogo actualizado del navegador.
