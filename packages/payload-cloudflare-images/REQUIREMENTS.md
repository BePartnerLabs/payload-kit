# Requisitos — @be-partner-labs/payload-cloudflare-images

Verificado: 2026-12-24

- `payload` `^3.94.0 || ^4.0.0-beta.15` (peer opcional), solo para `imagesPlugin`. Lo demás no tiene peers: corre en el servidor y en el navegador. `/next` sirve con el loader de `next/image` (Next 16).
- Las imágenes se sirven desde un dominio en Cloudflare (proxied) con Transformations activado. Lo habitual: un bucket R2 público con dominio propio, por ejemplo `img.example.com`. El sitio puede estar en Vercel: solo las imágenes pasan por Cloudflare.
- La colección de media de Payload guarda en ese bucket y sus URLs apuntan a ese dominio. Con `focalPoint: true` (el default) y sin `imageSizes`: los tamaños los hace Cloudflare. Quitar `imageSizes` de una colección existente necesita una migración.
- Un bucket privado (por ejemplo los adjuntos de `payload-security`, con URLs firmadas) nunca se sirve por este dominio ni se transforma.

## Preparar Cloudflare (una vez por ambiente)

Lo hace una persona con su propia sesión de Cloudflare; el sitio solo recibe el token del bucket. Un bucket y un dominio por ambiente (`img-staging.example.com` para staging), así las pruebas no gastan la cuota de producción.

```sh
wrangler r2 bucket create example-media
wrangler r2 bucket domain add example-media --domain img.example.com --zone-id <ZONE_ID>
```

1. **Transformations**: dashboard → Images → Transformations → activar en la zona. En **Sources**, dejar solo la propia zona: con «Any origin» cualquiera puede gastar la cuota con imágenes ajenas.
2. **Token**: dashboard → R2 → API tokens → «Object Read & Write» solo sobre `example-media`. Va a las variables de entorno del sitio, nunca al repo.
3. **Plan**: el Free de Images trae 5.000 transformaciones únicas al mes; pasado eso, lo nuevo cae al original (`onerror=redirect`) y no se cobra. Sobre eso, el plan pago (USD 0,50 cada 1.000).

## Payload: storage en R2

```ts
// payload.config.ts (en el sitio; @payloadcms/storage-s3)
s3Storage({
  collections: {
    media: {
      disablePayloadAccessControl: true, // se sirve directo desde el dominio de la zona
      generateFileURL: ({ filename, prefix }) =>
        `${process.env.MEDIA_PUBLIC_URL}/${prefix ? `${prefix}/` : ''}${filename}`,
    },
  },
  bucket: process.env.R2_BUCKET!,
  config: {
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    region: 'auto',
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  },
})
```

Variables por ambiente: `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID` y `R2_SECRET_ACCESS_KEY` (secretos), `MEDIA_PUBLIC_URL` y `NEXT_PUBLIC_MEDIA_URL` (el dominio de la zona, públicas).

## Qué preguntarle al cliente

- Si el dominio ya está en Cloudflare, o si se puede delegar un subdominio (`img.`) a una zona de Cloudflare.
- Quién es dueño de la cuenta de Cloudflare y quién paga el plan de Images si se pasa de 5.000 transformaciones al mes.
- Qué recortes usa el diseño (tarjetas, hero, miniaturas), para definir pocos presets.
