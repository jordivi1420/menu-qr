import GraphicMenu from '../graphic/GraphicMenu.jsx'
import { seedMenu } from '../menu-data.js'

export default function RemoteTemplatePreview({ document, data = seedMenu, device = 'mobile' }) {
  return document ? <GraphicMenu data={data} document={document} device={device} preview /> : null
}
