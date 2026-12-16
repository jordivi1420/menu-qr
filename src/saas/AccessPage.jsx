import { useEffect, useRef, useState } from 'react'
import { createUserWithEmailAndPassword, getIdToken, reload, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, LogOut, Mail, QrCode } from 'lucide-react'
import BrandLogo from '../admin/BrandLogo.jsx'
import { auth, invoke } from './firebase.js'
import './saas-access.css'

const authErrors = {
  'auth/invalid-credential': 'Revisa el correo y la contraseña.',
  'auth/user-not-found': 'Revisa el correo y la contraseña.',
  'auth/wrong-password': 'Revisa el correo y la contraseña.',
  'auth/invalid-email': 'Ingresa un correo electrónico válido.',
  'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.',
  'auth/too-many-requests': 'Hubo varios intentos. Espera unos minutos y vuelve a probar.',
  'auth/weak-password': 'Usa una contraseña de al menos ocho caracteres.',
  'auth/network-request-failed': 'No hay conexión con Firebase. Vuelve a intentarlo.',
}

export function AccountFrame({ title, children, footer, wide = false, split = false, headingRef }) {
  const logo = <a className="saas-account__logo" href="/"><BrandLogo /></a>
  const content = <>
    <section className={`saas-account__card${wide ? ' saas-account__card--wide' : ''}`}>
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>{children}
    </section>
    {footer && <footer className="saas-account__footer">{footer}</footer>}
  </>

  if (split) return <main className="saas-account saas-account--sign-in">
    <div className="saas-sign-in__main">
      {logo}
      <div className="saas-sign-in__body">{content}</div>
    </div>
    <aside className="saas-sign-in__art" aria-label="Carta digital de CartaViva">
      <div className="saas-sign-in__art-caption">
        <QrCode aria-hidden="true" />
        <p>Carta digital y pedidos a la mesa</p>
      </div>
    </aside>
  </main>

  return <main className="saas-account">{logo}{content}</main>
}

export default function AccessPage({ session, application, requested = false, administrator = false }) {
  const [mode, setMode] = useState(requested ? 'register' : 'login')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const [email, setEmail] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const formPending = useRef(false)
  const focusHeading = useRef(false)
  const headingRef = useRef(null)
  const user = session.user

  useEffect(() => {
    if (!focusHeading.current) return
    focusHeading.current = false
    headingRef.current?.focus()
  }, [mode])

  async function perform(operation) {
    if (formPending.current) return
    formPending.current = true
    setBusy(true)
    setMessage(null)
    try { await operation() }
    catch (error) { setMessage({ error: true, text: authErrors[error.code] || error.message || 'No pudimos completar la operación.' }) }
    finally {
      formPending.current = false
      setBusy(false)
    }
  }

  function submitCredentials(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const credentialEmail = String(fields.get('email')).trim()
    const password = fields.get('password')
    perform(async () => {
      if (mode === 'reset') {
        try {
          await sendPasswordResetEmail(auth, credentialEmail)
        } catch (error) {
          if (error.code !== 'auth/user-not-found') throw error
        }
        setMessage({ text: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.' })
      } else if (mode === 'register') {
        const result = await createUserWithEmailAndPassword(auth, credentialEmail, password)
        await sendEmailVerification(result.user)
        setMessage({ text: 'Te enviamos un enlace de verificación.' })
      } else {
        await signInWithEmailAndPassword(auth, credentialEmail, password)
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
  const descriptions = {
    login: administrator ? 'Entra al panel de administración de CartaViva.' : 'Entra al panel de tu restaurante o consulta tu solicitud de acceso.',
    register: administrator ? 'Crea tu cuenta de CartaViva y verifica el correo.' : 'Crea una cuenta y verifica tu correo para enviar la solicitud de tu restaurante.',
    reset: 'Te enviaremos un enlace para cambiar tu contraseña.',
  }
  const pendingLabels = { login: 'Iniciando sesión…', register: 'Creando cuenta…', reset: 'Enviando enlace…' }
  const buttonLabel = mode === 'reset' ? 'Enviar enlace' : titles[mode]

  function select(next) {
    if (formPending.current) return
    focusHeading.current = true
    setMode(next)
    setShowPassword(false)
    setMessage(null)
  }

  return <AccountFrame split headingRef={headingRef} title={titles[mode]} footer={mode === 'login'
    ? <div className="saas-sign-in__register">
        <span>{administrator ? '¿Necesitas una cuenta?' : '¿Tu restaurante aún no tiene acceso?'}</span>
        <button type="button" className="saas-link" disabled={busy} onClick={() => select('register')}>{administrator ? 'Crear cuenta' : 'Solicitar acceso'}</button>
      </div>
    : <button type="button" className="saas-link" disabled={busy} onClick={() => select('login')}><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio de sesión</button>}>
    <p className="saas-sign-in__description">{descriptions[mode]}</p>
    <form key={mode} className="saas-form saas-sign-in__form" onSubmit={submitCredentials} aria-busy={busy}>
      <label htmlFor="saas-sign-in-email">Correo electrónico</label>
      <div className="saas-sign-in__field">
        <Mail size={19} aria-hidden="true" />
        <input id="saas-sign-in-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="correo@ejemplo.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </div>
      {mode !== 'reset' && <>
        <label className="saas-sign-in__password-label" htmlFor="saas-sign-in-password">Contraseña</label>
        <div className="saas-sign-in__field saas-sign-in__field--password">
          <LockKeyhole size={19} aria-hidden="true" />
          <input id="saas-sign-in-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : 1} aria-describedby={mode === 'register' ? 'saas-sign-in-password-help' : undefined} required />
          <button type="button" className="saas-sign-in__visibility" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-controls="saas-sign-in-password" onClick={() => setShowPassword((visible) => !visible)}>
            {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
          </button>
        </div>
        {mode === 'login' && <button type="button" className="saas-link saas-sign-in__recover" disabled={busy} onClick={() => select('reset')}>Olvidé mi contraseña</button>}
        {mode === 'register' && <p className="saas-sign-in__hint" id="saas-sign-in-password-help">Usa al menos 8 caracteres.</p>}
      </>}
      {feedback}
      <button type="submit" className="saas-primary saas-sign-in__submit" disabled={busy}>
        {busy ? pendingLabels[mode] : buttonLabel}
        {busy ? <LoaderCircle className="saas-sign-in__spinner" size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
      </button>
    </form>
  </AccountFrame>
}
