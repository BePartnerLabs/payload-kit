# @be-partner-labs/payload-site-texts

Los textos fijos del sitio (rótulos, botones, mensajes de formulario) editables desde `/admin`, sin un PR. Los archivos de mensajes del sitio (`messages/en.json`, …) siguen siendo la fuente: el global guarda **solo lo que se cambió**, en un campo `json` localizado, así que un rótulo nuevo en el código no requiere migración.

- **Validación al guardar**: las llaves `{}` cierran, las variables ICU son las mismas del original (`{name}`, `{count, plural, …}`) y el largo no se dispara (por defecto, el doble del original, mínimo 60).
- **Limpieza**: se descartan las claves que no existen o no son editables, y los textos vacíos (vaciar un campo es volver al original).
- **Caché**: el loader de `/next` lee una vez por idioma con el data cache de Next; el hook del global invalida el tag al guardar. No hay una consulta por página.
- **Nunca rompe el sitio**: si la base falla o el global no existe, el sitio muestra el texto del archivo.

No depende de ninguna librería de i18n: trabaja con árboles de mensajes ICU. Abajo, el ejemplo con `next-intl`.

## Uso

```ts
// src/siteTexts.ts — una sola definición para el plugin, el loader y el test
import { defineSiteTexts } from '@be-partner-labs/payload-site-texts'
import en from '@/messages/en.json'
import es from '@/messages/es.json'

export const siteTexts = defineSiteTexts({
  messages: { en, es }, // el primero es el idioma por defecto
  exclude: {
    sections: ['error', 'notFound'], // secciones que no pasan por el admin
    keys: /\.(metaTitle|metaDescription)$/, // o una función (key) => boolean
  },
})

export const siteTextsTabs = [
  { id: 'general', label: { en: 'General', es: 'General' }, sections: ['nav', 'footer'] },
  { id: 'forms', label: { en: 'Forms', es: 'Formularios' }, sections: ['form'] },
]
```

```ts
// payload.config.ts
import { siteTextsPlugin } from '@be-partner-labs/payload-site-texts'
import { revalidateSiteTexts } from '@be-partner-labs/payload-site-texts/next'

plugins: [
  siteTextsPlugin({
    texts: siteTexts,
    tabs: siteTextsTabs,
    afterChange: [revalidateSiteTexts()],
    overrides: { admin: { group: 'Config' } },
  }),
]
```

```ts
// src/i18n/request.ts (next-intl)
import { createSiteTextsLoader } from '@be-partner-labs/payload-site-texts/next'
import config from '@payload-config'
import { getRequestConfig } from 'next-intl/server'
import { getPayload } from 'payload'

const loader = createSiteTextsLoader({
  payload: () => getPayload({ config }),
  texts: siteTexts,
  onError: (error) => console.warn('site texts', error),
})

export default getRequestConfig(async ({ requestLocale }) => {
  const locale = siteTexts.resolveLocale(await requestLocale)
  const base = (await import(`@/messages/${locale}.json`)).default
  return { locale, messages: await loader.messages(locale, base) }
})
```

```ts
// tests/siteTexts.test.ts — falla si una sección nueva no tiene pestaña ni exclusión
import { checkTabs } from '@be-partner-labs/payload-site-texts'

it('every editable section has a tab', () => {
  expect(checkTabs(siteTexts, siteTextsTabs)).toEqual({
    unlisted: [],
    duplicated: [],
    unknown: [],
    unlabeled: [],
  })
})
```

## Opciones

**`defineSiteTexts`**: `messages` (por idioma), `defaultLocale` (por defecto el primero), `exclude.sections`, `exclude.keys` (RegExp o función), `maxLength(original, key)` (número o `false`).

**`siteTextsPlugin`**:

| Opción            | Por defecto                | Qué                                                                                                                       |
| ----------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `texts`           | —                          | La definición de `defineSiteTexts`.                                                                                       |
| `slug`            | `site-texts`               | Slug del global; el mismo en el loader.                                                                                   |
| `tabs`            | una pestaña con todo       | Pestañas del editor, por sección. Una sección sin pestaña cae en la primera.                                              |
| `fieldComponent`  | el editor del paquete      | Path de otro componente (recibe el mismo prop `siteTexts`), o `false` para el campo JSON de Payload.                      |
| `sectionLabels`   | la clave de la sección     | Títulos de sección por idioma del admin: `{ es: { nav: 'Navegación' } }`.                                                 |
| `uiLabels`        | inglés neutro              | Palabras del editor por idioma del admin (ver `DEFAULT_UI_LABELS`).                                                       |
| `afterChange`     | `[]`                       | Hooks del global, p. ej. `revalidateSiteTexts()`.                                                                         |
| `access`          | el de Payload (con sesión) | La página los lee por el loader, sin pasar por el acceso. Abrir `read` solo si algo fuera del sitio los necesita por API. |
| `describeProblem` | inglés neutro              | El mensaje de error al guardar.                                                                                           |
| `overrides`       | —                          | Cualquier otra opción del global (label, grupo, descripción), al final.                                                   |

**`createSiteTextsLoader`** (`/next`): `payload` (función, solo se llama si no hay caché), `texts`, `slug`, `tag` (por defecto el slug), `onError`. Devuelve `overrides(locale)` y `messages(locale, base)`. Lee con `overrideAccess: true` (código de servidor: el global sigue cerrado a la API) y sin respaldo de idioma: el respaldo de un texto es el archivo de ese idioma.

**`revalidateSiteTexts`** (`/next`): `tag` (por defecto `site-texts`), `profile` (por defecto `{ expire: 0 }`: quien cambia un rótulo recarga y lo ve). Los scripts y seeds pasan `context: { disableRevalidate: true }`; fuera de un request solo deja un warning.

## Editor del admin (`/ui`)

El plugin usa por defecto `@be-partner-labs/payload-site-texts/ui#SiteTextsField`: un campo por texto, en pestañas y por sección. **El texto vigente del archivo es el `placeholder`**: un campo vacío muestra lo que dice el sitio hoy, escribir encima lo cambia y vaciarlo vuelve al original. Tiene buscador (por texto o clave, en todas las pestañas), filtro "solo cambiados", contadores y el error junto al campo con la misma regla que la validación al guardar.

Después de instalar o actualizar, regenerar el import map: `payload generate:importmap`.

Sin textos fijos: las palabras del editor salen de `uiLabels` (inglés por defecto) y los títulos de `tabs` y `sectionLabels`, por idioma del admin. Los estilos usan las variables del tema de Payload (sigue el modo oscuro) y se ajustan con custom properties en `.site-texts`:

`--site-texts-gap`, `--site-texts-border-color`, `--site-texts-muted-color`, `--site-texts-subtle-color`, `--site-texts-surface`, `--site-texts-input-background`, `--site-texts-text-color`, `--site-texts-changed-background`, `--site-texts-badge-background`, `--site-texts-badge-color`, `--site-texts-error-color`, `--site-texts-radius`, `--site-texts-key-font`.

Para un editor propio, `/ui` exporta la lógica sin React (`visibleSections`, `setOverride`, `fieldProblem`, `describeProblem`, `changedCount`, `pickLabel`…) y el componente recibe todo en el prop `siteTexts` (`SiteTextsFieldData`).

## Límites

- Una clave editable solo reemplaza un texto que ya existe en el archivo: no agrega mensajes ni cambia su forma.
- El global no se lee por API sin sesión. Si el sitio lo abre con `access.read` y usa `@be-partner-labs/payload-audit`, declararlo: `public: { 'site-texts': { read: 'open' } }`.
