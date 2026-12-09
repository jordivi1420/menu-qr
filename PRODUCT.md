# Carta QR de Sabor Guajiro

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, Vite y Tailwind CSS.

## Usuarios y propósito

El dueño del restaurante puede administrar la carta desde el celular y demostrar los cambios al instante en la carta de Sabor Guajiro, un restaurante ficticio de La Guajira. Quienes visitan el restaurante entran a la carta al escanear el QR de la mesa. Consultan platos, precios y disponibilidad.

## Capacidades y límites

- Ruta pública estable `/menu/sabor-guajiro` y panel en `/panel`.
- Datos de ejemplo y cambios guardados en localStorage por origen y navegador.
- Edición de platos, categorías e identidad del restaurante. El código QR conserva el destino cuando cambia la carta o el nombre.
- QR en PNG. Si el sitio está en localhost, se necesita una dirección accesible desde el teléfono que escanea.
- Sin pagos, pedidos, autenticación ni backend.
- Diseño desde 360 px, textos en español y precios en pesos colombianos.
