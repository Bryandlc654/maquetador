# Reparentado por teclado (WCAG 2.5.7) — 1.6.0

## Atajos
- **Ctrl+Mayús+→**: “Mover dentro del contenedor anterior”.
- **Ctrl+Mayús+←**: “Mover fuera al siguiente contenedor”.
- Se mantienen Alt+↑/↓ (hermanos) y el resto de atajos.
También están en la command palette (`Finder`) y en el menú contextual del canvas (Shift+F10 o tecla Menú). Ayuda: línea de atajos de la selección múltiple y `title` del canvas.

## Reglas
Helper puro `reparentElement` en `src/utils/elementTree.ts`:
- **Dentro**: toma el hermano anterior más cercano que sea Section/Container/Componente y no esté bloqueado; inserta como último hijo. Sin candidato, no hace nada.
- **Fuera**: sube un nivel y coloca el elemento justo después de su contenedor. En la raíz no hace nada.
- Bloqueos: no mueve el elemento bloqueado, ni lo mete en un contenedor bloqueado, ni lo saca de un padre bloqueado.
- No cruza la raíz de la página (límite de plantilla/popup) ni usa tipos sin hijos. El árbol original no se muta y devuelve `parentId`/`fromParentId` para el anuncio.

## Historial y estado
Cada movimiento llama a `pushHistory()` antes de aplicar (Ctrl+Z/Ctrl+Y lo revierten), marca `SET_DIRTY` y el autosave sigue normal.

## Foco y anuncio
La selección pasa al elemento movido. El foco vuelve al `treeitem` si estaba en Estructura; si no, al nodo del canvas (`data-el-id`). El toast global (`role="status"`, `aria-live="polite"`) anuncia “Elemento movido dentro/fuera de …” con el tipo del contenedor.

## Archivos
`elementTree.ts` (helper), `App.tsx` (handler, atajo, comandos Finder, `onReparent`), `Canvas.tsx` (ítems del menú), `Sidebar.tsx` (ayuda) y este informe.

## Pruebas
Sin runner JS en el repo: la lógica se extrajo y se validó con un arnés temporal (esbuild + Node) sobre el módulo real, **10/10** casos (dentro, salto de no contenedores, sin contenedor, fuera, raíz, bloqueados de elemento/destino/padre, no encontrado, inmutabilidad). El arnés no se añadió al repositorio.

## Comandos
- `npx tsc --noEmit`: OK.
- `npm run build:wp`: OK (CSS 98,87 kB).
- `npm test`: 58 PHP OK / 0 fallos, 46/46 principios.

## Riesgos
- “Dentro” añade al final: puede requerir Alt+↑/↓ para afinar el orden.
- Los Componentes cuentan como contenedores (igual que `isNestableElement`).
- Si la fila destino queda en una rama colapsada de Estructura, no hay nodo para devolver el foco (el movimiento sí se aplica y se anuncia).
- Flechas físicas: en RTL dentro/fuera no se invierte el significado.
- Sin navegador: queda la prueba manual de teclado y lector.
