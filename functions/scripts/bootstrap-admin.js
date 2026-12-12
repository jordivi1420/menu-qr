import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { id } from '../domain.js'

async function bootstrap() {
  const [projectId, uid, ...unexpected] = process.argv.slice(2)
  if (!projectId || !uid || unexpected.length || !/^[a-z][a-z\d-]{4,59}$/.test(projectId)) {
    throw new Error('Uso: npm --prefix functions run bootstrap-admin -- ID_DE_PROYECTO UID_VERIFICADO')
  }
  id(uid, 'El UID')
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST && !projectId.startsWith('demo-')) {
    throw new Error('Para trabajar con el emulador, usa un proyecto cuyo ID empiece por demo-.')
  }
  initializeApp({ projectId })
  const auth = getAuth()
  const account = await auth.getUser(uid)
  if (account.disabled || !account.email || !account.emailVerified) {
    throw new Error('El usuario debe tener una cuenta activa y un correo verificado.')
  }
  await auth.setCustomUserClaims(uid, { ...account.customClaims, platformAdmin: true })
  console.log(`Administrador asignado en ${projectId}. Vuelve a iniciar sesión para renovar el acceso.`)
}

bootstrap().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
