import { useState } from 'react'
import { createUserWithEmailAndPassword, getIdToken, reload, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'
import { ArrowRight, LogOut } from 'lucide-react'
import BrandLogo from '../admin/BrandLogo.jsx'
import { auth, invoke } from './firebase.js'
import './saas-access.css'

const authErrors = {
  'auth/invalid-credential': 'Revisa el correo y la contraseña.',
  'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.',
  'auth/too-many-requests': 'Hubo varios intentos. Espera unos minutos y vuelve a probar.',
  'auth/weak-password': 'Usa una contraseña de al menos ocho caracteres.',
  'auth/network-request-failed': 'No hay conexión con Firebase. Vuelve a intentarlo.',
}

export function AccountFrame({ title, children, footer, wide = false }) {
  return <main className="saas-account">
    <a className="saas-account__logo" href="/"><BrandLogo /></a>
    <section className={`saas-account__card${wide ? ' saas-account__card--wide' : ''}`}>
      <h1>{title}</h1>{children}
    </section>
    {footer && <footer>{footer}</footer>}
  </main>
}

export default function AccessPage({ session, application, requested = false, administrator = false }) {
  const [mode, setMode] = useState(requested ? 'register' : 'login')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const user = session.user

  async function perform(operation) {
    if (busy) return
    setBusy(true)
    setMessage(null)
    try { await operation() }
    catch (error) { setMessage({ error: true, text: authErrors[error.code] || error.message || 'No pudimos completar la operación.' }) }
    finally { setBusy(false) }
  }

  function submitCredentials(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get('email')).trim()
    const password = fields.get('password')
    perform(async () => {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email)
        setMessage({ text: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.' })
      } else if (mode === 'register') {
        const result = await createUserWithEmailAndPassword(auth, email, password)
        await sendEmailVerification(result.user)
        setMessage({ text: 'Te enviamos un enlace de verificación.' })
      } else {
        await signInWithEmailAndPassword(auth, email, password)
      }
    })
  }

  function submitApplication(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    perform(async () => {
      await invoke('requestAccess', {
        restaurantName: fields.get('restaurantName'),
        responsibleName: fields.get('responsibleName'),
      })
      setMessage({ text: 'Tu solicitud llegó al equipo de CartaViva.' })
    })
  }

  const feedback = message && <p className="saas-feedback" role={message.error ? 'alert' : 'status'} data-error={message.error || undefined}>{message.text}</p>
  const signOutLink = <button type="button" className="saas-link" onClick={() => perform(session.signOut)}><LogOut size={16} /> Cerrar sesión</button>

  if (user && !session.verified) return <AccountFrame title="Verifica tu correo" footer={signOutLink}>
    <p>Abre el enlace de verificación que llega a <strong>{user.email}</strong> y después vuelve a esta ventana. Puedes solicitar otro enlace aquí.</p>
    {feedback}
    <div className="saas-account__actions">
      <button className="saas-primary" type="button" disabled={busy} onClick={() => perform(async () => {
        await reload(user)
        await getIdToken(user, true)
        if (!user.emailVerified) setMessage({ error: true, text: 'Tu correo aún está pendiente de verificación.' })
      })}>Ya verifiqué mi correo <ArrowRight size={16} /></button>
      <button className="saas-link" type="button" disabled={busy} onClick={() => perform(async () => {
        await sendEmailVerification(user)
        setMessage({ text: 'Enviamos un nuevo enlace de verificación.' })
      })}>Enviar enlace de verificación</button>
    </div>
  </AccountFrame>

  if (user && application?.status === 'pending') return <AccountFrame title="Solicitud en revisión" footer={signOutLink}>
    <p>Recibimos la solicitud de <strong>{application.restaurantName}</strong>. Puedes volver a esta página para consultar su estado.</p>
    <span className="saas-account__tag">Pendiente</span>
  </AccountFrame>

  if (user) return <AccountFrame title="Solicitar acceso" footer={signOutLink}>
    {application?.status === 'rejected' && <p role="status" className="saas-feedback" data-error>La solicitud anterior fue rechazada. {application.reason}</p>}
    <p>Cuéntanos quién gestionará la carta digital de tu restaurante.</p>
    <form className="saas-form" onSubmit={submitApplication}>
      <label>Restaurante<input name="restaurantName" required minLength={2} maxLength={100} autoComplete="organization" defaultValue={application?.restaurantName} /></label>
      <label>Nombre del responsable<input name="responsibleName" required minLength={2} maxLength={100} autoComplete="name" defaultValue={application?.responsibleName} /></label>
      <label>Correo verificado<input type="email" value={user.email || ''} readOnly /></label>
      {feedback}
      <button className="saas-primary" disabled={busy}>Enviar solicitud <ArrowRight size={16} /></button>
    </form>
  </AccountFrame>

  const titles = { login: 'Iniciar sesión', register: 'Crear cuenta', reset: 'Recuperar contraseña' }
  function select(next) { setMode(next); setMessage(null) }
  return <AccountFrame title={titles[mode]} footer={mode === 'login'
    ? <button type="button" className="saas-link" onClick={() => select('register')}>{administrator ? 'Crear cuenta' : 'Solicitar acceso'}</button>
    : <button type="button" className="saas-link" onClick={() => select('login')}>Volver al inicio de sesión</button>}>
    <p>{mode === 'register' ? administrator ? 'Crea tu cuenta de CartaViva y verifica el correo.' : 'Crea una cuenta y verifica tu correo para enviar la solicitud.' : mode === 'reset'
      ? 'Te enviaremos un enlace para cambiar tu contraseña.' : 'Consulta tu solicitud o abre el panel de CartaViva.'}</p>
    <form className="saas-form" onSubmit={submitCredentials}>
      <label>Correo electrónico<input name="email" type="email" autoComplete="email" required /></label>
      {mode !== 'reset' && <label>Contraseña<input name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : 1} required /></label>}
      {feedback}
      <button className="saas-primary" disabled={busy}>{mode === 'reset' ? 'Enviar enlace' : titles[mode]} <ArrowRight size={16} /></button>
    </form>
    {mode === 'login' && <button type="button" className="saas-link" onClick={() => select('reset')}>Olvidé mi contraseña</button>}
  </AccountFrame>
}
