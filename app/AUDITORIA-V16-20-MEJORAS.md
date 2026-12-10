# Auditoría V16 — mejoras 11 a 20

## Resultado
Se revisaron específicamente las diez áreas añadidas sobre V16: auditoría, configuración versionada de nómina, frontend sin datos ficticios, multiempresa, DIAN, uploads, geolocalización, fuerza bruta, rate limiting/proxy y observabilidad/health/shutdown.

### Correcciones verificadas
- Auditoría: nuevas acciones/entidades, límites de consulta, fechas y redacción de secretos/tokens.
- Nómina: todas las rutas de liquidación usan `liquidarMensualAsync`; la liquidación conserva versión, ID y fecha de vigencia de la configuración utilizada. UVT y tabla de retención son configurables. En producción no se permite liquidar sin configuración vigente.
- Frontend: eliminados datos ficticios de carga inicial, rankings aleatorios y acciones de eliminación marcadas como simuladas. La sesión oficial sigue siendo `Gestor-de-Trabajadores_v16_session`.
- Multiempresa: `tenantId` + `AsyncLocalStorage` + plugin Mongoose para find/findOne/update/delete/distinct/aggregate/save; script de migración incluido.
- DIAN: el módulo ya no inventa una aceptación. Sin proveedor configurado devuelve error `DIAN_PROVIDER_NOT_CONFIGURED`; con proveedor configurado transmite al endpoint configurado y conserva respuesta.
- Uploads: SVG eliminado de fotos y nombres de archivos no dependen del nombre original; `/uploads` requiere autenticación.
- Geolocalización: la llamada externa quedó restringida al login y se omite para IPs locales/privadas.
- Seguridad: rate limit por IP+usuario, detección de intentos repetidos en memoria y `trust proxy` configurable.
- Observabilidad: request ID, `/api/health/live`, `/api/health/ready`, health con estado real y apagado ordenado.

## Hallazgos adicionales corregidos durante la auditoría
- El plugin multiempresa inicialmente no cubría agregaciones; se añadió `pre('aggregate')`.
- La primera implementación del plugin usó `schema.plugin` con nombres de variables distintos; se corrigieron los ocho modelos.
- La configuración versionada inicialmente no conservaba el final de vigencia anterior; ahora `effectiveTo` se cierra al crear una nueva versión.
- El cálculo de retención configurable necesitaba recibir UVT y devolver el mismo contrato de objeto que la ruta esperaba; corregido y probado.
- El rate limiter usa `ipKeyGenerator` para compatibilidad IPv6.

## Limitación de pruebas
No hay una instancia MongoDB disponible en el entorno de auditoría. Por eso se pudieron comprobar sintaxis, carga de modelos, carga del servidor, endpoints de health y cálculos aislados, pero no un CRUD real multiempresa contra dos tenants ni un login/refresh real contra MongoDB. El endpoint readiness correctamente devuelve 503 cuando MongoDB está desconectado.
