# Versionado de documentos legales

El contenido, versión, URL y hash de un documento publicado son inmutables.
Cada cambio crea una versión nueva en una migración; únicamente su estado puede
pasar de `published` a `superseded` al publicar el reemplazo.

## Publicar una versión

1. Actualiza el contenido de `apps/web/src/pages/Terms.tsx` o
   `apps/web/src/pages/Privacy.tsx` y muestra la nueva versión en su
   encabezado.
2. Calcula el hash SHA-256 del archivo publicado.
3. Crea una migración que, dentro de una transacción, marque la versión
   publicada anterior como `superseded` y agregue la nueva fila como
   `published`.
4. Marca `requires_reacceptance = TRUE` solo si el cambio altera
   obligaciones contractuales, finalidades de tratamiento o derechos del
   titular. Ese valor bloquea las rutas autenticadas hasta que se acepte la
   nueva versión.

Ejemplo de hash en PowerShell:

```powershell
(Get-FileHash apps/web/src/pages/Terms.tsx -Algorithm SHA256).Hash.ToLower()
```

La tabla `user_legal_acceptances` conserva una fila por aceptación con el
usuario, versión, hash, fecha, fuente y evidencia técnica. Nunca se borra como
parte de una actualización de documento.
