import { glyphs, icons, tintedPixels, illustrations } from './icons/art.js'

const root = document.documentElement
const choices = { icons: ['rounded', 'pixel'], theme: ['violet', 'lime'] }
const storageKey = 'wanaka-k6:appearance'
const labels = root.lang === 'zh-CN'
  ? ['图标样式', '圆润', '像素', '主题色', '蓝紫色', '青柠绿']
  : ['Icon style', 'Rounded', 'Pixel', 'Accent color', 'Blue violet', 'Lime green']

function restore() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storageKey))
  } catch { /* Private browsing can restrict storage. */ }
  for (const [key, values] of Object.entries(choices))
    root.dataset[key] = values.includes(saved?.[key]) ? saved[key] : values[0]
}
restore()

const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
const cache = new Map()
const violetInks = {
  '#c0f000': '#b0b9ff', '#c9dc91': '#b0b9ff',
  '#191a1e': '#ffffff', '#172000': '#ffffff',
}

function source(file, tint) {
  const violet = root.dataset.theme === 'violet'
  if (violet && illustrations[file]) return svgUrl(illustrations[file])
  const round = root.dataset.icons === 'rounded'
  const colorPixel = (violet || tint) && tintedPixels[file]
  if (!icons[file] || (!round && !colorPixel)) return 'assets/' + file
  const [shape, original] = icons[file]
  const themeInk = shape === 'K5 / Tabs / Create' ? '#ffa5eb' : violetInks[original] || original
  const ink = tint || (violet ? themeInk : original)
  const key = (round ? shape : file) + ink
  if (!cache.has(key)) {
    const svg = round ? glyphs[shape] : tintedPixels[file]
    cache.set(key, svgUrl(svg.replaceAll('currentColor', ink)))
  }
  return cache.get(key)
}

export function artwork(file, tint) {
  const img = document.createElement('img')
  img.dataset.asset = file
  if (tint) img.dataset.tint = tint
  img.src = source(file, tint)
  img.alt = ''
  img.draggable = false
  return img
}

const controls = document.createElement('div')
controls.className = 'appearance'
controls.dataset.local = ''
for (const [key, values] of Object.entries(choices)) {
  const group = document.createElement('span')
  group.setAttribute('role', 'group')
  const offset = key === 'icons' ? 0 : 3
  group.setAttribute('aria-label', labels[offset])
  values.forEach((value, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset[key] = value
    const label = labels[offset + i + 1]
    if (key === 'icons') button.textContent = label
    else {
      button.title = label
      button.setAttribute('aria-label', label)
    }
    button.addEventListener('click', () => {
      root.dataset[key] = value
      const { icons, theme } = root.dataset
      try { localStorage.setItem(storageKey, JSON.stringify({ icons, theme })) } catch { /* Session only. */ }
      update()
    })
    group.append(button)
  })
  controls.append(group)
}

export function syncArtwork(container) {
  for (const img of container.querySelectorAll('img[data-asset]')) {
    const url = source(img.dataset.asset, img.dataset.tint)
    if (img.getAttribute('src') !== url) img.src = url
  }
}

function update() {
  for (const button of controls.querySelectorAll('button')) {
    const key = button.dataset.icons ? 'icons' : 'theme'
    button.setAttribute('aria-pressed', String(button.dataset[key] === root.dataset[key]))
  }
  syncArtwork(document)
  document.querySelector('link[rel="icon"]').href = source('fdc7b12817030c17.svg')
  if (document.querySelector('header'))
    root.style.setProperty('--review-arrow', 'url("' + source('7e4b113144539ecd.svg') + '")')
}
const review = document.querySelector('[data-appearance]')
if (review) {
  const caption = document.createElement('span')
  caption.textContent = '预览样式'
  controls.prepend(caption)
  review.replaceWith(controls)
}
update()
addEventListener('storage', e => {
  if (e.key === storageKey) { restore(); update() }
})
addEventListener('pageshow', e => {
  if (e.persisted) { restore(); update() }
})

// Use the empty space beside Top picks. On wide screens keep the switcher
// available outside the phone on other screens for side-by-side comparisons.
export function placeControls(plane, num) {
  if (num === 3) {
    if (controls.parentNode !== plane) plane.append(controls)
    const title = plane.querySelector('[data-name="Top picks"]')
    const hero = plane.querySelector('[data-name="Moonlit Gate / bo-back"]').offsetTop
    const height = Math.min(44, hero - 105)
    const y = Math.max(103, Math.min(title.offsetTop - 7, hero - height - 2))
    controls.style.setProperty('--target', height + 'px')
    controls.style.top = y + 'px'
    title.style.top = y + height / 2 - 15 + 'px'
  } else if (controls.parentNode !== document.body) {
    document.body.append(controls)
    controls.removeAttribute('style')
  }
}

const colors = {
  '#c0f000': 'var(--accent)',
  '#c9dc91': 'var(--soft)',
  '#172000': 'var(--on-accent)',
  '#33382c': 'var(--tint)',
  '#343b22': 'var(--chosen)',
  '#39432e': 'var(--notice-tint)',
  '#364624': 'var(--outgoing)',
  '#4e5925': 'var(--download)',
  '#c0f0001c': 'var(--tab-tint)',
  '#c0f00008': 'var(--faint)',
  '#c0f0000b': 'var(--selection)',
  '#c0f0000f': 'var(--selection-strong)',
}
export function tone(color, node) {
  if (node?.k === 'TEXT') {
    if (color === '#191a1e') return 'var(--on-action)'
    if (color === '#c0f000') return 'var(--tab-text)'
  } else if (node && color === '#ffffff' && (node.label || node.c?.length)) {
    return 'var(--action)'
  }
  if (color === '#c0f000' && (!node || ['Active','Selected','Elapsed','Activity'].includes(node.n)))
    return 'var(--highlight)'
  return colors[color] || color
}
