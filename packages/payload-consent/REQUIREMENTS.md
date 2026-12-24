# Requisitos — @be-partner-labs/payload-consent

Verificado: 2026-12-24

- `payload` `^3.94.0 || ^4.0.0-beta.15`, `react` `^19` y, para `/next`, `next` `>=16.4.0 <17` (peers).
- Los textos del banner en el sitio (site texts o next-intl), en cada idioma.
- La colección `consent-logs` es nueva: generar y correr la migración.
- Un limitador para el endpoint público (`rateLimit`), idealmente además de una regla en el firewall de la plataforma.
- Una página de política de cookies a la que enlazar desde el banner.

## Qué preguntarle al cliente

- Qué herramientas ponen cookies que no son estrictamente necesarias (Google Analytics, pixel de Meta, chat, mapas) y en qué categoría va cada una.
- El texto de la política de cookies, validado por su asesor legal, y cuándo cambia (cada cambio sube `policyVersion`).
- Si alguien necesita revisar el log de consentimientos y quién. Por defecto, solo quien puede entrar al admin.
