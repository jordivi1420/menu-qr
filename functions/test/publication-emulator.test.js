import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { Timestamp, getFirestore } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { DAY, MODULES, REGION, keyOf } from '../domain.js'

const projectId = process.env.GCLOUD_PROJECT
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST
const storageHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST
const functionsHost = process.env.CARTAVIVA_FUNCTIONS_EMULATOR_HOST || '127.0.0.1:5001'
const local = host => /^(?:127\.0\.0\.1|localhost):\d+$/.test(host || '')
const ready = projectId?.startsWith('demo-') && [authHost, firestoreHost, storageHost, functionsHost].every(local)
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB9kAAAAASUVORK5CYII=', 'base64')

test('Firebase validates uploaded artwork, publishes immutable versions and migrates the legacy QR once', { skip: !ready, timeout: 90_000 }, async t => {
  const app = initializeApp({ projectId, storageBucket: `${projectId}.appspot.com` }, 'publication-emulator-test')
  const db = getFirestore(app)
  const auth = getAuth(app)
  const bucket = getStorage(app).bucket()
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12)
  const administrator = `publication-admin-${suffix}`
  const tenant = `publication-owner-${suffix}`
  const planId = `publication-plan-${suffix}`
  const templateId = `publication-template-${suffix}`
  const menuSlug = 'sabor-guajiro'
  const archive = []
  const filePrefixes = [`templateDrafts/${templateId}/`, `templatePublic/${templateId}/`, `restaurants/${tenant}/`]

  async function signIn(uid, platform = false) {
    const email = `${uid}@test.invalid`
    const password = 'CartaViva-test-Only!'
    await auth.createUser({ uid, email, password, emailVerified: true })
    archive.push(() => auth.deleteUser(uid))
    if (platform) await auth.setCustomUserClaims(uid, { platformAdmin: true })
    const result = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
    }).then(response => response.json())
    assert.ok(result.idToken, JSON.stringify(result.error))
    return { uid, token: result.idToken }
  }

  async function call(account, name, data, errorStatus = undefined) {
    const response = await fetch(`http://${functionsHost}/${projectId}/${REGION}/${name}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${account.token}` },
      body: JSON.stringify({ data }),
    }).then(result => result.json())
    if (errorStatus) assert.equal(response.error?.status, errorStatus, JSON.stringify(response))
    else assert.equal(response.error, undefined, JSON.stringify(response))
    if (data.requestId) {
      const id = keyOf(account.uid, data.action ?? name, data.requestId)
      archive.push(() => db.doc(`operations/${id}`).delete(), () => db.doc(`audit/${id}`).delete())
    }
    return response.result
  }

  const assetResponse = filename => fetch(`http://${storageHost}/v0/b/${bucket.name}/o/${encodeURIComponent(filename)}?alt=media`)
  const reservation = db.doc(`menuSlugs/${menuSlug}`)
  if ((await reservation.get()).exists) return t.skip('El emulador ya tiene reservado el slug legado.')
  archive.push(() => reservation.delete(), () => db.doc(`publicMenus/${menuSlug}`).delete(), () => db.recursiveDelete(db.doc(`restaurants/${tenant}`)),
    () => db.doc(`plans/${planId}`).delete(), () => db.doc(`applications/${tenant}`).delete(),
    () => db.doc(`templateDrafts/${templateId}`).delete(), () => db.recursiveDelete(db.doc(`templates/${templateId}`)))
  filePrefixes.push(`menuPublic/${menuSlug}/`)

  t.after(async () => {
    await Promise.allSettled(archive.map(action => action()))
    for (const prefix of filePrefixes) {
      const [files] = await bucket.getFiles({ prefix })
      await Promise.allSettled(files.map(file => file.delete()))
    }
  })

  const [admin, owner] = await Promise.all([signIn(administrator, true), signIn(tenant)])
  const application = { restaurantName: 'Sabor Guajiro', responsibleName: 'Responsable de prueba' }
  assert.equal((await call(owner, 'requestAccess', application)).status, 'pending')
  await call(admin, 'platformAction', { action: 'rejectApplication', requestId: 'reject-request', uid: tenant, reason: 'Revisar el nombre' })
  assert.equal((await call(owner, 'requestAccess', { ...application, restaurantName: 'Nuevo Sabor Guajiro' })).status, 'pending')
  assert.equal((await db.doc(`applications/${tenant}`).get()).data().restaurantName, 'Nuevo Sabor Guajiro')
  assert.equal((await db.doc(`audit/${keyOf(admin.uid, 'rejectApplication', 'reject-request')}`).get()).data().details.reason, 'Revisar el nombre')
  const now = Date.now()
  await db.doc(`plans/${planId}`).set({ name: 'Prueba integral', price: 10000, periodMonths: 1, modules: MODULES, archived: false })
  await db.doc(`restaurants/${tenant}`).set({ slug: menuSlug, name: 'Sabor Guajiro', ownerUid: tenant, planId, status: 'active', overrides: {}, startsAt: Timestamp.fromMillis(now - DAY), endsAt: Timestamp.fromMillis(now + DAY) })
  await db.doc(`restaurants/${tenant}/members/${tenant}`).set({ role: 'owner', active: true })
  await reservation.set({ restaurantId: tenant })

  const draftFile = `templateDrafts/${templateId}/thumbnail.png`
  await bucket.file(draftFile).save(pixel, { resumable: false, metadata: { contentType: 'image/png' } })
  assert.notEqual((await assetResponse(draftFile)).status, 200)
  const document = { version: 2, pages: [{ id: 'page', width: 360, height: 800,
    objects: [{ id: 'catalog', type: 'catalog', x: 20, y: 50, width: 310, height: 710 }],
  }] }
  const template = { templateId, name: 'Plantilla de prueba', description: 'Prueba de publicación', style: 'Editorial', cuisine: 'Colombiana',
    orientation: 'Vertical', thumbnail: { src: `cv-storage:${draftFile}`, width: 240, height: 300 }, document }
  await call(admin, 'platformAction', { action: 'saveTemplate', requestId: 'save-template', ...template })
  const list = await call(admin, 'platformAction', { action: 'listTemplateDrafts' })
  assert.ok(list.items.some(({ id, document }) => id === templateId && !document))
  const saved = await call(admin, 'platformAction', { action: 'publishTemplate', requestId: 'publish-template', templateId })
  assert.equal(saved.status, 'published')
  const catalogRef = db.doc(`templates/${templateId}`)
  const catalog = (await catalogRef.get()).data()
  assert.match(catalog.thumbnail.src, new RegExp(`^cv-storage:templatePublic/${templateId}/${saved.versionId}/`))
  const templateAsset = catalog.thumbnail.src.slice('cv-storage:'.length)
  assert.equal((await assetResponse(templateAsset)).status, 200)
  await call(admin, 'platformAction', { action: 'archiveTemplate', requestId: 'archive-template', templateId })
  assert.equal((await catalogRef.get()).data().status, 'archived')
  assert.equal((await db.doc(`templates/${templateId}/versions/${saved.versionId}`).get()).data().status, 'published')
  assert.equal((await assetResponse(templateAsset)).status, 200)

  const sourcePhoto = `restaurants/${tenant}/products/plato.png`
  await bucket.file(sourcePhoto).save(pixel, { resumable: false, metadata: { contentType: 'image/png' } })
  const data = {
    restaurant: { name: 'Sabor Guajiro', privateEmail: 'example@test.invalid' },
    categories: [{ id: 'entradas', name: 'Entradas' }],
    dishes: [{ id: 'patacon', categoryId: 'entradas', type: 'simple', name: 'Patacón', price: 12000, photo: `cv-storage:${sourcePhoto}` }],
    designEditor: { brand: { colors: ['#a44730'] } },
  }
  const imported = await call(owner, 'migrateMenu', { restaurantId: tenant, requestId: 'import', data })
  assert.equal(imported.slug, menuSlug)
  assert.equal(imported.published, true)
  const retry = await call(owner, 'migrateMenu', { restaurantId: tenant, requestId: 'other-key', data })
  assert.equal(retry.alreadyMigrated, true)
  const publicRef = db.doc(`publicMenus/${menuSlug}`)
  const publication = (await publicRef.get()).data()
  assert.equal(publication.data.restaurant.privateEmail, undefined)
  assert.equal(publication.data.designEditor, undefined)
  assert.equal(publication.data.dishes.length, 1)
  const publishedPhoto = publication.data.dishes[0].photo.slice('cv-storage:'.length)
  assert.match(publishedPhoto, /^menuPublic\/sabor-guajiro\//)
  assert.equal((await assetResponse(publishedPhoto)).status, 200)
  const products = db.doc(`restaurants/${tenant}/draft/products`)
  await products.set({ dishes: data.dishes.map(item => ({ ...item, photo: 'cv-storage:restaurants/other/products/plato.png' })) })
  await call(owner, 'publishMenu', { restaurantId: tenant, requestId: 'foreign-asset' }, 'PERMISSION_DENIED')
  await products.set({ dishes: data.dishes.map(item => ({ ...item, price: 15000 })) })
  await call(owner, 'publishMenu', { restaurantId: tenant, requestId: 'publish-updated' })
  assert.equal((await publicRef.get()).data().data.dishes[0].price, 15000)
  await call(admin, 'platformAction', { action: 'withdrawMenu', restaurantId: tenant, requestId: 'withdraw-menu', reason: 'Prueba de retirada' })
  assert.equal((await publicRef.get()).exists, false)
  assert.notEqual((await assetResponse(publishedPhoto)).status, 200)
})
