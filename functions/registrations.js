import { randomBytes } from 'node:crypto'
import { getAuth } from 'firebase-admin/auth'
import { Timestamp } from 'firebase-admin/firestore'
import { keyOf, requireThat, text } from './domain.js'

function accountFields(input) {
  const email = text(input.email, 'El correo electrónico', 254).toLowerCase()
  requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'El correo electrónico no es válido.')
  return {
    email,
    responsibleName: text(input.responsibleName, 'El responsable', 120),
    restaurantName: text(input.restaurantName, 'El nombre del restaurante', 120),
  }
}

async function createAccount(auth, uid, email, responsibleName) {
  try {
    await auth.createUser({
      uid, email, displayName: responsibleName, emailVerified: false,
      password: randomBytes(32).toString('base64url'),
    })
  } catch (error) {
    if (error.code === 'auth/invalid-email') requireThat(false, 'El correo electrónico no es válido.')
    if (!['auth/uid-already-exists', 'auth/email-already-exists'].includes(error.code)) throw error
    // The operation can own a UID after a lost response. An email match alone cannot establish ownership.
    const account = await auth.getUser(uid).catch(error => {
      if (error.code !== 'auth/user-not-found') throw error
      return null
    })
    requireThat(account?.email?.toLowerCase() === email && !account.disabled,
      'Este correo ya está registrado. Revisa si tiene una solicitud de acceso.', 'already-exists')
  }
}

export async function prepareAccountRegistration({ db, operationId, now }, input) {
  const fields = accountFields(input)
  const uid = `account-${operationId}`
  const operation = db.collection('operations').doc(operationId)
  const reservation = db.collection('accountRegistrations').doc(operationId)
  const fingerprint = keyOf(input)

  // Firebase Auth cannot participate in the Firestore transaction that records the application.
  const completed = await db.runTransaction(async tx => {
    const [done, reserved] = await tx.getAll(operation, reservation)
    const previous = done.data() || reserved.data()
    if (previous) {
      requireThat(previous.fingerprint === fingerprint, 'La clave de reintento pertenece a otra operación.', 'already-exists')
      return done.exists
    }
    tx.create(reservation, { fingerprint, createdAt: Timestamp.fromMillis(now) })
    return false
  })
  if (completed) return null

  await createAccount(getAuth(), uid, fields.email, fields.responsibleName)
  return { ...fields, uid, reservation }
}

export async function registerAccount({ db, tx, now, actor, prepared }) {
  const { uid, email, responsibleName, restaurantName, reservation } = prepared
  const ref = db.collection('applications').doc(uid)
  const [application, profile] = await tx.getAll(ref, db.collection('users').doc(uid))
  requireThat(!application.exists && !profile.exists, 'La cuenta ya tiene una solicitud o un perfil.', 'already-exists')
  const stamp = Timestamp.fromMillis(now)
  tx.create(ref, {
    uid, email, responsibleName, restaurantName, status: 'pending', source: 'admin',
    registeredBy: actor.uid, reason: '', restaurantId: null, createdAt: stamp, updatedAt: stamp,
  })
  tx.delete(reservation)
  return { uid, email, status: 'pending', details: { applicantUid: uid, email, restaurantName } }
}
