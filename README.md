# 🥫 Despensa de casa

App web para controlar lo que tienes en casa, lo que está a punto de caducar y lo que hay que comprar.
Funciona en el móvil y en el ordenador, **sin conexión**, y se puede instalar como una app más.
Tus datos se guardan solo en tu dispositivo: no hay servidor, ni cuentas, ni publicidad.

## Funciones

**Despensa**
- Alta rápida: escribes el producto y pulsas Intro. Sugiere sola la **categoría, la unidad y dónde se guarda** (Despensa, Nevera, Congelador u Otro) a partir de un diccionario de más de 150 productos habituales y de lo que ya has usado.
- Si el producto ya existe, **suma la cantidad** (y convierte g↔kg y ml↔l).
- Botones + y − para ajustar cantidades (de 0,5 en 0,5 para kg y l; de 100 en 100 para g y ml).
- Datos opcionales: **fecha de caducidad, stock mínimo, precio y nota**.
- Buscador, **filtros** por ubicación y por estado (agotados, bajo mínimo, caducan pronto) y **orden** por nombre, caducidad, cantidad o cambios recientes.
- Todo lo que borras se puede **deshacer**.

**Lista de la compra**
- **Sugerencias automáticas** con lo agotado o por debajo de su stock mínimo (con la cantidad que falta).
- Botón de carrito en cada producto para mandarlo a la lista.
- Marcas lo que vas metiendo en el carro y, al terminar, **«Guardar en la despensa»** suma todo de golpe.
- **Total estimado** de la compra si los productos tienen precio.
- **Enviar la lista** por WhatsApp, correo, etc., ordenada por categorías.

**Caducidad**
- Vista con lo **caducado, lo de hoy y mañana, lo de los próximos días** y lo de más adelante.
- Aviso en la pantalla principal y contador en la pestaña.
- Botón «Gastado» para dar salida rápida a un producto.

**Más**
- Resumen: productos, agotados, bajo mínimo, caducan pronto, reparto por categoría y valor estimado.
- **Compartir la despensa por enlace** (los datos viajan comprimidos dentro del propio enlace; quien lo abre puede sustituir o combinar con la suya).
- **Copia de seguridad** en JSON, **exportación a Excel/Numbers (CSV)** e importación (también acepta las copias de la versión anterior, el artefacto «Despensa de casa»).
- Gestión de categorías: crear, renombrar, ordenar y eliminar.
- Tema claro, oscuro o automático y días de antelación para los avisos.
- Atajos de teclado: `/` buscar · `N` nuevo producto · `1`–`4` pestañas · `Esc` cerrar.

## Despensa compartida (sincronizada)

Varias personas pueden llevar **la misma despensa**: lo que uno añade, gasta o compra le aparece al otro en unos segundos (la app comprueba cambios cada 8 segundos mientras está abierta, y al volver a ella).

1. En **Más → Despensa compartida**, pulsa **Crear despensa compartida**.
2. Pulsa **Invitar a alguien** y envía el enlace por WhatsApp.
3. Quien lo abra se une a la despensa. Si tiene la app instalada en el iPhone, que abra la app, vaya a **Más** y pegue el enlace en «¿Te han invitado?».

Detalles técnicos:
- Los datos se guardan en Supabase (proyecto `nutriluisfer`, tabla `despensa_hogares`). La tabla no se puede leer directamente: solo con las funciones `despensa_leer`, `despensa_rev`, `despensa_crear` y `despensa_guardar`, que exigen el código secreto de cada despensa.
- La clave que aparece en `app.js` es la «publishable», pensada para ir en el navegador; no da acceso a nada más del proyecto.
- Sin conexión la app sigue funcionando y envía los cambios al volver. Si dos personas cambian cosas a la vez, se juntan: gana el cambio más reciente de cada producto.
- Cualquiera con el enlace de invitación puede ver y cambiar esa despensa: compártelo solo con quien quieras.

## Publicarla gratis en GitHub Pages

1. Crea una cuenta en [github.com](https://github.com) si no tienes.
2. Pulsa **New repository**, ponle de nombre `despensa`, márcalo como **Public** y créalo.
3. En el repositorio vacío, pulsa **uploading an existing file**, selecciona **todos los archivos** de esta carpeta (en el Finder: <kbd>⌘</kbd>+<kbd>A</kbd>) y arrástralos. Pulsa **Commit changes**.
4. Ve a **Settings → Pages**. En *Source* elige **Deploy from a branch**, rama **main** y carpeta **/ (root)**. Guarda.
5. En uno o dos minutos la app estará en `https://TU-USUARIO.github.io/despensa/`. Ese es el enlace para compartir.

### Instalarla en el móvil
- **iPhone (Safari):** abre el enlace → botón Compartir → **Añadir a pantalla de inicio**.
- **Android (Chrome):** menú ⋮ → **Instalar aplicación**.
- **Mac:** en Safari, Archivo → **Añadir al Dock**; en Chrome, el icono de instalar de la barra de direcciones.

### Publicar cambios
Sube los archivos modificados al repositorio y, en `sw.js`, cambia el número de `CACHE` (por ejemplo `despensa-v2.0.2`) para que los móviles que ya la tienen instalada descarguen la versión nueva.

## Probarla en el ordenador
Abre `index.html` con doble clic: funciona, aunque sin modo sin conexión. Para probarla tal como quedará publicada, abre Terminal en esta carpeta y ejecuta:

```bash
python3 -m http.server 8000
```

y entra en <http://localhost:8000>.

## Privacidad
- Los datos se guardan en el `localStorage` del navegador de cada dispositivo. Cada persona que abra el enlace tiene **su propia despensa**.
- Para pasar los datos a otro dispositivo usa «Compartir despensa» o la copia de seguridad.
- Si borras los datos del navegador, se borra la despensa: descarga una copia de vez en cuando (la app te lo recuerda).

## Estructura

Todos los archivos están en la misma carpeta, sin subcarpetas, para poder subirlos de una vez desde la web de GitHub.

```
index.html             Estructura de la página
styles.css             Estilos (claro/oscuro, móvil primero)
app.js                 Lógica de la app y sincronización
inicial.js             Productos con los que empieza la despensa la primera vez
productos.js           Diccionario de productos para las sugerencias
manifest.webmanifest   Datos para instalarla como app
sw.js                  Service worker (modo sin conexión)
icon*.png, icon.svg    Iconos de la app
```

Sin dependencias ni proceso de compilación: HTML, CSS y JavaScript.

## Licencia
MIT. Úsala, cámbiala y compártela libremente.
