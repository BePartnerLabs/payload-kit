# @be-partner-labs/payload-images

Imágenes servidas con [Cloudflare Image Transformations](https://developers.cloudflare.com/images/optimization/transformations/): Cloudflare recorta, cambia el tamaño, elige el formato que soporta el navegador (`format=auto`) y cachea, a partir del original guardado en el bucket (R2 u otro). Payload deja de generar tamaños con sharp.

- **El punto focal del editor.** El `focalX`/`focalY` que se elige en el admin se convierte en el `gravity` del recorte.
- **Presets con nombre.** Los recortes (`card`, `thumb`…) se definen una vez y se validan al arrancar.
- **URLs estables.** Las opciones siempre van en el mismo orden y el punto focal se redondea, así la misma imagen con el mismo preset es la misma URL: pega en la caché y cuenta una sola vez en las transformaciones únicas del mes.
- **Solo imágenes de la zona.** Una imagen de otro origen, un SVG o un `data:` quedan como están.

| Entrada                           | Qué trae                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------- |
| `@be-partner-labs/payload-images` | `createImages`, `definePresets`, `focalGravity`, `cloudflareImageUrl`. Sin Payload ni React. |
| `/next`                           | `createCloudflareLoader`: loader para `next/image`.                                          |

```sh
pnpm add @be-partner-labs/payload-images
```

Lo que el sitio necesita antes (bucket, dominio en Cloudflare, Transformations activado, storage de Payload) está en [REQUIREMENTS.md](REQUIREMENTS.md).

## Presets y URLs

```ts
// src/images.ts
import { createImages } from '@be-partner-labs/payload-images'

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

| Opción               | Por defecto          | Qué                                                                                                                         |
| -------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `baseUrl`            | —                    | Origen de la zona que sirve las imágenes. Las URLs de otro origen no se transforman.                                        |
| `presets`            | —                    | Recortes con nombre.                                                                                                        |
| `defaults`           | `{ format: 'auto' }` | Debajo de cada preset, por ejemplo `{ format: 'auto', quality: 80 }`.                                                       |
| `fallbackToOriginal` | `true`               | Manda `onerror=redirect`: si la transformación falla (cuota del mes agotada, archivo roto), Cloudflare entrega el original. |

Opciones de cada transformación: `width`, `height` (pixeles), `fit` (`scale-down` por defecto en Cloudflare: nunca recorta ni agranda; `contain`, `cover`, `crop`, `pad`, `squeeze`), `quality` (1–100 o `high`, `medium-high`, `medium-low`, `low`), `format` (`auto`, `avif`, `webp`, `jpeg`, `baseline-jpeg`), `dpr` (hasta 2) y `gravity` (`auto`, `face`, `left`, `right`, `top`, `bottom` o `{ x, y }` de 0 a 1). Otra clave no se manda.

### Cuidar la cuota

En el plan Free de Cloudflare Images entran 5.000 transformaciones únicas al mes; cada combinación distinta de imagen y opciones cuenta una vez. Pasado el límite, lo ya cacheado se sigue sirviendo y lo nuevo cae al original (con `fallbackToOriginal`). Para gastar menos: pocos presets en vez de anchos sueltos, y los mismos presets en todo el sitio.

## next/image

```ts
// next.config.ts
images: { loader: 'custom', loaderFile: './src/imageLoader.ts' }
```

```ts
// src/imageLoader.ts
import { createCloudflareLoader } from '@be-partner-labs/payload-images/next'

export default createCloudflareLoader({
  baseUrl: process.env.NEXT_PUBLIC_MEDIA_URL ?? '',
  dev: process.env.NODE_ENV === 'development',
})
```

`<Image>` pide cada ancho de su `srcset` a Cloudflare con `format=auto`; nunca agranda (el `fit` por defecto de Cloudflare). En desarrollo (`dev`) devuelve el original, porque `/cdn-cgi/image` solo existe detrás de Cloudflare.

| Opción               | Por defecto           | Qué                                                        |
| -------------------- | --------------------- | ---------------------------------------------------------- |
| `baseUrl`            | —                     | Origen de la zona que sirve las imágenes.                  |
| `quality`            | el de Cloudflare (85) | Cuando `<Image>` no pasa `quality`.                        |
| `dev`                | `false`               | Devuelve el original, con el ancho en la query.            |
| `fallbackToOriginal` | `true`                | `onerror=redirect` al original si la transformación falla. |

## Sin presets

`cloudflareImageUrl(src, options, { baseUrl })` arma una URL suelta, y `focalGravity(media)` da el `gravity` de un documento. Sirven en cualquier sitio, también uno Astro.
