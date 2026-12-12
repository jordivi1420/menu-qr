# Activación del panel administrativo

CartaViva usa el proyecto Firebase `restaurantes-qr-dc746`. El panel central vive en `/admin`, el panel de cada restaurante en `/panel` y las cartas publicadas en `/menu/:slug`.

El bucket predeterminado está en `us-central1` y permite descargas desde `http://localhost:5173` conforme a las reglas de Storage. Las cuatro Functions se ejecutan en `southamerica-east1`. Los artefactos de compilación se conservan durante siete días.

## Preparar Firebase

1. Abre el proyecto y comprueba que Authentication tiene habilitado el proveedor **Correo electrónico/contraseña**, que Firestore dispone de la base `(default)` y que Storage usa `restaurantes-qr-dc746.firebasestorage.app`. Añade `localhost` a los dominios autorizados de Authentication si vas a trabajar desde tu equipo. [Configuración de Authentication](https://firebase.google.com/docs/auth/web/password-auth)
2. En tu equipo, comprueba la sesión y el acceso al proyecto con `npx firebase-tools@15 login:list` y `npx firebase-tools@15 projects:list`. Usa `npx firebase-tools@15 login` si necesitas iniciar sesión. La configuración web identifica la aplicación y los servicios de Firebase. Las operaciones administrativas requieren una cuenta con permisos en el proyecto. [Firebase CLI](https://firebase.google.com/docs/cli) · [Claves de aplicaciones Firebase](https://firebase.google.com/docs/projects/api-keys)
3. Revisa las reglas ya publicadas de Firestore y Storage. El despliegue de reglas sustituye las reglas del servicio de destino. Si otra aplicación comparte esos recursos, incorpora sus permisos vigentes antes de desplegar. [Despliegue de reglas](https://firebase.google.com/docs/rules/manage-deploy)
4. Publica el backend con el destino explícito. El comando incluye Cloud Functions, índices y reglas de Firestore y reglas de Storage.

   ```sh
   npx firebase-tools@15 deploy --project restaurantes-qr-dc746 --only functions:platformAction,functions:requestAccess,functions:publishMenu,functions:migrateMenu,firestore:rules,firestore:indexes,storage
   ```

Configura CORS del bucket para el origen de tu frontend, incluido `http://localhost:5173` si quieres probar imágenes desde ese origen. Consulta el [ejemplo de configuración](firebase-emulators.md#configuración-en-un-proyecto-firebase) y sustituye el dominio de ejemplo por tu origen real. [CORS para descargas de Storage](https://firebase.google.com/docs/storage/web/download-files#cors_configuration)

## Iniciar y crear el primer administrador

Configura los valores web en `.env.production.local` siguiendo `.env.example`. El archivo local queda fuera de Git. El comando siguiente usa ese proyecto en el puerto 5173. Detén el servidor que ocupe ese puerto antes de iniciarlo.

```sh
npm run dev
```

1. Abre `/admin`, pulsa **Crear cuenta** y verifica el correo.
2. Copia el UID que muestra **Identificador de esta cuenta**. También aparece en Firebase Authentication. Ejecuta el script con credenciales de aplicación autorizadas para Firebase Authentication. [Credenciales de aplicación para Admin SDK](https://firebase.google.com/docs/admin/setup)

   ```sh
   npm --prefix functions run bootstrap-admin -- restaurantes-qr-dc746 UID_VERIFICADO
   ```

3. Vuelve a iniciar sesión en [el panel administrativo local](http://localhost:5173/admin). Crea tu primer plan en **Planes y módulos** antes de aprobar una cuenta.

## Registrar y administrar clientes

Abre **Solicitudes de acceso** y pulsa **Registrar usuario**. Introduce el restaurante, el responsable y el correo. Desde la misma sección puedes enviar el enlace de primer acceso, aprobar la solicitud y asignar plan y vigencia. El usuario define su contraseña con el enlace y verifica su dirección antes de entrar a su panel.

Abre la ficha en **Restaurantes** para ajustar módulos, registrar pagos, renovar, suspender o reactivar. Para incorporar un catálogo de la demo, usa la [migración explícita del navegador](../README.md#cartaviva-saas-con-firebase) desde la cuenta y el origen correctos.

`npm run build` usa la configuración de Firebase de producción. Para verificar el sistema con datos de prueba, usa [el modo con emuladores](firebase-emulators.md).
