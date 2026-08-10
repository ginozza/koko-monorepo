# Koko — Lista de pendientes

> Actualizado: 2026-08-10

## Admin — Mejoras pendientes

### 1. Visualización de contenido de clases y evaluaciones

Actualmente el admin puede ver una vista previa del curso (título, clases, actividades) desde el panel de propuestas con el botón 👁. Pero no puede ver:

- El contenido detallado de cada actividad (lecturas, ejercicios, tests)
- Las respuestas correctas de quizzes
- El código de los ejercicios
- Las pruebas automáticas (test cases)

**Ideal:** Que al hacer click en una actividad dentro del preview, se expanda mostrando todo el contenido real de la misma.

### 2. Editar descripciones de ramas desde el panel admin

Actualmente las ramas (Learning Paths) se crean desde Admin > Contenido LMS > Crear > Nueva Rama. Pero una vez creadas:

- No hay forma de **editar** el título, descripción, nivel de una rama existente
- No hay forma de **listar** las ramas existentes para gestionarlas

**Ideal:** Una sección en el panel admin que liste todas las ramas con botones para editar y eliminar.

### 3. Crear y borrar ramas desde el panel admin

- **Crear:** Ya funciona (Admin > Contenido LMS > Crear > Nueva Rama)
- **Borrar:** No implementado. No hay botón para eliminar una rama y todos sus cursos asociados.

**Ideal:** Agregar un botón de eliminar con confirmación en el listado de ramas. Validar que no tenga cursos activos antes de borrar.

### 4. Sistema de imágenes y almacenamiento de assets para cursos

Actualmente las imágenes en el contenido de cursos solo funcionan por **hotlinking de URLs externas** con sintaxis markdown `![alt](https://...)`. No hay sistema de upload, almacenamiento, ni CDN para assets.

**Lo que falta:**

- **Endpoint de upload de imágenes** — `POST /api/instructor/upload` o similar para que instructores suban imágenes desde el editor de cursos
- **Almacenamiento** — integrar con Bunny Storage (ya hay credenciales en `.env.example`), S3, o Cloudflare R2 para persistir los blobs
- **CDN para servir imágenes** — servir las imágenes subidas desde un dominio público con cacheo
- **Campo `imageUrl` en actividades** — actualmente ninguna actividad tiene campo de imagen. Las imágenes solo funcionan dentro de `readingContent` (markdown) en `reading`, `code`/`lab` y `forum`. Los tipos `mcq`, `true_false`, `fill_blank`, `short_answer`, `output_prediction`, `matching`, `exam`, `project` **no pueden mostrar imágenes** porque usan `renderLatex` o texto plano, no `renderMarkdown`
- **Extender `renderLatex`** o migrar esos tipos a `renderMarkdown` para que soporten `![alt](url)` en enunciados, opciones, y explicaciones
- **UI de subida en el editor** — botón para seleccionar/imagen desde ClassEditor, insertar automáticamente en el campo de contenido, mostrar preview
- **Validación en import JSON** — soportar URLs de imagen en el validador y en la guía de formato

**Prioridad:** Alta. Sin esto, los cursos dependen de URLs externas que pueden romperse, y la mitad de los tipos de actividad no pueden incluir imágenes en sus enunciados.

---

## Bugs

### Página en blanco en el curso publicado (`/courses/{id}/info`)

**Síntoma:** Al hacer click en "Ver más" en el curso "Introducción a Compiladores" desde Rutas, la página carga solo el fondo. No se ve nada del contenido del curso.

**Diagnóstico:** La API del curso (`GET /guided-courses/{id}`) ya devuelve los datos correctos (título, descripción, 5 módulos). Pero la página de detalle del curso (`CourseInfo.tsx`) probablemente hace llamadas adicionales a endpoints de módulos/lecciones/contenido que pueden estar fallando por los mismos vicios de esquema que ya corregimos en `ListGuidedCourses` y `GetGuidedCourse`.

**Tareas:**
- [ ] Revisar `CourseInfo.tsx` para identificar todas las llamadas API que hace
- [ ] Verificar que cada endpoint llamado funcione correctamente con el curso publicado
- [ ] Corregir queries que todavía usen columnas inexistentes (como `ordinal` en vez de `order`, `skill_rewards`, etc.)
- [ ] Verificar que la página renderiza correctamente con módulos, lecciones y actividades

---

## Mejoras generales (backlog)

- [x] Sistema de recuperación de contraseña funcional (requiere configurar SMTP) ✅
- [x] Tests end-to-end (Playwright — 15 tests: auth flows, content management, course workspace) ✅
- [x] Import/export de cursos en JSON con validador estricto ✅
- [x] Estándar de creación de cursos para LLMs (`CONTEXTO_CREACION_CURSOS.md`) ✅
- [ ] Unificar sistema de toasts (elegir entre shadcn toast y sonner)
- [ ] Extraer componente `EmptyState` para todos los mensajes "sin datos"
- [ ] Tests end-to-end para el flujo de creación y aprobación de cursos
- [ ] Paginación en el catálogo de cursos
- [ ] Corregir bugs de ContentManagement: `handleSubmitForApproval` (lee `editingCourse` después de que `saveEditedCourse` lo pone en null), `handleDeleteCourse` (no restaura el curso al fallar el PUT), y `level` mismatch español vs inglés
