import { useState } from 'react'
import AdminShell, { panelHref } from './AdminShell.jsx'
import { useAdminActivity } from './admin-activity.js'
import useAdminPreference from './useAdminPreference.js'
import './admin-tokens.css'

export default function AdminEditorShell({ data, children }) {
  const [collapsed, setCollapsed] = useAdminPreference('cartaviva:editor:sidebar-collapsed', true, [true, false])
  const [query, setQuery] = useState('')
  const activity = useAdminActivity()

  function search() {
    const params = new URLSearchParams({ section: 'dishes' })
    if (query.trim()) params.set('q', query.trim())
    window.location.assign(`/panel?${params}`)
  }

  return <AdminShell restaurant={data.restaurant} section="design-editor" collapsed={collapsed} setCollapsed={setCollapsed}
    query={query} onQueryChange={setQuery} onSearch={search} onNavigate={(section) => window.location.assign(panelHref(section))}
    activity={activity} workspace>
    {children}
  </AdminShell>
}
