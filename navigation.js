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

// Symbols are drawn as matched outlines / filled silhouettes, not font
// characters. Pixel mode keeps the same hit areas and navigation semantics.
const symbols = {
  Home: [
    'M3.5 12.5Q3.5 11 4.6 10.1L12.4 3.6Q14 2.3 15.6 3.6L23.4 10.1Q24.5 11 24.5 12.5V22.8Q24.5 25 22.3 25H17.8V18.5A3.8 3.8 0 0 0 10.2 18.5V25H5.7Q3.5 25 3.5 22.8Z',
    'M3 11Q3 10 4.5 8.9L12.4 2.5Q14 1.2 15.6 2.5L23.5 8.9Q25 10 25 11V23.3Q25 26 22.4 26H17.7V20.1A3.7 3.7 0 0 0 10.3 20.1V26H5.6Q3 26 3 23.3Z',
    'M2 10H5V7H8V5H11V2H17V5H20V7H23V10H26V26H17V17H11V26H2ZM5 12V23H8V14H20V23H23V12H20V10H17V8H14V6H11V8H8V10H5Z',
  ],
  Featured: [
    'M6.7 4.8Q6.7 3 8.3 3.9L24 13.1Q25.5 14 24 14.9L8.3 24.1Q6.7 25 6.7 23.2Z',
    'M5.6 5.1Q5.6 1.4 8.8 3.2L24.8 12.2Q28 14 24.8 15.8L8.8 24.8Q5.6 26.6 5.6 22.9Z',
    'M5 2H9V4H13V6H17V8H21V10H24V12H26V16H24V18H21V20H17V22H13V24H9V26H5ZM8 6V22H10V20H14V18H18V16H21V12H18V10H14V8H10V6Z',
  ],
  Messages: [
    'M5.2 20.2A11.1 11.1 0 1 1 10.3 24.4L3.3 25.1Z',
    'M4.2 20.9A12 12 0 1 1 10.1 25.4L3.1 26.1Q1.7 26.3 2.2 25Z',
    'M2 8H4V5H7V3H21V5H24V8H26V19H24V22H21V24H11V26H2V24H4V20H2ZM5 9V18H7V22H9V21H20V19H23V9H21V7H19V6H9V7H7V9Z',
  ],
  You: [
    'M25.4 14A11.4 11.4 0 1 1 2.6 14A11.4 11.4 0 1 1 25.4 14ZM18 10.8A4 4 0 1 1 10 10.8A4 4 0 1 1 18 10.8ZM5.8 21.7C9.1 16.3 18.9 16.3 22.2 21.7',
    'M26.5 14A12.5 12.5 0 1 1 1.5 14A12.5 12.5 0 1 1 26.5 14ZM18.3 10.6A4.3 4.3 0 1 1 9.7 10.6A4.3 4.3 0 1 1 18.3 10.6ZM6.8 20.9C9.6 15.8 18.4 15.8 21.2 20.9A10 10 0 0 1 6.8 20.9Z',
    'M8 2H20V4H24V8H26V20H24V24H20V26H8V24H4V20H2V8H4V4H8ZM8 5V7H5V20H8V17H20V20H23V7H20V5ZM9 20V23H19V20ZM11 8H17V14H11Z',
  ],
  Create: ['M14 4V24M4 14H24', '', 'M12 3H16V12H25V16H16V25H12V16H3V12H12Z'],
}

function button(name) {
  const el = document.createElement('button')
  el.type = 'button'
  el.dataset.name = name
  el.setAttribute('aria-label', name)
  el.title = name
  const [line, filled, pixel] = symbols[name]
  el.innerHTML = `<svg aria-hidden="true" viewBox="0 0 28 28" fill="currentColor" fill-rule="evenodd">
    <path class="outline" fill="none" stroke="currentColor" stroke-width="2.45" stroke-linejoin="round" stroke-linecap="round" d="${line}"/>
    <path class="filled" d="${filled}"/>
    <path class="pixels" d="${pixel}"/>
  </svg>`
  return el
}

export function createDock(select) {
  const dock = document.createElement('div')
  dock.className = 'tab-dock'
  dock.dataset.local = ''
  const nav = document.createElement('nav')
  nav.setAttribute('aria-label', 'Main')
  const buttons = items.map(button)
  const add = button('Create')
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
