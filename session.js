// Local feedback for the simulated actions. Reloading restores the Figma defaults.
const downloadGroups = [
  { active: [14, 33], paused: [22, 34], ready: [23, 35] },
  { active: [43], paused: [73], ready: [44] },
  { active: [48], paused: [74], ready: [49] },
]
const transfers = new Map()
let tick
function download(root, num) {
  clearInterval(tick)
  const group = downloadGroups.find((g) => [...g.active, ...g.paused, ...g.ready].includes(num))
  if (!group) return 0
  if (group.ready.includes(num)) {
    transfers.delete(group)
    return 0
  }
  const record = transfers.get(group) || { ms: 5500 }
  if (record.until) record.ms = Math.max(80, record.until - performance.now())
  const active = group.active.includes(num)
  record.until = active ? performance.now() + record.ms : 0
  transfers.set(group, record)
  const label = [...root.querySelectorAll('.text')].find((t) => t.textContent.includes('72%'))
  const template = label?.textContent
  const fill = root.querySelector('[data-name="72% downloaded"]')
  function progress() {
    const remaining = active ? record.until - performance.now() : record.ms
    const fraction = Math.min(0.995, 1 - (remaining / 5500) * 0.28)
    if (label) label.textContent = template.replace('72%', Math.floor(fraction * 100.001) + '%')
    if (fill) fill.style.width = 197 * fraction + 'px'
  }
  progress()
  if (active) tick = setInterval(progress, 90)
  return record.ms
}

function preferences(root, num, state, notify) {
  const check = root.querySelector('[data-name="K6 / Icon / check"]')
  const options = [...root.querySelectorAll('.hit')].filter((e) => e.offsetHeight === 53)
  const apply = root.querySelector(num === 63 ? '[data-name="Apply"].hit' : '[data-name="Send report"].hit')
  if (!check || !options.length || !apply) return
  let selected = num === 63 ? state.quality || 'Standard' : 'Game won’t load'
  function choose(label) {
    selected = label
    for (const el of options) {
      const chosen = el.dataset.name === selected
      el.style.backgroundColor = chosen ? 'var(--chosen)' : '#232429'
      el.setAttribute('aria-pressed', String(chosen))
      if (chosen) el.append(check)
    }
  }
  choose(selected)
  for (const el of options) {
    el.dataset.local = ''
    el.addEventListener('click', () => choose(el.dataset.name))
    el.addEventListener('keydown', (e) => {
      if ([' ', 'Enter'].includes(e.key)) {
        e.preventDefault()
        choose(el.dataset.name)
      }
    })
  }
  apply.addEventListener('click', () => {
    if (num === 63) state.quality = selected
    else notify('Report saved in this demo')
  })
}

export function bindSession(root, num, state, notify) {
  if (num === 63 || num === 64) preferences(root, num, state, notify)
  if (num === 84) state.read = true
  if (state.read) root.querySelectorAll('[data-name="Unread"]').forEach((el) => (el.hidden = true))
  if (num === 208 && state.visibility)
    root.querySelector('[data-id="52174:8738"]').textContent = state.visibility
  if (num === 209)
    for (const el of root.querySelectorAll('.hit[data-name="Friends"],.hit[data-name="Only me"]')) {
      el.addEventListener('click', () => {
        state.visibility = el.dataset.name
      })
    }
  if (num === 135 || (num >= 145 && num <= 152)) {
    const rail = root.querySelector('[data-name="Wardrobe categories"]')
    if (rail) {
      const chosen = rail.children[num === 135 ? 2 : num - 145]
      if (chosen)
        rail.scrollLeft = Math.max(0, chosen.offsetLeft - (rail.clientWidth - chosen.offsetWidth) / 2)
    }
  }
  root.querySelectorAll('[data-name="Activity"]').forEach((dot, i) => {
    dot.style.animationDelay = i * 0.12 + 's'
  })
  return download(root, num)
}
