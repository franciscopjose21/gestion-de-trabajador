# AUDITORÍA V16 — BLOQUE 31–40

## Mejoras implementadas

31. Aislamiento tenant de defensa en profundidad: el plugin ya no permite que un `tenantId` enviado por el cliente reemplace el tenant de la sesión; aplica también a `updateMany`.
32. Índices únicos multiempresa: Trabajador, Lugar, Asignación y Nómina usan índices compuestos con `tenantId`, evitando colisiones entre empresas.
33. Migraciones de tenants corregidas: `migrate-tenants.js` crea/persiste `Tenant.tenantId`; nuevo `migrate-tenant-indexes.js` elimina índices globales antiguos y sincroniza los compuestos.
34. Límite de tamaño de body configurable (`REQUEST_BODY_LIMIT`, 1 MB por defecto).
35. Rate limiting específico para refresh token y recuperación de contraseña.
36. Manejo global de errores de clave duplicada (409) y CastError (400), evitando respuestas 500 innecesarias.
37. Se elimina la exposición del email del usuario en la respuesta de login cuando requiere verificación.
38. Se reduce la diferencia temporal del login para usuarios inexistentes ejecutando una comparación bcrypt ficticia antes de responder 401.
39. Se mantiene el límite de historial de sesiones (100) y refresh tokens (10) para evitar crecimiento ilimitado de documentos de usuario.
40. Auditoría estática específica del bloque 31–40, migración ejecutable de índices y verificación de regresión estructural.

## Pruebas realizadas

- `node --check` sobre todos los archivos JavaScript reales de `backend/` y `frontend/pages/`; un archivo legacy `app/js/app.js` ya existente contiene markup HTML y no se considera código Node ejecutable.
- Auditoría estática 31–40: todas las comprobaciones del script pasan.
- Verificación de ausencia de `...req.body` en rutas backend.
- Verificación de lockfile/package consistente y `npm ci --dry-run --ignore-scripts`.
- Verificación de que los cambios de índices quedan encapsulados en una migración explícita.
- Verificación de que no se modificaron deliberadamente las funciones de negocio existentes.

## Limitación crítica

No existe una instancia MongoDB conectada dentro del entorno de auditoría. Por tanto, no se afirma una prueba runtime completa de MongoDB, login, CRUD, índices reales o aislamiento A/B contra Atlas. El URI proporcionado por el usuario contiene placeholders y no puede utilizarse como credencial real.

Antes de producción debe ejecutarse `npm run migrate:tenants` y después `npm run migrate:tenant-indexes` contra una copia/entorno controlado de MongoDB Atlas y realizar la prueba real Empresa A vs Empresa B.
