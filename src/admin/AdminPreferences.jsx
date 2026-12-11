import { Grid2X2, List } from 'lucide-react'
import DataTable from './DataTable.jsx'

function CatalogView({ view, setView }) {
  return <fieldset className="admin-preference-view">
    <legend className="rp-sr-only">Vista del catálogo</legend>
    <div>
      <label><input type="radio" name="catalog-view" checked={view === 'grid'} onChange={() => setView('grid')} /><Grid2X2 size={17} aria-hidden="true" /> Cuadrícula</label>
      <label><input type="radio" name="catalog-view" checked={view === 'table'} onChange={() => setView('table')} /><List size={17} aria-hidden="true" /> Tabla</label>
    </div>
  </fieldset>
}

function PreferenceSwitch({ label, checked, onChange }) {
  return <label className="admin-preference-switch">
    <input type="checkbox" role="switch" aria-label={label} checked={checked}
      onChange={(event) => onChange(event.currentTarget.checked)} />
  </label>
}

export default function AdminPreferences({ view, setView, sidebarCollapsed, setSidebarCollapsed, contextCollapsed, setContextCollapsed }) {
  const rows = [
    { id: 'catalog', label: 'Vista del catálogo', hint: 'Elige cómo se abre el catálogo.', control: <CatalogView view={view} setView={setView} /> },
    { id: 'sidebar', label: 'Barra lateral expandida', hint: 'Muestra los nombres de los módulos junto a sus iconos en escritorio.',
      control: <PreferenceSwitch label="Barra lateral expandida" checked={!sidebarCollapsed} onChange={(value) => setSidebarCollapsed(!value)} /> },
    { id: 'context', label: 'Panel contextual expandido', hint: 'Muestra los detalles del producto seleccionado en escritorio.',
      control: <PreferenceSwitch label="Panel contextual expandido" checked={!contextCollapsed} onChange={(value) => setContextCollapsed(!value)} /> },
  ]
  const columns = [
    {
      id: 'preference', header: 'Preferencia', mobile: 'primary',
      cell: (row) => <div className="admin-preference-copy"><strong>{row.label}</strong><small>{row.hint}</small></div>,
    },
    { id: 'value', header: 'Ajuste', cell: (row) => row.control },
  ]
  return <section className="admin-preferences" aria-labelledby="admin-preferences-title">
    <header className="admin-table-heading"><h2 id="admin-preferences-title">Preferencias del panel</h2><p>Se guardan en este navegador.</p></header>
    <DataTable label="Preferencias del panel" rows={rows} columns={columns} pagination={false} />
  </section>
}
