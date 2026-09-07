# @koko/shared

Contratos compartidos entre servicios.

- Tipos TypeScript para frontend
- Esquema basico de entidades de dominio

La prueba `free_trial` permite cursar y completar únicamente la primera clase
completa del curso Fundamentos del Lenguaje C para Sistemas Operativos
(`c-os-fundamentals-2026`), con todas sus lecturas, quizzes y práctica de código.
Las demás clases, los demás cursos y los parciales de Koko Lab requieren un plan
de pago activo. Acceder a contenido bloqueado, guardar progreso fuera de esa clase
o usar endpoints de Koko Lab devuelve HTTP 403 con `UpgradeRequiredResponse`.
La interfaz muestra el modal de mejora de plan. Las respuestas de contenido
autorizado usan `Cache-Control: private, no-store`.

`PATCH /auth/membership` solo permite seleccionar `free_trial`. Los planes de pago
se activan mediante el pago confirmado o la administración autorizada; seleccionarlos
directamente devuelve HTTP 403 con `code: "payment_required"`.
