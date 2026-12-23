# @be-partner-labs/payload-cloudflare-images

No sube nada al almacenamiento de Cloudflare Images: transforma las imágenes que ya están en tu bucket (R2 u otro).

Imágenes servidas con [Cloudflare Image Transformations](https://developers.cloudflare.com/images/optimization/transformations/): Cloudflare recorta, cambia el tamaño, elige el formato que soporta el navegador (`format=auto`) y cachea, a partir del original guardado en el bucket (R2 u otro). Payload deja de generar tamaños con sharp.

- **El punto focal del editor.** El `focalX`/`focalY` que se elige en el admin se convierte en el `gravity` del recorte.
- **Presets con nombre.** Los recortes (`card`, `thumb`…) se definen una vez y se validan al arrancar.
- **URLs estables.** Las opciones siempre van en el mismo orden y el punto focal se redondea, así la misma imagen con el mismo preset es la misma URL: pega en la caché y cuenta una sola vez en las transformaciones únicas del mes.
- **Solo imágenes de la zona.** Una imagen de otro origen, un SVG o un `data:` quedan como están.

| Entrada                                      | Qué trae                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `@be-partner-labs/payload-cloudflare-images` | `createImages`, `definePresets`, `focalGravity`, `cloudflareImageUrl` y el plugin `imagesPlugin`. Sin React. |
| `/next`                                      | `createCloudflareLoader`: loader para `next/image`.                                                          |

```sh
pnpm add @be-partner-labs/payload-cloudflare-images
```

Lo que el sitio necesita antes (bucket, dominio en Cloudflare, Transformations activado, storage de Payload) está en [REQUIREMENTS.md](REQUIREMENTS.md).

## Presets y URLs

```ts
// src/images.ts
import { createImages } from '@be-partner-labs/payload-cloudflare-images'

export const images = createImages({
  baseUrl: 'https://img.example.com', // el dominio de la zona que sirve la media
  presets: {
    card: { width: 800, height: 600, fit: 'cover' },
    thumb: { width: 160, height: 160, fit: 'cover', quality: 70 },
    hero: { width: 1600 },
  },
})
```

```tsx
// un documento de media (con focalX/focalY), una URL, o una relación sin poblar
;<img src={images.url(page.image, 'card')} alt={page.image.alt} />
// un preset con algún cambio, u opciones sueltas
images.url(media, 'hero', { quality: 60 })
images.url(media, { width: 400, height: 400, fit: 'crop', gravity: 'face' })
```

`images.url(media, 'card')` da `https://img.example.com/cdn-cgi/image/width=800,height=600,fit=cover,gravity=0.3x0.6,format=auto,onerror=redirect/media/foto.jpg`.

- Devuelve `undefined` cuando no hay URL: una relación sin poblar (un id), `null`, un documento sin `url`.
- Un preset que no existe o un valor que Cloudflare rechazaría (`width: 0`, `quality: 300`, `dpr: 3`) lanza un `RangeError`. En los presets, al arrancar.
- El punto focal solo se manda cuando el recorte corta la imagen (`fit: 'cover'` o `'crop'`); un `gravity` del preset o de las opciones le gana. El centro (50/50) no se manda: es el default de Cloudflare.

| Opción               | Por defecto               | Qué                                                                                                                         |
| -------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `baseUrl`            | —                         | Origen de la zona que sirve las imágenes. Las URLs de otro origen no se transforman.                                        |
| `presets`            | —                         | Recortes con nombre.                                                                                                        |
| `defaults`           | `{ format: 'auto' }`      | Debajo de cada preset, por ejemplo `{ format: 'auto', quality: 80 }`.                                                       |
| `widths`             | 320, 640, 960, 1280, 1920 | Los anchos que puede usar un `srcSet`.                                                                                      |
| `dev`                | `false`                   | Desarrollo local: `url` devuelve el original, porque `/cdn-cgi/image` solo existe detrás de Cloudflare.                     |
| `fallbackToOriginal` | `true`                    | Manda `onerror=redirect`: si la transformación falla (cuota del mes agotada, archivo roto), Cloudflare entrega el original. |

Opciones de cada transformación: `width`, `height` (pixeles), `fit` (`scale-down` por defecto en Cloudflare: nunca recorta ni agranda; `contain`, `cover`, `crop`, `pad`, `squeeze`), `quality` (1–100 o `high`, `medium-high`, `medium-low`, `low`), `format` (`auto`, `avif`, `webp`, `jpeg`, `baseline-jpeg`), `dpr` (hasta 2) y `gravity` (`auto`, `face`, `left`, `right`, `top`, `bottom` o `{ x, y }` de 0 a 1). Otra clave no se manda.

### Cuidar la cuota

En el plan Free de Cloudflare Images entran 5.000 transformaciones únicas al mes; cada combinación distinta de imagen y opciones cuenta una vez. Pasado el límite, lo ya cacheado se sigue sirviendo y lo nuevo cae al original (con `fallbackToOriginal`). Para gastar menos: pocos presets en vez de anchos sueltos, y los mismos presets en todo el sitio.

## Responsive: el recorte en cada ancho

```tsx
// server component, con un <img>
;<img
  {...images.attributes(page.image, 'card')}
  sizes="(min-width: 768px) 50vw, 100vw"
  alt={page.image.alt}
/>
```

`images.attributes(source, preset)` da `src`, `srcSet`, `width` y `height` (la proporción, para que la página no salte). `images.srcSet(source, preset)` da solo el `srcset`: el mismo recorte y punto focal en cada ancho de `widths`, con el alto escalado.

- Solo anchos hasta el doble del preset (`dpr` 2) y, para un documento, hasta el ancho del original: nunca pide más pixeles de los que hay.
- `widths` es una lista corta y fija (por defecto 320, 640, 960, 1280 y 1920): cada ancho es una transformación única más por imagen.
- Un SVG, un video de la colección de media o una relación sin poblar no tienen `srcSet`; en `dev` tampoco.

Con `next/image` y un recorte, el loader global no sirve (Next solo le pasa el ancho). `loaderFor` aplica el preset en cada ancho; las funciones no cruzan desde un server component, así que va en un client component:

```tsx
'use client'
import Image from 'next/image'
import { loaderFor } from '@be-partner-labs/payload-cloudflare-images/next'
import { images } from '@/images'

;<Image
  loader={loaderFor(images, media, 'card')}
  src={media.url}
  width={800}
  height={600}
  sizes="50vw"
  alt={media.alt}
/>
```

## El plugin de Payload

```ts
// payload.config.ts
import { imagesPlugin } from '@be-partner-labs/payload-cloudflare-images'
import { images } from './images' // el createImages de arriba

plugins: [imagesPlugin({ collections: ['media'], images })]
```

- **Miniaturas del admin desde Cloudflare.** La lista, los campos de relación y la vista de edición muestran un recorte alrededor del punto focal (el `thumbnailURL` del documento), en vez del original completo.
- **Sin `imageSizes`.** Si una colección listada los declara, falla al arrancar: los tamaños los hace Cloudflare y así sharp no trabaja en cada upload. Quitarlos de una colección existente necesita una migración (se borran las columnas `sizes_*`).
- También falla al arrancar si un slug no existe o no es una colección de uploads, o si `adminThumbnail` trae un preset que no existe.

| Opción           | Por defecto                                 | Qué                                                                                |
| ---------------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| `collections`    | —                                           | Slugs de las colecciones de uploads que sirve Cloudflare.                          |
| `images`         | —                                           | El `createImages` del sitio.                                                       |
| `adminThumbnail` | `{ width: 320, height: 320, fit: 'cover' }` | Un preset de `images` u opciones. Un `adminThumbnail` propio de la colección gana. |

Con `dev` en `createImages`, las miniaturas del admin local son los originales.

## next/image

```ts
// next.config.ts
images: { loader: 'custom', loaderFile: './src/imageLoader.ts' }
```

```ts
// src/imageLoader.ts
import { createCloudflareLoader } from '@be-partner-labs/payload-cloudflare-images/next'

export default createCloudflareLoader({
  baseUrl: process.env.NEXT_PUBLIC_MEDIA_URL ?? '',
  dev: process.env.NODE_ENV === 'development',
})
```

`<Image>` pide cada ancho de su `srcset` a Cloudflare con `format=auto`; nunca agranda (el `fit` por defecto de Cloudflare). En desarrollo (`dev`) devuelve el original, porque `/cdn-cgi/image` solo existe detrás de Cloudflare.

| Opción               | Por defecto               | Qué                                                                                  |
| -------------------- | ------------------------- | ------------------------------------------------------------------------------------ |
| `baseUrl`            | —                         | Origen de la zona que sirve las imágenes.                                            |
| `quality`            | el de Cloudflare (85)     | Cuando `<Image>` no pasa `quality`.                                                  |
| `dev`                | `false`                   | Devuelve el original, con el ancho en la query.                                      |
| `fallbackToOriginal` | `true`                    | `onerror=redirect` al original si la transformación falla.                           |
| `widths`             | 320, 640, 960, 1280, 1920 | Cada ancho que pide `<Image>` se redondea hacia arriba al más cercano de esta lista. |

**La cuota con next/image.** Next arma el `srcset` con 16 anchos por defecto (`deviceSizes` + `imageSizes`): sin redondear, cada foto serían unas 15 transformaciones únicas y unas 330 fotos agotarían las 5.000 del plan Free. El loader redondea cada ancho hacia arriba a `widths`, así una foto cuesta como máximo 5; un tamaño baja algo más pesado de lo justo (960 en vez de 828). Acotar también `deviceSizes` e `imageSizes` en `next.config` deja el `srcset` más corto, pero ya no cambia la cuota. `loaderFor` redondea con los `widths` de `createImages`.

## Sin presets

`cloudflareImageUrl(src, options, { baseUrl })` arma una URL suelta, y `focalGravity(media)` da el `gravity` de un documento. Sirven en cualquier sitio, también uno Astro.
