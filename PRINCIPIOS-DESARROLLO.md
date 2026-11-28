# PRINCIPIOS DE DESARROLLO — VELOCITA BUILDER

Estas reglas son obligatorias para cualquier cambio en el builder. El objetivo es
seguir siendo un page builder SSR, rápido y seguro, sin convertir el frontend en
una aplicación React.

Verificación automática:

```bash
npm run verify
```

Hace:

1. `tsc --noEmit`
2. `node scripts/verify-principles.mjs`
3. `php -l` si PHP está disponible

Si una regla se rompe, el comando falla y hay que corregirla antes de continuar.

---

## 1. Frontend SSR sin React

### Regla

- El bundle `dist-wp/velocita-builder.js` se carga **solo en wp-admin**.
- Ninguna página pública debe cargar React, ReactDOM ni el editor.
- El frontend se renderiza en PHP (`velocita_builder_render_element`).

### Cómo se verifica

`npm run verify:principles` comprueba:

- `dist-wp/velocita-builder.js` se enqueuea una sola vez.
- `velocita_builder_enqueue_public_assets` no incluye el bundle del editor.
- Los hooks públicos no apuntan a assets del editor.

### Anti-patrón

```php
// MAL: cargar el editor en el frontend
add_action( 'wp_enqueue_scripts', function () {
    wp_enqueue_script( 'velocita-app', plugins_url( 'dist-wp/velocita-builder.js', __FILE__ ) );
} );
```

---

## 2. Interactividad con CSS o JS vanilla mínimo

### Regla

- Los nuevos widgets interactivos deben resolverse con CSS o JS vanilla.
- No se permite React en frontend.
- El JS se carga **solo si el widget está presente** en la página, header,
  footer, template override o popup.
- Preferir `<details>/<summary>`, scroll-snap, checkbox hacks y transiciones CSS.

### Infraestructura existente

`velocita-builder.php` expone:

- `velocita_builder_get_context_element_trees()`
- `velocita_builder_context_has_widget( $type )`
- `velocita_builder_context_has_load_more()`
- `velocita_builder_context_has_motion()`
- `velocita_builder_context_has_viewport_animation()`

Ejemplo:

```php
function velocita_builder_mi_widget_script() {
    if ( is_admin() ) {
        return;
    }
    if ( ! velocita_builder_context_has_widget( 'mi_widget' ) ) {
        return;
    }
    // JS vanilla mínimo
}
add_action( 'wp_footer', 'velocita_builder_mi_widget_script', 999 );
```

### Anti-patrón

```php
// MAL: cargar JS en todas las páginas
add_action( 'wp_footer', function () {
    echo '<script>...</script>';
} );
```

---

## 3. CSS una sola vez por página y cacheado

### Regla

- El CSS de una página se genera al guardar/autosave.
- Se escribe en `/uploads/velocita/css/post-{id}.css`.
- Se sirve con `filemtime()` como versión.
- No se debe regenerar en cada visita salvo que el archivo no exista.

### Flujo

```text
Guardar / autosave
  -> velocita_builder_sanitize_elements()
  -> update_post_meta( _velocita_elements_json )
  -> velocita_builder_save_css_file()
  -> /uploads/velocita/css/post-{id}.css

Frontend
  -> enqueue_public_assets()
  -> _velocita_css_path + filemtime()
```

### Reglas adicionales

- La capa base (`velocita_builder_add_base_inline_css()`) se enqueuea también en
  Theme Builder aunque la página no tenga meta propio.
- Las CSS variables `--vb-*` están desactivadas por defecto
  (`velocita_emit_css_variables`). Solo se activan si un consumidor real las
  necesita.
- No duplicar una propiedad en `--vb-*` y en su propiedad CSS si no se usan las
  variables.

---

## 4. Sin estilos inline duplicados cuando existan clases/variables

### Regla

- Si un estilo se puede expresar con una clase o variable global, no se emite
  inline.
- Los estilos por elemento siguen permitidos mientras no exista un sistema de
  clases globales (P0-04 del roadmap).
- Los nuevos widgets deben preferir clases generadas + CSS cacheado frente a
  decenas de `style=""`.

### Estado actual

- El editor usa estilos por elemento.
- El generador PHP ya no duplica propiedades con variables por defecto.
- Cuando se implemente el sistema de clases, esta regla pasa a ser obligatoria
  para todos los widgets nuevos.

---

## 5. Endpoints seguros

Todo endpoint nuevo debe incluir:

1. `check_ajax_referer( 'accion', 'nonce' )` o `wp_verify_nonce`.
2. `current_user_can( 'capability', $id )` cuando aplique.
3. Sanitización de cada entrada:
   - `sanitize_text_field()`
   - `sanitize_title()`
   - `intval()`
   - `sanitize_email()`
   - `esc_url_raw()`
   - `wp_unslash()` antes de sanitizar.
4. Validación de JSON:
   - `json_decode`
   - `json_last_error()`
   - comprobar `is_array`
5. `apply_filters( 'velocita_before_save_elements', $elements )` antes de
   persistir elementos.
6. `wp_slash( wp_json_encode( $data ) )` al guardar JSON en post meta.
7. Restringir IDs:
   - verificar `post_type` antes de borrar/restaurar.
   - verificar que una revisión pertenece al post.

### Handlers públicos

Solo pueden ser públicos si:

- Tienen nonce.
- Tienen rate limit o honeypot.
- No exponen datos privados.
- No permiten escritura arbitraria.

Actualmente:

- `velocita_builder_submit_form` (formularios).
- `velocita_builder_ajax_load_more_posts` (Loop Grid, ahora con nonce).

### Verificación

El script comprueba que los 15 handlers AJAX tengan nonce y que los 13 privados
tengan capability.

---

## 6. Toda función debe funcionar en editor y frontend

### Regla

Un widget o función no está terminado si solo existe en un lado.

Checklist para un widget nuevo:

- [ ] Registro JS en `src/utils/initWidgets.ts` o `ComponentRegistry`.
- [ ] Render en `Canvas.tsx` (`renderContent`) o `ComponentRegistry.render`.
- [ ] Renderer PHP en `velocita-builder.php` (`velocita_register_widget`).
- [ ] `defaultStyles` y contenido por defecto.
- [ ] Controles de contenido en el inspector.
- [ ] Responsive y hover/active.
- [ ] Undo/redo.
- [ ] Sanitización en guardado.
- [ ] Prueba en build de producción.

El script compara automáticamente los tipos de widget del editor con los
registrados en PHP:

```text
[PASS] 8. Paridad de widgets editor ↔ PHP
       60 widgets en ambos lados
```

Si añades un widget a la paleta y olvidas el renderer PHP, el check falla.

---

## 7. Responsive, undo/redo y revisiones

### Responsive

- Los controles de estilo pasan por `updateStyle` del inspector.
- `device !== "desktop"` guarda en `style.responsive[device]`.
- `Canvas.tsx` fusiona los overrides para previsualizar.
- El generador PHP emite `@media` por breakpoint.
- Los elementos nuevos deben heredar este flujo; no crear copias manuales.

### Undo/redo

- Cambios estructurales → `pushHistory()` / `SnapshotCommand`.
- Cambios de contenido/estilo → `UpdateElementCommand`.
- No actualizar el estado directamente fuera del historial.

### Revisiones

- Guardado manual → `wp_update_post` → `post_updated` → revisión.
- Autosave no crea revisión.
- Restaurar revisión actualiza meta + CSS.
- No borrar el meta de revisiones.

El script comprueba que sigan conectados `responsiveOverrides`,
`captureRedo`, `post_updated` y `wp_restore_post_revision`.

---

## 8. No romper el flujo de WordPress

### Regla

- La row action “Editar con Velocita” debe seguir funcionando:
  `admin.php?page=velocita-builder&velocita_post_id={ID}`.
- `velocita_save_page` debe seguir creando/actualizando páginas.
- `velocita_autosave` y el REST `/velocita/v1/page/{id}` deben seguir guardando.
- El CSS debe regenerarse en cada guardado.
- No cambiar `_velocita_elements_json` por otro nombre sin migración.

### Verificación

El script comprueba row action, save, autosave, REST y persistencia del JSON.

---

## 9. Flujo recomendado para un cambio

1. Crear/ajustar el widget o endpoint.
2. Implementar editor + PHP.
3. Añadir sanitización y nonce/capability.
4. Añadir carga condicional de JS/CSS.
5. Probar responsive, undo/redo y revisión.
6. Ejecutar:

```bash
npm run verify
npm run build:wp
php -l velocita-builder.php
```

7. Actualizar `plugin-test/velocita-builder/` y el ZIP.
8. Marcar el ítem en `CHECKLIST-PARIDAD-ELEMENTOR.txt`.

---

## 10. Un solo estado, un solo renderer y un solo paquete

### Regla

- La fuente de estado son los stores de Zustand. `AppContext` es una fachada de
  compatibilidad; no se añaden reducers nuevos ni se duplican datos.
- `Canvas.tsx` es el renderer de los widgets nativos. `FormPreview` y
  `ThemePreviews` son componentes de presentacion; no se registran como un
  segundo sistema de widgets. `ComponentRegistry` queda para plugins externos.
- El PHP vive en `includes/`; el bootstrap solo define constantes y requires.
  No volver a concentrar logica en `velocita-builder.php`.
- No se versiona una copia del plugin. `npm run package:wp` compila, monta el
  staging y genera `dist-plugin/velocita-builder.zip` con separadores `/`.

### Como se verifica

`npm run verify:principles` valida la paridad de widgets, que no existan
reducers/archivos duplicados y que el ZIP sea instalable. El empaquetado falla
si detecta separadores `\` o falta un archivo esencial.

---

## 11. Excepciones intencionales

- Popups, formularios, motion y mini-carrito usan `<script>` inline minimalista.
  Está permitido porque es vanilla, pequeño y condicional.
- Los widgets actuales usan estilos inline porque aún no existe el sistema de
  clases globales (P0-04).
- `velocita_emit_css_variables` puede activarse por filtro para integraciones
  externas, pero no se activa por defecto.
