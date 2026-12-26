# La Fábrica de Estrellas · Pricila

Una experiencia navideña 3D, personalizada para Pricila.
La animación principal dura 24 segundos. El árbol nace de decenas de miles de puntos animados, tiene ramas, una guirnalda de geometría 3D, esferas, luces, regalos, bastones de caramelo y una estrella que da paso a fuegos artificiales. La música es una melodía original sintetizada en tiempo real mediante Web Audio.

## Abrir el regalo en tu ordenador

1. Extrae todos los archivos del ZIP conservando sus carpetas.
2. Abre `index.html` con Chrome, Edge, Firefox o Safari actualizado.
3. Pulsa **Abrir mi regalo**. La música comienza tras ese gesto; puedes silenciarla arriba a la derecha.
4. Al final, arrastra el árbol para cambiar la perspectiva, toca un adorno, pide un deseo o lee la carta.
5. Si tu navegador no es compatible con WebGL, el botón permite pasar a `version-ligera.html`.

No necesitas instalar Node, Python, un servidor ni conexión a Internet para abrir la versión ya compilada.
El navegador debe tener JavaScript y WebGL2 habilitados.

## Publicar en GitHub Pages (sin compilar nada)

1. Crea un repositorio público (por ejemplo, `navidad-pricila`).
2. Sube **el contenido de esta carpeta**, no el archivo ZIP. Conserva el archivo `index.html`, `styles.css`, `app.bundle.js`, `assets`, `.nojekyll` y `version-ligera.html` en las rutas correctas.
3. Abre **Settings > Pages**, selecciona **Deploy from a branch**, rama **main**, carpeta **/(root)** y guarda.
4. Espera a que GitHub termine el despliegue y comparte la URL que aparezca en la configuración.

Ejemplo de URL: `https://oraclesupreme63-droid.github.io/navidad-pricila/`.

Importante: GitHub Pages normalmente es público; cualquier persona con el enlace puede ver el regalo.

## Sorpresa de cumpleaños

El enlace principal comprueba la fecha local del dispositivo. Cada **4 de enero** abre `cumpleanos.html`; al terminar ese día vuelve a la experiencia habitual, incluso si la pestaña permanece abierta. Para revisar la sorpresa antes de la fecha, abre `cumpleanos.html?preview=1`.

La página de cumpleaños muestra un aviso al abrirse. También puede mostrar una notificación del navegador cuando la visitante autorice ese permiso. GitHub Pages no envía SMS por sí mismo; para programar un mensaje de texto hace falta un servicio de envío conectado.

## Estructura

- `index.html`: contenido, dedicatoria y carta.
- `styles.css`: composición, tipografía y diseño responsive.
- `src/scene.js`: WebGL/Three.js, geometría procedimental, animaciones y efectos.
- `src/audio.js`: composición musical original con Web Audio.
- `src/app.js`: capítulos, controles, reacciones y gestión del estado.
- `app.bundle.js`: aplicación compilada y minificada con Three.js incluido; es lo que ejecuta el navegador.
- `version-ligera.html`: experiencia Canvas 2D/3D proyectada de respaldo.
- `assets/star.svg`: icono original.
- `LICENSE-THREE.txt`: licencia MIT de la librería Three.js.

## Edición para desarrolladores

Cambia la carta y los nombres estáticos en `index.html`. Cambia los mensajes dinámicos, los deseos y los capítulos en `src/app.js`.
Para modificar la animación, trabaja en `src/scene.js`. No edites directamente el archivo minificado.

Si cambias archivos de `src/`, recompila:

```bash
npm install
npm run build
```

Luego publica los archivos actualizados. La compilación usa esbuild; el navegador no necesita NPM ni ningún CDN.

## Accesibilidad y seguridad

La música puede silenciarse. Se respeta la preferencia de movimiento reducido, mostrando directamente el resultado final. Hay navegación por teclado y un botón para saltar al final. No usa cámara, micrófono, seguimiento ni servicios externos.
