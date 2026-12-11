import '@fontsource-variable/playfair-display'
import '@fontsource-variable/oswald'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/dancing-script'
import '@fontsource-variable/cinzel'
import '@fontsource-variable/caveat'
import '@fontsource-variable/orbitron'
import '@fontsource-variable/teko'

export const FONTS = [
  ['dm-sans', 'DM Sans', 'DM Sans Variable', 'Sans serif'],
  ['fraunces', 'Fraunces', 'Fraunces Variable', 'Serif'],
  ['cormorant', 'Cormorant Garamond', 'Cormorant Garamond Variable', 'Elegantes'],
  ['barlow', 'Barlow Condensed', 'Barlow Condensed', 'Modernas'],
  ['playfair', 'Playfair Display', 'Playfair Display Variable', 'Serif'],
  ['oswald', 'Oswald', 'Oswald Variable', 'Sans serif'],
  ['space-grotesk', 'Space Grotesk', 'Space Grotesk Variable', 'Modernas'],
  ['dancing', 'Dancing Script', 'Dancing Script Variable', 'Caligráficas'],
  ['cinzel', 'Cinzel', 'Cinzel Variable', 'Vintage'],
  ['caveat', 'Caveat', 'Caveat Variable', 'Manuscritas'],
  ['orbitron', 'Orbitron', 'Orbitron Variable', 'Futuristas'],
  ['teko', 'Teko', 'Teko Variable', 'Decorativas'],
].map(([id, label, face, category]) => ({ id, label, family: `"${face}", ${['Serif', 'Elegantes', 'Vintage'].includes(category) ? 'Georgia, serif' : 'sans-serif'}`, category }))

const families = new Map(FONTS.map(({ id, family }) => [id, family]))

export function graphicFont(id) {
  return families.get(id) || families.get('dm-sans')
}
