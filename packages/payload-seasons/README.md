# @be-partner-labs/payload-seasons

Temporadas del año (San Valentín, Navidad…) para un sitio Payload. El paquete decide qué temporada toca y pone `data-season` en `<html>` antes de pintar; el sitio pone el diseño. No trae CSS, textos ni animaciones.

La fecha se mira en el navegador: una página en caché (ISR, CDN) calculada en el servidor mostraría la temporada tarde o la dejaría pegada.

| Entrada                            | Qué trae                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `@be-partner-labs/payload-seasons` | `defineSeasons`, `seasonsField` (la lista en el admin), `getSeason` y `SEASON_SCRIPT_HASH` para la CSP. |
| `/react`                           | `SeasonScript` para el `<head>` y el hook `useSeason`.                                                  |

```sh
pnpm add @be-partner-labs/payload-seasons
```

## Definir las temporadas

```ts
// src/seasons.ts
import { defineSeasons } from '@be-partner-labs/payload-seasons'

export const seasons = defineSeasons({
  // clave y su nombre en el admin
  keys: {
    valentin: 'San Valentín',
    navidad: { es: 'Navidad', en: 'Christmas' },
  },
  // qué día es lo decide esta zona, con sus cambios de hora
  timeZone: 'America/Santiago',
  initial: [
    { key: 'valentin', from: '2027-02-01', to: '2027-02-14' },
    { key: 'navidad', from: '2027-12-01', to: '2027-12-25', active: false },
  ],
})
```

Una clave inválida, una zona horaria que no existe o fechas al revés fallan al arrancar.

## La lista en el admin

Se agrega a un global del sitio:

```ts
import { seasonsField } from '@be-partner-labs/payload-seasons'
import { seasons } from '../seasons'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  fields: [seasonsField(seasons)],
  // las páginas en caché llevan la lista: hay que revalidarlas al guardar
  hooks: { afterChange: [() => revalidateTag('site-settings', { expire: 0 })] },
}
```

Cada temporada tiene `key`, `from`, `to`, `active`, y `text` y `link` opcionales, que el paquete solo guarda: `link` no se valida, así que el sitio lo revisa antes de usarlo en un `href`. Necesita una migración, y otra cada vez que se agrega una clave en Postgres (es un enum).

| Opción      | Por defecto      | Qué                                                   |
| ----------- | ---------------- | ----------------------------------------------------- |
| `name`      | `seasons`        | Nombre del campo.                                     |
| `labels`    | inglés y español | Etiquetas, descripciones y el mensaje de error.       |
| `localized` | `false`          | `text` y `link` por idioma.                           |
| `fields`    | —                | Campos propios del sitio, al final de cada temporada. |

**En un global que ya tiene datos el calendario inicial no aparece solo:** la lista queda vacía, como cualquier campo nuevo. Se carga a mano o una vez en la migración:

```ts
await payload.updateGlobal({
  slug: 'site-settings',
  data: { seasons: seasons.initial },
  overrideAccess: true,
})
```

## En el layout

```tsx
import { SeasonScript } from '@be-partner-labs/payload-seasons/react'

<html lang="es" suppressHydrationWarning>
  <head>
    <SeasonScript seasons={seasons} value={settings.seasons} />
  </head>
```

```css
[data-season="valentin"] {
  --accent: crimson;
}
```

- Sin temporada no hay atributo. Sin JavaScript tampoco.
- `suppressHydrationWarning` va en `<html>`, porque el atributo se agrega antes de que React hidrate.
- A la página van solo la clave y los días de las temporadas activas. **Las futuras se ven en el código fuente:** si una es sorpresa, se activa el mismo día.
- La fecha sale del reloj de quien visita. Si la pestaña queda abierta a medianoche, el cambio se ve al recargar.

**Con una CSP estricta:** el script es siempre el mismo y los datos van aparte, así que se autoriza por su hash, que sirve también con páginas en caché: `script-src 'self' '${SEASON_SCRIPT_HASH}'`. El hash puede cambiar entre versiones del paquete: impórtalo, no lo copies.

## Qué temporada toca

- `from` y `to` son días locales, los dos incluidos.
- Una sola a la vez: si dos se cruzan, gana la primera de la lista.
- Una inactiva no cuenta, ni una con una clave que ya no está en `keys`.
- Las fechas llevan año y no se repiten: muchas cambian de día cada año. Se agrega una fila por año.

En un componente de cliente:

```tsx
'use client'
import { useSeason } from '@be-partner-labs/payload-seasons/react'

const season = useSeason<keyof typeof seasons.keys>() // 'valentin' | 'navidad' | null
```

En el servidor y mientras hidrata es `null`, así que lo que dependa del hook aparece justo después de pintar. Para que nada salte, reserva el espacio o deja todo en el HTML y muéstralo con CSS según `data-season`.

`getSeason(seasons, lista, fecha?)` es la función pura: devuelve la fila completa, con su texto y su enlace, o `null`. Sirve si una clave se repite en varios años y hay que saber cuál es la de hoy. En el servidor, el resultado queda en la caché de la página.
