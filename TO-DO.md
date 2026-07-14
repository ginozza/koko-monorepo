# Koko — Lista de pendientes

> Actualizado: 2026-07-13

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

- [ ] Sistema de recuperación de contraseña funcional (requiere configurar SMTP)
- [ ] Unificar sistema de toasts (elegir entre shadcn toast y sonner)
- [ ] Extraer componente `EmptyState` para todos los mensajes "sin datos"
- [ ] Tests end-to-end para el flujo de creación y aprobación de cursos
- [ ] Paginación en el catálogo de cursos
