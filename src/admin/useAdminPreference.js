import { useState } from 'react'

export default function useAdminPreference(key, fallback, allowed) {
  const [value, setValue] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key))
      return allowed.includes(saved) ? saved : fallback
    } catch { return fallback }
  })

  function change(next) {
    if (!allowed.includes(next)) return
    setValue(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* The browser can still use this setting for the current session. */ }
  }

  return [value, change]
}
