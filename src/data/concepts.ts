export interface Concept {
  id: number
  tag: string
  slug: string
  color: string
  date: string
  displayDate: string
  zhTitle: string
  enTitle: string
  domains: string[]
  keywords: string[]
  paragraphs: string[]
  insight: string
}

const files = import.meta.glob<string>('../../*.md', { query: '?raw', import: 'default', eager: true })
const entryName = /^\.\.\/\.\.\/(\d{4}-\d{2}-\d{2})-(.+)\.md$/

const originalColors = new Map([
  ['2026-11-22-500-mile-email', '#E01E24'],
  ['2026-11-23-shared-space', '#009E4F'],
  ['2026-11-29-petos-paradox', '#6E14F2'],
  ['2026-12-01-hitstop', '#DC006C'],
  ['2026-12-02-baumols-cost-disease', '#EB5600'],
  ['2026-12-03-three-plate-method', '#0085B8'],
  ['2026-12-04-dead-water', '#1922CF'],
])
const additionalColors = ['#B500D6', '#008F7A', '#0052FF', '#C70039', '#007A2F', '#9C5200', '#4B2BFF']

function generatedColor(id: number) {
  const hue = (id * 137.508) % 360
  const saturation = 0.9
  const maxLuminance = 1.05 / 4.5 - 0.05

  function luminance(lightness: number) {
    const chroma = saturation * Math.min(lightness, 1 - lightness)
    const channel = (offset: number) => {
      const sector = (offset + hue / 30) % 12
      const srgb = lightness - chroma * Math.max(-1, Math.min(sector - 3, 9 - sector, 1))
      return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4)
  }

  // Keep vivid hues such as yellow legible with white text.
  let lightness = 40
  while (luminance(lightness / 100) > maxLuminance) lightness--
  return `hsl(${hue.toFixed(3)} 90% ${lightness}%)`
}

let nextAdditionalColor = 0
export const concepts: Concept[] = Object.keys(files).filter((file) => entryName.test(file)).sort().map((file, index) => {
  const [, date, slug] = entryName.exec(file)!
  const source = files[file].replace(/\r\n?/g, '\n')
  const separator = /^---[ \t]*$/m.exec(source)
  const header = source.slice(0, separator?.index ?? source.length)
  const content = separator ? source.slice(separator.index + separator[0].length).trim() : ''
  const heading = header.match(/^#[ \t]+(.+)$/m)?.[1].trim() ?? slug
  const title = heading.match(/^(.*?)\s*(?:（(.+)）|\((.+)\))\s*$/)
  const domains = header.match(/^-[ \t]+\*\*领域\*\*[ \t]*[：:][ \t]*(.*)$/m)?.[1] ?? ''
  const keywords = header.match(/^-[ \t]+\*\*关键词\*\*[ \t]*[：:][ \t]*(.*)$/m)?.[1] ?? ''
  const insight = /^\*\*跨界启发\*\*[ \t]*[：:]?[ \t]*/m.exec(content)
  const body = insight ? content.slice(0, insight.index).trim() : content
  const id = index + 1

  return {
    id,
    tag: `#${id}`,
    slug,
    color: originalColors.get(`${date}-${slug}`) ?? (additionalColors[nextAdditionalColor++] ?? generatedColor(id)),
    date,
    displayDate: date.replaceAll('-', '.'),
    zhTitle: title?.[1].trim() ?? heading,
    enTitle: (title?.[2] ?? title?.[3] ?? '').trim(),
    domains: domains.split(/\s*\/\s*/).map((item) => item.trim()).filter(Boolean),
    keywords: keywords.split(/[、,，]/).map((item) => item.trim()).filter(Boolean),
    paragraphs: body.split(/\n\s*\n/).filter(Boolean),
    insight: insight ? content.slice(insight.index + insight[0].length).trim() : '',
  }
})
