# CartaViva

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, Vite y Tailwind CSS.

## Usuarios y propósito

CartaViva permite administrar la carta desde el celular y publicar los cambios al instante. La demo utiliza Sabor Guajiro, un restaurante ficticio de La Guajira. Quienes visitan el restaurante pueden escanear el QR de la mesa para consultar platos, precios y disponibilidad.

## Capacidades y límites

- Ruta pública estable `/menu/sabor-guajiro` y panel en `/panel`.
- Datos de ejemplo y cambios guardados en localStorage por origen y navegador.
- Edición de platos, categorías e identidad del restaurante. El código QR conserva el destino cuando cambia la carta o el nombre.
- Catálogo con productos simples, variantes, complementos, combos y promociones programadas en la hora de Colombia. Sus precios, variantes y contenidos se pueden vincular a las cartas gráficas.
- Biblioteca de 33 plantillas gráficas, incluidas las 21 anteriores migradas a objetos. Ofrece filtros por estilo, tipo de restaurante, color y orientación.
- Editor gráfico multipágina con capas y objetos vinculados al catálogo. Permite composición libre y variantes por dispositivo. El borrador se guarda en localStorage y se publica mediante confirmación. La identidad de marca y las plantillas personales se pueden reutilizar desde el editor.
- QR en PNG. Si el sitio está en localhost, se necesita una dirección accesible desde el teléfono que escanea.
- Sin pagos, pedidos, autenticación ni backend.
- Diseño desde 360 px, textos en español y precios en pesos colombianos.
