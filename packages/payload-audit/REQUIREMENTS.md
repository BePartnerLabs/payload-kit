# Requisitos — @be-partner-labs/payload-audit

Verificado: 2026-12-24

- `payload` `^3.94.0 || ^4.0.0-beta.15` (peer; solo tipos). Sin migraciones ni cambios en la config: es una función para un test.
- Un test que importe la config del sitio (`@payload-config`), como los de integración. Corre sin base de datos, salvo que alguna función de acceso use de `req.payload` algo más que `config` y `collections`: en ese caso, pasar `{ payload }` de un `getPayload` de test.

## Qué preguntarle al cliente

- Qué contenido es público a propósito (páginas publicadas, media, catálogo) y qué formularios reciben envíos sin sesión.
- Si los clientes tienen cuenta: qué pueden ver y editar con su sesión, para declararlo como persona.
- Si el sitio usa MCP: quién lo usa y con qué tools propias. En Payload 4 entra cualquiera con sesión si no se limita.
- Si algún dato personal se publica a propósito (p. ej. el email de contacto de una persona del equipo).
- Si alguien consume la API GraphQL; si no, se apaga.
