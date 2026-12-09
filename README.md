# Sabor Guajiro · Carta QR

Demo de una carta digital para un restaurante ficticio de La Guajira, hecha con React, Vite y Tailwind CSS.

## Iniciar la demo

Con Node.js 20.19+ o 22.12+:

```sh
npm install
npm run dev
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

## Probar el QR desde un celular

Un QR generado en `localhost` apunta a ese mismo equipo. Usa una URL accesible desde el teléfono. Por ejemplo, ejecuta `npm run dev -- --host 0.0.0.0`, conecta ambos dispositivos a la misma red y abre el panel con la dirección **Network** que muestre Vite antes de descargar el QR. La red y el firewall deben permitir el acceso.

Los cambios de localStorage se conservan por navegador, perfil y origen (protocolo, host y puerto). En un navegador distinto, la carta empieza con los datos de ejemplo. Para una demo de cambios en vivo, abre el panel y la carta desde el mismo navegador y la misma dirección. Para alojar el build, configura el host para servir `index.html` al abrir directamente cualquiera de las dos rutas.

Las fotos de ejemplo se generaron para el proyecto. El detalle del pargo incluye un clip local de demostración. Los enlaces de YouTube, Vimeo y archivos de video compatibles se reproducen bajo demanda. Otros enlaces abren el sitio que aloja el video.
