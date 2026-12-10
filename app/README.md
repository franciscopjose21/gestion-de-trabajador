# Gestion-de-Trabajadores V16

Version 16.0.0. Esta version elimina el login simulado, aplica RBAC en backend, separa el modulo de reportes, sincroniza modelos con rutas y endurece refresh tokens/2FA.

## Configuracion
1. Copiar `.env.example` a `.env`.
2. Definir `MONGODB_URI` y un `JWT_SECRET` aleatorio de minimo 32 caracteres.
3. Instalar dependencias con `npm ci`.
4. Ejecutar `npm start`.

No se distribuyen credenciales de prueba ni secretos reales.

# 🏗️ gestor-de-trabajadores v14 - Sistema de Gestión de Trabajadores

[![Version](https://img.shields.io/badge/version-14.0.0-blue.svg)](https://github.com/gestor-de-trabajdres/gestor-de-trabajdres-v14)
[![Node.js](https://img.shields.io/badge/node-18+-green.svg)](https://nodejs.org)
[![MongoDB](https://img.shields.io/badge/mongodb-6+-green.svg)](https://mongodb.com)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Sistema integral para la administración de nóminas, asignaciones, personal y recursos humanos de gestor-de-trabajdres.

## 📋 Tabla de Contenidos

- [Requisitos](#-requisitos)
- [Instalación Rápida](#-instalación-rápida)
- [Configuración](#-configuración)
- [Usuarios de Demostración](#-usuarios-de-demostración)
- [Estructura del Proyecto](#-estructura-del-proyecto)
- [API Endpoints](#-api-endpoints)
- [Guía de Despliegue](#-guía-de-despliegue)
- [Guía de Seguridad](#-guía-de-seguridad)
- [Troubleshooting](#-troubleshooting)
- [Changelog](#-changelog)
- [Tecnologías](#-tecnologías)
- [Licencia](#-licencia)

---

## 📋 Requisitos

- Node.js 18+ (recomendado 20 LTS)
- MongoDB 6+ (local o Atlas)
- npm 9+ o yarn 1.22+
- 4GB RAM mínimo (8GB recomendado)
- 10GB espacio en disco

### Dependencias del Sistema

```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install -y build-essential

# Hostinger (VPS)
# Ya vienen preinstaladas las herramientas necesarias

## V16 - segundo bloque de endurecimiento

- Auditoría con acciones/entidades ampliadas, redacción de secretos y límites de consulta.
- Nómina con configuración versionada por vigencia, UVT y tabla de retención configurables; cada liquidación guarda la versión usada.
- Aislamiento multiempresa mediante `tenantId` y contexto por sesión; incluye migración inicial con `npm run migrate:tenants`.
- DIAN no simula aceptación: requiere proveedor explícitamente configurado.
- Uploads endurecidos y protegidos detrás de autenticación.
- Geolocalización solo en eventos de login, no en cada request.
- Rate limiting y detección básica de fuerza bruta.
- Request ID, health/readiness y apagado ordenado.
- Frontends legacy ya no cargan datos ficticios como fuente inicial; las estadísticas simuladas fueron eliminadas.

### Migración de empresas
1. Crear/seleccionar la empresa principal.
2. Ejecutar `npm run migrate:tenants`.
3. Copiar el `_id` mostrado a `DEFAULT_TENANT_ID`.
4. Reiniciar el backend.
5. Crear usuarios/empresas adicionales desde un flujo administrativo controlado.

## V16 — bloque 21-30

Este paquete añade controles de integridad y protección de datos: DTO/proyección de trabajadores, protección contra mass-assignment, uploads privados por tenant, firmas básicas de archivos, backups cifrados, seed destructivo con doble protección, limpieza de dependencias, utilidades XSS en frontend, contratos de email/correo normalizados y auditoría estática de seguridad.

### Seed
No ejecutar el seed en producción. En desarrollo requiere `SEED_CONFIRM=gestor-de-trabajdres_SEED_V16` y `BACKUP_ENCRYPTION_KEY`.

### Archivos
Los archivos empresariales se sirven únicamente por `/api/files/:kind/:filename`; `/uploads` no es un recurso público.


## Bloque de mejoras 31–40
Se añadió aislamiento tenant de defensa en profundidad, índices únicos multiempresa, migración de índices, límites de body, rate limiting específico para refresh/recuperación, manejo de errores 409/400 y reducción de exposición en autenticación. Antes de producción ejecutar las migraciones en MongoDB controlado.

## Bloque 41–50 — endurecimiento adicional

La versión V16 incorpora además el bloque 41–50 de mejoras: reset administrativo sin contraseñas fijas, invalidación de sesiones al cambiar contraseña, endurecimiento de configuración de producción, arranque condicionado a MongoDB, escape de búsquedas regex, paginación acotada, ordenamiento controlado, validación de fechas de auditoría, headers de archivos privados y limpieza de sesiones/dispositivos antiguos.

Auditoría: `AUDITORIA-V16-41-50-MEJORAS.md`.
