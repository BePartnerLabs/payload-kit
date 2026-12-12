# @be-partner-labs/payload-hello

Plugin mínimo para probar que payload-kit compila, testea y publica en GitHub Packages. No usar en producción.

```ts
import { helloPlugin } from '@be-partner-labs/payload-hello'

export default buildConfig({
  // ...
  plugins: [helloPlugin({ collections: ['pages'], greeting: 'Hola' })],
})
```

Agrega un campo de texto `hello` de solo lectura a las colecciones indicadas.
