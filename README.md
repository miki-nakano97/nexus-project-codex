# NEXUS 0.1 · Genesis

Tu universo gamer, en un solo lugar. Demo responsive creada con React, TypeScript, Vite y Tailwind CSS. Interfaz en español, con arte original generado mediante CSS, estética anime futurista, neón violeta/cian y sin recursos gráficos externos.

## Primeros pasos

Para abrir la demo con doble clic, utiliza el archivo **NEXUS-Abrir.html** de la entrega preparada para abrir. El `index.html` de este repositorio contiene código fuente y no funciona con doble clic ni desde dentro del ZIP. Si descargas un ZIP, primero extrae todos sus archivos.

Para generar la entrega preparada desde el código: `pnpm build:offline`. El resultado es `dist/NEXUS-Abrir.html`, con el JavaScript y los estilos incluidos en un único archivo; funciona sin servidor ni conexión a Internet. Los ajustes se guardan si tu navegador permite almacenamiento en archivos locales.

1. Instala Node.js 22 LTS y pnpm si aún no los tienes.
2. Abre una terminal en la carpeta del proyecto.
3. Ejecuta `pnpm install`: descarga las herramientas gratuitas del proyecto.
4. Ejecuta `pnpm dev`: abre la dirección que aparece, normalmente `http://127.0.0.1:5173`.
5. Para detener la web, pulsa Ctrl+C en esa terminal.

## Qué puedes probar

- Dashboard con resumen, aventura destacada, actividad semanal y último logro.
- Biblioteca de cuatro juegos ficticios: búsqueda, filtros y ventana de detalles.
- Estadísticas de demostración coherentes con los juegos de la biblioteca.
- Ajustes de nombre, color de acento y animación. Pulsa Guardar ajustes y recarga: se conservan en ese navegador mediante localStorage.
- Menú móvil, navegación por URL con hash, atrás/adelante del navegador, controles de teclado y respeto a movimiento reducido.

Todos los juegos, horas y logros son ejemplos, no datos de cuentas reales. La actividad semanal también es ficticia. Los detalles de juego no lanzan ni descargan juegos. No hay backend, servicios de pago, analítica ni conexión a plataformas.

## Comprobar el proyecto

`pnpm build` verifica TypeScript y genera la web de producción en `dist/`.

`pnpm preview` sirve esa versión de producción para revisarla localmente.

Las pruebas de navegador se ejecutan con `pnpm exec playwright install chromium` y `pnpm test:e2e` después del build. Verifican búsqueda, filtros, detalles, navegación, ajustes persistentes y ausencia de errores de JavaScript en escritorio y móvil. GitHub Actions guarda capturas de las cuatro pantallas en el archivo descargable `nexus-browser-review` durante siete días.

GitHub Actions ejecuta el build en cada propuesta de cambios. Revisa el resultado de **Build NEXUS** antes de aceptar una propuesta. La rama principal solo incorpora los cambios cuando se fusiona la propuesta de revisión.

## Archivos principales

- `src/App.tsx`: pantallas, navegación y datos de ejemplo.
- `src/styles.css`: diseño, ilustraciones y adaptación a móviles; importa Tailwind y utiliza sus utilidades de composición.
- `vite.config.ts`: configuración de React y Tailwind.

## Alcance de Genesis

Versión inicial de interfaz. Sin autenticación, sincronización, integración con Steam ni lanzamiento real de juegos. Los ajustes son locales al navegador. No incluyas contraseñas ni claves de acceso en este repositorio.
