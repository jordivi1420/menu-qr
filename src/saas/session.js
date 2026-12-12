import { useEffect, useState } from 'react'
import { getIdTokenResult, onIdTokenChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from './firebase.js'

export function useDocument(path) {
  const key = Array.isArray(path) ? path.join('/') : null
  const [state, setState] = useState({})
  useEffect(() => {
    if (!key) return
    return onSnapshot(doc(db, key), snapshot => {
      setState({ key, value: snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null })
    }, error => setState({ key, error }))
  }, [key])
  return !key ? {} : state.key === key ? state : { loading: true }
}

export function useSession() {
  const [session, setSession] = useState({ loading: true })
  useEffect(() => {
    if (!auth) return
    let ticket = 0
    const cleanup = onIdTokenChanged(auth, async user => {
      const current = ++ticket
      try {
        const token = user && await getIdTokenResult(user)
        if (current !== ticket) return
        setSession({ user, verified: token?.claims.email_verified === true,
          platformAdmin: token?.claims.platformAdmin === true && token.claims.email_verified === true,
          signOut: () => signOut(auth),
        })
      } catch {
        if (current === ticket) setSession({ error: 'No pudimos comprobar la sesión.' })
      }
    })
    return () => { ticket++; cleanup() }
  }, [])
  return session
}
