# Auditoría V16 — mejoras 21 a 30

## Base
Este paquete parte exactamente del último `GESTION-TRABAJADORES-V16.zip` que ya contenía las mejoras 1–20. No se reemplazaron los módulos de negocio anteriores; se añadieron controles y correcciones sobre las áreas nuevas.

## Diez mejoras aplicadas

### 21. Protección de datos sensibles de trabajadores
Se añadió proyección de respuesta por rol. Los perfiles que no tienen `trabajadores:read_sensitive` no reciben campos de salud, documentos, contactos de emergencia, notas internas ni otros datos sensibles. Los roles administrativos autorizados mantienen acceso.

### 22. Protección contra mass-assignment
Se eliminaron los `...req.body` de creación/actualización de trabajadores, lugares y reportes. Cada endpoint utiliza una lista explícita de campos permitidos y nunca permite sobrescribir `tenantId`, IDs internos, auditoría o campos de control desde el cliente.

### 23. Contratos de entrada más estrictos
Se añadió normalización `email -> correo` en trabajadores y validación específica para cambios de email/motivo de cambio. Se mantienen las validaciones existentes y se evita que campos desconocidos entren directamente al modelo.

### 24. Uploads privados y endurecidos
Los archivos se almacenan dentro del tenant. `/uploads` ya no se sirve como contenido estático. Los archivos empresariales se entregan por `/api/files/:kind/:filename` después de autenticación y con comprobación de ruta/extensión. Excel e imágenes tienen comprobación básica de firma binaria además del MIME/extensión.

### 25. Seed destructivo protegido
El seed requiere `SEED_CONFIRM=Gestor-de-Trabajadores_SEED_V16`, está bloqueado en producción y requiere `BACKUP_ENCRYPTION_KEY`. Los datos generados quedan asociados al tenant configurado.

### 26. Backups del seed cifrados
Los backups del seed ahora se guardan como AES-256-GCM y con permisos de archivo restrictivos. El rollback descifra el backup antes de restaurarlo. Ya no se crean backups JSON legibles con información empresarial.

### 27. Limpieza de dependencias y utilidades peligrosas
Se eliminó `socket.io`, que no tenía implementación real en el backend. `models.clearAll()` quedó deshabilitado en producción y requiere un token de confirmación adicional fuera de producción.

### 28. Limpieza de referencias legacy
Se eliminaron referencias conocidas a rutas físicas antiguas del proyecto. Las páginas utilizan rutas web relativas/absolutas válidas y se añadió una comprobación estática para evitar volver a introducir rutas del entorno de desarrollo.

### 29. Mitigación XSS en vistas API-driven
Se añadió `frontend/js/security.js` con `escapeHtml()` y se aplicó en las principales vistas de usuarios/trabajadores/auditoría que construyen HTML a partir de datos de API. Los uploads SVG siguen bloqueados desde la mejora anterior. Las plantillas estáticas no se consideran vulnerables por sí mismas.

### 30. Consistencia del contrato de datos
El frontend puede enviar `email` para trabajadores y el backend lo normaliza al campo persistente `correo`. La configuración se alinea con V16 y el ejemplo de entorno elimina duplicados. El modelo `Tenant` ahora conserva explícitamente `tenantId` además de su `_id`/slug.

## Auditoría posterior

### Comprobaciones satisfactorias
- No quedan usos de `...req.body` en backend.
- No queda CORS `origin: '*'`.
- No quedan contraseñas `123456` en configuración.
- No quedan referencias a rutas físicas `Gestor-de-Trabajadores`, `Gestor-de-Trabajadores` o `Gestor-de-Trabajadores v14/v15`.
- `socket.io` fue eliminado de `package.json` y `package-lock.json`.
- `/uploads` ya no expone archivos mediante `express.static`.
- Los archivos nuevos se guardan dentro del tenant.
- `Tenant` tiene `tenantId` explícito.
- Los nuevos archivos JavaScript pasan `node --check`.
- `package.json` y `package-lock.json` mantienen versión 16.0.0 y dependencia coherente.
- El archivo `.env.example` contiene configuración para cifrado de backups y no contiene credenciales reales.

## Pruebas ejecutadas

| Prueba | Resultado |
|---|---|
| Sintaxis de backend | PASA |
| Sintaxis de frontend JS | PASA |
| Sintaxis de scripts | PASA |
| Consistencia package/package-lock | PASA |
| Ausencia de socket.io | PASA |
| Ausencia de mass-assignment | PASA |
| CORS wildcard | PASA: no encontrado |
| Credenciales demo 123456 | PASA: no encontradas |
| Rutas físicas legacy | PASA: no encontradas |
| Protección de `/uploads` | PASA |
| Utilidad de selección de campos | PASA |
| Bootstrap de `escapeHtml` | PASA |
| Tenant schema | PASA estáticamente |
| `npm ci --dry-run` | PASA |
| `npm audit` remoto | NO VERIFICABLE en este entorno |
| Carga real de Express/Mongoose | NO VERIFICABLE en este entorno |
| CRUD real contra MongoDB | PENDIENTE de conexión MongoDB |

## Limitación del entorno
No existe una instancia MongoDB accesible desde este entorno y tampoco hay caché local completa de npm. `npm ci --offline` falla porque faltan paquetes en caché, mientras que `npm ci --dry-run` sí valida el lockfile. El intento de `npm audit` contra el servicio remoto falla por resolución de red (`EAI_AGAIN registry.npmjs.org`).

Por tanto, no se afirma que el CRUD, login, uploads y aislamiento multiempresa hayan sido probados contra MongoDB real. El código sí pasó las verificaciones estáticas disponibles.

## Resultado
Las mejoras 21–30 quedan incorporadas sin `node_modules` ni secretos locales en el ZIP. Las mejoras 1–20 se conservan como base.
