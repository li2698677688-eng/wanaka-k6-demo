import { artwork, syncArtwork } from './appearance.js?v=5'

// Adapt the exported page hierarchy once, before creating per-game variants.
// Only the original five-destination bar is global. Trial, chat and detail bars
// use the same Figma layer name but are local controls.
const child = (node, name) => node?.c?.find((n) => n.n === name)
const rowName = 'Discover / Featured / Following'
const items = ['Home', 'Featured', 'Messages', 'You']
const friendsPages = new Set()

function homeRow(row, friendsActive) {
  row.n = 'Home sections'
  const middle = row.c[1]
  middle.n = middle.c[0].n = middle.c[0].t = 'Friends'
  if (friendsActive) delete middle.events
  else middle.events = { ON_CLICK: { go: 5, motion: ['DISSOLVE', null, 0.16] } }
  for (const tab of row.c) {
    const text = tab.c[0]
    text.b[0] = 0
    text.b[2] = tab.b[2]
    text.font[5] = 'center'
    tab.current = !!child(tab, 'Active')
  }
  return row
}

export function prepareNavigation(screens) {
  const source = structuredClone(child(child(screens[1], 'Top navigation'), rowName))
  const heading = child(child(screens[6], 'Top navigation'), 'Messages')
  for (const [id, frame] of Object.entries(screens)) {
    const bar = child(frame, 'Bottom bar')
    const header = child(frame, 'Top navigation')
    const row = child(header || frame, rowName)
    if (!child(bar, 'Games')) {
      // Trials have their own action strip. Keep the exits to the Home sections.
      if (row) {
        const middle = row.c[1]
        middle.c = [structuredClone(source.c[0].c[0])]
        homeRow(row, false)
      }
      continue
    }
    const selected = (name) => child(child(bar, name), 'Current tab')
    const friends = !!selected('Friends')
    const feed = !!child(frame, 'Game viewport')
    frame.tab = feed ? 'Featured' : ['Messages', 'You', 'Create'].find(selected) || 'Home'
    if (friends) {
      friendsPages.add(Number(id))
      // The existing Feed / Playing / Rooms switcher is now nested in Home.
      // Give only the first level an underline.
      const sections = child(frame, 'Tabs')
      if (sections) {
        const marker = child(sections, 'Selected')
        const center = marker.b[0] + marker.b[2] / 2
        sections.n = 'Friends sections'
        sections.c = sections.c.filter((n) => n !== marker && n.n !== 'Divider')
        for (const tab of sections.c) tab.current = center >= tab.b[0] && center < tab.b[0] + tab.b[2]
      }
      const tabs = homeRow(structuredClone(source), true)
      if (header) header.c[header.c.indexOf(child(header, 'Friends'))] = tabs
      else {
        const title = child(frame, 'Friends')
        frame.c[frame.c.indexOf(title)] = {
          id: title.id,
          n: 'Top navigation',
          b: [0, 51, 414, 52],
          c: [tabs],
        }
      }
    } else if (feed && row) {
      // Retain the adjacent search and library buttons, including the 375pt layout.
      const title = structuredClone(heading)
      title.id = row.id
      title.n = 'Page title'
      title.t = 'Featured'
      if (!header) title.b[1] += row.b[1]
      const parent = header || frame
      parent.c[parent.c.indexOf(row)] = title
    } else if (row) homeRow(row, false)
  }
}

export const isFriends = (num) => friendsPages.has(num)

// The Home, Messages, You and Create slots keep their original K6 asset keys.
// artwork resolves each key to the matching K5 component in Rounded mode.
// Featured previously had only a text tab. Use the Figma play symbol in the
// sky blue of the former second tab, without changing play buttons elsewhere.
function button(name, originalBar) {
  const el = document.createElement('button')
  el.type = 'button'
  el.dataset.name = name
  el.setAttribute('aria-label', name)
  el.title = name
  const original = name === 'Home' ? 'Games' : name
  const image =
    name === 'Featured'
      ? artwork('04bc1345e0cc7937.svg', '#8BDBFF')
      : artwork(child(child(originalBar, original), original + ' / Pixel').svg)
  el.append(image)
  return el
}

export function createDock(homeScreen, select) {
  const originalBar = child(homeScreen, 'Bottom bar')
  const dock = document.createElement('div')
  dock.className = 'tab-dock'
  dock.dataset.local = ''
  const nav = document.createElement('nav')
  nav.setAttribute('aria-label', 'Main')
  const buttons = items.map((name) => button(name, originalBar))
  const add = button('Create', originalBar)
  const dot = document.createElement('span')
  dot.dataset.name = 'Unread'
  dot.setAttribute('aria-hidden', 'true')
  buttons[2].append(dot)
  nav.append(...buttons)
  dock.append(nav, add)
  const all = [...buttons, add]
  let drag
  const slide = (index) => nav.style.setProperty('--position', index)
  const activeIndex = () => items.indexOf(dock.dataset.active)
  for (const el of all) el.addEventListener('click', () => select(el.dataset.name))
  nav.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return
    drag = { x: event.clientX, start: activeIndex(), moving: false }
  })
  nav.addEventListener('pointermove', (event) => {
    if (!drag || !event.isPrimary || !event.buttons) return
    if (!drag.moving && Math.abs(event.clientX - drag.x) < 6) return
    if (!drag.moving) {
      nav.setPointerCapture(event.pointerId)
      nav.classList.add('dragging')
      drag.moving = true
    }
    const rect = nav.getBoundingClientRect()
    drag.index = Math.max(0, Math.min(3, (4 * (event.clientX - rect.left)) / rect.width - 0.5))
    slide(drag.index)
  })
  function release(event) {
    // Touch starts on a button. Capture moving to the nav releases that
    // button's implicit capture, but the drag is still in progress.
    if (!drag || !event.isPrimary || (event.type === 'lostpointercapture' && event.target !== nav)) return
    const { moving, index, start } = drag
    drag = null
    nav.classList.remove('dragging')
    if (!moving) return
    const rect = nav.getBoundingClientRect()
    if (event.type === 'pointerup' && event.clientY >= rect.top - 32 && event.clientY <= rect.bottom + 32)
      select(items[Math.round(index)])
    slide(activeIndex() >= 0 ? activeIndex() : start)
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) nav.addEventListener(type, release)
  return (scene, active, unread) => {
    const focus = dock.contains(document.activeElement) && document.activeElement.matches(':focus-visible')
    const switching = dock.isConnected && dock.dataset.active !== active
    // The desktop appearance picker is also available on screens without a dock.
    if (!dock.isConnected) syncArtwork(dock)
    scene.append(dock)
    // The renderer replaces its frame on navigation. Resolve the thumb's
    // previous position in this frame before transitioning to the next one.
    if (switching) void nav.offsetWidth
    dock.dataset.active = active
    for (const el of all) {
      if (el.dataset.name === active) el.setAttribute('aria-current', 'page')
      else el.removeAttribute('aria-current')
    }
    dot.hidden = !unread
    buttons[2].setAttribute('aria-label', unread ? 'Messages, unread' : 'Messages')
    if (active !== 'Create') slide(activeIndex())
    if (focus) dock.querySelector('[aria-current]').focus({ preventScroll: true })
  }
}
