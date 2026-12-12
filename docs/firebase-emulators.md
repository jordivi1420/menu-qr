# Firebase en desarrollo local

## Arranque

Usa Node.js 22 y Java 21 con Firebase CLI 15. Estos comandos instalan las dependencias y arrancan los cuatro servicios con el proyecto de demostración.

```sh
npm ci
npm ci --prefix functions
npx firebase-tools@15 emulators:start --project demo-cartaviva --only auth,firestore,functions,storage
```

Carga los datos reproducibles y arranca el frontend en modo SaaS desde otra terminal.

```sh
node scripts/seed-emulators.mjs
npm run dev:saas
```

El modo `saas` usa `demo-cartaviva` y los emuladores locales de Authentication, Firestore, Storage y Functions. El frontend funciona con Vite. El panel de los emuladores está en [127.0.0.1:4000](http://127.0.0.1:4000/).

## Cuentas de prueba

La contraseña local de estas cuatro cuentas es `CartaVivaDemo2026!`.

| Cuenta | Flujo |
| --- | --- |
| `admin@cartaviva.test` | Administración de plataforma en `/admin` |
| `parador@cartaviva.test` | Propietaria de Sabor Guajiro en `/panel` y `/menu/sabor-guajiro` |
| `cafe@cartaviva.test` | Propietario de Café de la Colina en `/panel` y `/menu/cafe-de-la-colina` |
| `solicitud@cartaviva.test` | Solicitante verificada con Comedor del Parque pendiente de aprobación |

La semilla conserva las cuentas y documentos que ya existen. Las cuentas de prueba tienen el correo verificado. Para probar el registro desde cero, el emulador de Authentication muestra el enlace local de verificación en sus registros.

## Pruebas

Con los emuladores activos, ejecuta las pruebas de reglas y Functions desde PowerShell.

```powershell
$env:CARTAVIVA_RUN_EMULATORS = '1'
node --test tests/firebase-rules.test.js tests/firebase-callables.test.js
```

Con los emuladores apagados, Firebase CLI puede administrar el proceso que ejecuta las pruebas de reglas.

```sh
npx firebase-tools@15 emulators:exec --project demo-cartaviva --only firestore,storage "node --test tests/firebase-rules.test.js"
```

La suite comprueba consultas acotadas, aislamiento entre restaurantes, revocación y expiración en una sesión abierta, operaciones reservadas al servidor, versiones de plantilla y retirada de recursos publicados. Las pruebas de Functions usan cuentas independientes para repetir una aprobación y un pago con renovación, restituir una vigencia al anular y verificar publicación y suspensión. Usa el proyecto `demo-cartaviva` para que todas las pruebas queden aisladas de Firebase en producción.

En Windows, ejecuta las suites de emuladores una a la vez o configura un directorio `TEMP` y `TMP` distinto para cada una. Al detenerse, el emulador de Storage limpia los archivos temporales de su suite.

## Configuración en un proyecto Firebase

El frontend SaaS usa `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET` y `VITE_FIREBASE_APP_ID`. Toma esos identificadores de la aplicación web registrada en Firebase. En Authentication habilita Email/Password y autoriza el dominio del frontend que usará CartaViva. Las Functions se ejecutan en `southamerica-east1`.

Los permisos de Storage consultan la base `(default)` de Firestore y deben habilitarse cuando Firebase solicite conectar ambos servicios. Firestore controla los borradores y Cloud Storage restringe las imágenes según el propietario, la vigencia y los módulos. La carta publicada vive en un documento público por slug y las reglas sirven solo los archivos incluidos en esa publicación.

Configura CORS en el bucket para el origen web de CartaViva. El navegador descarga las imágenes con `getBlob` para aplicar las reglas de acceso en cada lectura. Sustituye el origen de ejemplo por el dominio público autorizado y guarda este JSON como `cors.json`. [Descarga directa y CORS en Firebase](https://firebase.google.com/docs/storage/web/download-files?hl=es-419#cors_configuration)

```json
[{ "origin": ["https://carta.example.com"], "method": ["GET"], "maxAgeSeconds": 3600 }]
```

```sh
gsutil cors set cors.json gs://NOMBRE_DEL_BUCKET
```

Aplica los recursos de backend indicando el proyecto correcto desde una sesión autorizada de Firebase CLI.

```sh
npx firebase-tools@15 deploy --only functions,firestore:rules,firestore:indexes,storage --project ID_DEL_PROYECTO
```

Para el primer administrador, crea una cuenta en Authentication, confirma su correo y toma su UID. Usa Application Default Credentials autorizadas para ese proyecto al ejecutar el script.

```sh
npm --prefix functions run bootstrap-admin -- ID_DEL_PROYECTO UID_VERIFICADO
```

La cuenta debe volver a iniciar sesión para actualizar sus privilegios. Conserva los archivos de credenciales administrativas fuera del repositorio.
