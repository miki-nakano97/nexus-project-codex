# NEXUS 0.2 · Steam

Tu universo gamer, en un solo lugar. React, TypeScript y Tailwind CSS, con una conexión local a la API oficial de Steam. Diseño anime futurista oscuro violeta/cian. La demo sigue disponible cuando no hay un perfil importado.

## Conectar Steam, paso a paso

1. Descarga la entrega **NEXUS-Steam.zip** y elige **Extraer todo**. No abras archivos dentro del ZIP.
2. Abre **Iniciar-NEXUS.cmd** y mantén esa ventana abierta. El navegador se abrirá automáticamente. Si NEXUS ya está abierto, reutiliza esa instancia. Usa Node.js 22 o superior; el lanzador también reconoce el Node incluido con Codex en este ordenador.
3. Abre **http://127.0.0.1:4174/#settings**. Pega el enlace de un perfil público de Steam.
4. Obtén una clave desde **https://steamcommunity.com/dev/apikey**, la página oficial de Steam. Si solicita un dominio para esta aplicación local, utiliza `localhost`. No compartas la clave por chats ni la añadas a GitHub; introdúcela únicamente en el campo privado de la pantalla local de NEXUS. Steam puede imponer requisitos de cuenta para emitir una clave.
5. Pulsa **Importar biblioteca**. Abre Biblioteca, selecciona un juego y pulsa **Analizar logros**.
6. Puedes guardar favoritos y objetivos de 100 %, buscar, ordenar y filtrar tus juegos. **Desconectar y borrar datos** elimina la copia del navegador y la clave de la sesión; cerrar la ventana del servidor también elimina esa clave de memoria.

En Steam, tanto el perfil como **Detalles de los juegos** deben ser públicos. Si ocultas las horas, NEXUS no podrá mostrar esos datos. Importar un perfil público no verifica su propiedad y no concede acceso a datos privados. No requiere contraseña ni inicio de sesión en NEXUS.

## Qué datos son reales

### Logros y rendimiento

- **Analizar hasta 10 juegos** consulta secuencialmente los juegos sin analizar del filtro actual. **Detener cola** conserva lo consultado y espera a que termine el juego en curso. Al salir de la página se detiene la cola; un error de conexión también la detiene.
- En los detalles puedes buscar logros, filtrar pendientes/conseguidos y ordenar por rareza o fecha. Las listas se muestran en bloques de 50.
- **Actualizar logros** vuelve a consultar Steam. Las consultas normales comparten una caché de cinco minutos; actualizar la evita. Si sigue abierto un servidor de la entrega anterior, NEXUS renueva la importación del mismo perfil para refrescar su caché sin cerrar la sesión.
- Actualizar la biblioteca del mismo perfil conserva los análisis guardados, con su fecha de consulta. Para refrescarlos, utiliza el botón del juego. Cambiar a otro perfil no copia sus análisis.
- El ranking distingue logros pendientes de consulta de logros no disponibles. Al abrir una biblioteca guardada, NEXUS valida cada análisis y recalcula sus contadores; si está dañado, permite consultarlo de nuevo sin descartar los demás juegos.
- **Desconectar y borrar datos** borra la biblioteca y las notas del navegador aunque el servidor no responda. Si no puede confirmar el cierre de la sesión del servidor, muestra un aviso para cerrar su ventana y retirar la clave de memoria. Si el navegador impide borrar sus datos, informa del fallo en lugar de anunciar éxito.
- Ajustes incluye modo ligero (sin sombras, filtros ni animaciones), desactivar portadas y bloques de 12/24/48 juegos. Afectan al navegador, no a los FPS de los juegos. Desactivar portadas evita descargarlas y reduce el tamaño de las tarjetas.

La biblioteca, horas totales y horas de las dos últimas semanas vienen de Steam. Los logros se consultan por juego, bajo petición, para evitar cientos de llamadas innecesarias. El resumen cuenta **solo juegos analizados** y muestra cuántos faltan. Un juego sin datos disponibles nunca se trata como completado o como cero logros. El 100 % se refiere a logros, no al progreso de la historia.

Los pendientes más comunes y el logro conseguido más raro se calculan con los porcentajes globales de Steam. Rareza no equivale a dificultad. NEXUS oculta la descripción de logros secretos todavía bloqueados cuando Steam los marca como ocultos. No hay recomendaciones de IA pagada ni llamadas a servicios externos para el análisis.

La copia de biblioteca, análisis, favoritos y objetivos se conserva en localStorage. La clave introducida en el formulario solo vive en la memoria del servidor local y se utiliza en consultas HTTPS a Steam. No se devuelve al navegador, no se escribe en archivos y no aparece en errores. Para uso avanzado, se admite `STEAM_API_KEY` en `.env` (ignorado por Git); en ese caso tú eliges guardar la clave en un archivo local, y desconectar no elimina ese archivo.

El componente solo escucha en **127.0.0.1** y rechaza solicitudes POST desde otros sitios. No está preparado para alojarse en un servidor público multiusuario.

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

Sin un perfil importado, los cuatro juegos, horas y logros de la demo son ejemplos. Cuando se importa Steam, las pantallas usan los datos de esa biblioteca y dejan de mostrar las estadísticas ficticias. No se lanzan ni descargan juegos. No hay servicios de pago ni analítica.

## Comprobar el proyecto

`pnpm build` verifica TypeScript y genera la web de producción en `dist/`.

`pnpm preview` sirve esa versión de producción para revisarla localmente.

`pnpm start` inicia la versión con conexión a Steam, después de generar el build. `pnpm dev` solo sirve la interfaz para desarrollo; para probar la API utiliza `pnpm start`.

`pnpm test:server` comprueba validación de perfiles, bibliotecas privadas/vacías, normalización de logros, spoilers, fallos de red, caché, rechazo de orígenes externos, juegos ajenos y desconexión. Las pruebas usan respuestas controladas; no consumen la API de Steam ni requieren una clave real. Las pruebas de navegador de Steam también usan respuestas de prueba y verifican importación, análisis, favoritos persistentes, privacidad y borrado de datos en escritorio/móvil.

Las pruebas de navegador se ejecutan con `pnpm exec playwright install chromium` y `pnpm test:e2e` después del build. Verifican búsqueda, filtros, detalles, navegación, ajustes persistentes y ausencia de errores de JavaScript en escritorio y móvil. GitHub Actions guarda capturas de las cuatro pantallas en el archivo descargable `nexus-browser-review` durante siete días.

GitHub Actions ejecuta el build en cada propuesta de cambios. Revisa el resultado de **Build NEXUS** antes de aceptar una propuesta. La rama principal solo incorpora los cambios cuando se fusiona la propuesta de revisión.

## Archivos principales

- `src/App.tsx`: pantallas, navegación y datos de ejemplo.
- `src/styles.css`: diseño, ilustraciones y adaptación a móviles; importa Tailwind y utiliza sus utilidades de composición.
- `vite.config.ts`: configuración de React y Tailwind.

## Alcance de Genesis

Importación de perfiles públicos de Steam; sin autenticación OpenID ni sincronización automática. Se actualiza la biblioteca con el botón de la conexión y se consulta cada juego manualmente. Los datos pueden estar limitados por privacidad y disponibilidad de Steam. La prueba con una cuenta real requiere una clave real introducida por su usuario. No incluyas contraseñas ni claves de acceso en este repositorio.
