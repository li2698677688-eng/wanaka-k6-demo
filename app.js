import { layers, present } from './render.js?v=2'
import { bindSession } from './session.js?v=2'
import { bindInputs } from './inputs.js'

const app = document.querySelector('#app')
const notice = document.querySelector('#notice')
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const state = { vars: {} }
const stack = []
let screens,
  current,
  num,
  timeout,
  toast,
  gesture,
  skipClickUntil = 0

function notify(message) {
  clearTimeout(toast)
  notice.textContent = message
  toast = setTimeout(() => (notice.textContent = ''), 1900)
}
function updateVariables(root) {
  const focus = document.activeElement
  root.querySelectorAll('[data-bound]').forEach((el) => {
    const n = layers.get(el)
    if (n.vt) el.textContent = state.vars[n.vt] ?? n.t
    if (!n.v) return
    const old = el.hidden
    el.hidden = !state.vars[n.v]
    if (!el.hidden && old && el.hasAttribute('aria-pressed')) {
      if (el.parentElement?.contains(focus)) el.focus({ preventScroll: true })
      const icon = el.querySelector('.art')
      if (!reduce.matches)
        icon?.animate([{ scale: '.8' }, { scale: '1.18', offset: 0.48 }, { scale: '1' }], {
          duration: 215,
          easing: 'ease-out',
        })
    }
  })
}

function run(event, el, timed = false) {
  if (!event) return
  if (event.set) Object.assign(state.vars, event.set)
  if (event.go === -1) {
    back()
    return
  }
  if (layers.get(el)?.n === 'Copy link') {
    const url = new URL(location.href)
    url.hash = stack.at(-1)?.id || 3
    if (navigator.clipboard)
      navigator.clipboard.writeText(url.href).catch(() => notify('Copy the page address to share'))
    else notify('Copy the page address to share')
  }
  if (event.go) go(event.go, event.motion, timed)
  else if (event.set) updateVariables(current.scene)
}

function remember() {
  return {
    id: num,
    scroll: [current.viewport, ...current.scene.querySelectorAll('.scroll')].map((el) => [
      el.scrollLeft,
      el.scrollTop,
    ]),
  }
}
function animate(previous, next, motion) {
  if (!previous || !motion || reduce.matches) {
    previous?.frame.remove()
    return
  }
  previous.frame.inert = true
  previous.frame.setAttribute('aria-hidden', 'true')
  const [type, dir, duration] = motion
  const opts = { duration: Math.round(duration * 1000), easing: 'cubic-bezier(.18,.72,.28,1)' }
  const axis = { LEFT: 'X(100%)', RIGHT: 'X(-100%)', TOP: 'Y(100%)', BOTTOM: 'Y(-100%)' }[dir]
  let target = next.scene,
    start = { opacity: 0 }
  if (type === 'PUSH' && axis) {
    const vertical = dir === 'TOP' || dir === 'BOTTOM'
    const lookup = vertical ? '[data-name="Game viewport"]' : '.swipe.x'
    const match = next.scene.querySelector(lookup)
    const old = previous.scene.querySelector(lookup)
    if (match && old) {
      target = match
      const parent = target.parentElement
      const replica = old.cloneNode(true)
      replica.inert = true
      replica.removeAttribute('data-id')
      replica.style.pointerEvents = 'none'
      const clip = document.createElement('div')
      clip.style.cssText =
        'position:absolute;overflow:hidden;pointer-events:none;border-radius:' + target.style.borderRadius
      for (const p of ['width', 'height', 'left', 'top']) clip.style[p] = target.style[p]
      replica.style.left = replica.style.top = '0px'
      clip.append(replica)
      parent.insertBefore(clip, target)
      const outgoing = axis.replace(/\(-?/, axis.includes('-') ? '(' : '(-')
      replica.animate([{ transform: 'none' }, { transform: 'translate' + outgoing }], opts)
      clip.animate([{ opacity: 1 }, { opacity: 1 }], opts).finished.finally(() => clip.remove())
    }
    start = { transform: 'translate' + axis }
  } else if (type === 'SMART_ANIMATE') {
    const before = previous.scene.querySelectorAll('.layer')
    const seen = new Map()
    for (const el of before) {
      const name = el.dataset.name
      seen.set(name, seen.has(name) ? null : el)
    }
    for (const el of next.scene.querySelectorAll('.layer')) {
      const old = seen.get(el.dataset.name)
      if (
        !old ||
        old.hidden ||
        el.hidden ||
        old.parentElement?.dataset.name !== el.parentElement?.dataset.name
      )
        continue
      const dx = old.offsetLeft - el.offsetLeft,
        dy = old.offsetTop - el.offsetTop
      if ((dx || dy) && Math.abs(dx) + Math.abs(dy) < 430)
        el.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }], opts)
    }
  }
  const animation = target.animate([start, { opacity: 1, transform: 'none' }], opts)
  animation.finished.finally(() => previous.frame.remove())
}

function show(id, motion, saved) {
  clearTimeout(timeout)
  const previous = current
  const data = screens[id]
  num = id
  current = present(data, num, state.vars)
  const { frame, scene, layout, viewport } = current
  app.append(frame)
  layout()
  if (saved)
    [viewport, ...scene.querySelectorAll('.scroll')].forEach((el, i) => {
      if (saved.scroll[i]) el.scrollTo(...saved.scroll[i])
    })
  bindInputs({ root: scene, num, go, state, back, notify })
  document.title = 'Wanaka · ' + scene.getAttribute('aria-label')
  if (previous && previous.frame.contains(document.activeElement)) scene.focus({ preventScroll: true })
  animate(previous, current, motion)
  const delay = bindSession(scene, num, state, notify)
  const handle = scene.querySelector('[data-name="Drag handle"]')
  if (handle) bindSheet(handle)
  const auto = data.events?.AFTER_TIMEOUT
  if (auto) timeout = setTimeout(() => run(auto, null, true), delay || auto.delay)
}
function go(id, motion = ['DISSOLVE', null, 0.18], replace = false) {
  id = Number(id)
  if (id === 6 && state.read && num !== 84) id = 84
  if (id === 7 && state.published && num !== state.published) id = state.published
  if ([142, 186].includes(id) || /· (Publish|Published|Profile)$/.test(screens[id]?.n || '')) {
    if (screens[id]?.c.some((n) => n.n === 'Bottom bar')) state.published = id
  }
  if (!screens[id] || id === num) return
  if (!replace && !screens[num].events?.AFTER_TIMEOUT) {
    stack.push(remember())
    history.pushState({ depth: stack.length }, '', '#' + id)
  } else history.replaceState({ depth: stack.length }, '', '#' + id)
  show(id, motion)
}
function back() {
  if (stack.length && history.state?.depth) history.back()
  else if (num !== 3) go(3, undefined, true)
}
function fromAddress() {
  const id = parseInt(location.hash.slice(1), 10)
  return screens[id] ? id : 3
}
addEventListener('popstate', () => {
  if (!screens) return
  const id = fromAddress()
  const depth = history.state?.depth ?? 0
  const restore = stack[depth]
  if (depth < stack.length) stack.length = depth
  else if (depth > stack.length) stack.push(remember())
  show(id, ['DISSOLVE', null, 0.16], restore?.id === id ? restore : null)
})
addEventListener('resize', () => current?.layout())
addEventListener('focusout', () => requestAnimationFrame(() => current?.layout()))

function bindSheet(handle) {
  const sheet = handle.parentElement
  const composer = current.scene.querySelector('[data-name="Write comment"]')
  let y = null
  handle.onpointerdown = (e) => {
    y = e.clientY
    handle.setPointerCapture(e.pointerId)
  }
  handle.onpointermove = (e) => {
    if (y === null) return
    const dy = Math.max(0, e.clientY - y) / Number(current.frame.dataset.scale)
    for (const panel of [sheet, composer]) if (panel) panel.style.translate = '0 ' + dy + 'px'
  }
  handle.onpointerup = (e) => {
    if (e.clientY - y > 62) {
      const close = sheet.querySelector('[data-name="close button"]')
      if (close) run(layers.get(close).events.ON_CLICK, close)
      else back()
    }
    y = null
  }
  handle.onlostpointercapture = () => {
    y = null
    for (const panel of [sheet, composer])
      if (panel) {
        const translate = panel.style.translate
        panel.style.translate = ''
        if (translate && !reduce.matches)
          panel.animate([{ translate }, { translate: 'none' }], { duration: 180, easing: 'ease-out' })
      }
  }
}

function hit(e) {
  if (!current || !current.frame.contains(e.target) || e.target.closest('[data-local]')) return null
  return e.target.closest('.hit')
}
app.addEventListener('click', (e) => {
  if (e.detail && performance.now() < skipClickUntil) return
  const el = hit(e)
  if (el) run(layers.get(el).events.ON_CLICK, el)
})
app.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return
  skipClickUntil = 0
  const el = hit(e)
  const drag = e.target.closest('.swipe,.page-swipe')
  if (!drag && !el) return
  if (e.target.closest('[data-local]') || !current.frame.contains(e.target)) return
  if (!drag && !layers.get(el).events.ON_PRESS) return
  gesture = { el: el || drag, drag, x: e.clientX, y: e.clientY, pointer: e.pointerId }
  el?.classList.add('pressed')
  if (drag && el === drag) el.setPointerCapture(e.pointerId)
})
app.addEventListener('pointermove', (e) => {
  if (gesture?.pointer !== e.pointerId) return
  const { el, x, y } = gesture
  if (layers.get(el)?.n === 'Move') {
    const dx = e.clientX - x,
      dy = e.clientY - y,
      f = Math.max(1, Math.hypot(dx, dy) / 22)
    el.style.setProperty('--dx', dx / f + 'px')
    el.style.setProperty('--dy', dy / f + 'px')
  }
})
function stopGesture(e) {
  if (!gesture || (e.pointerId != null && gesture.pointer !== e.pointerId)) return
  const { el, drag, x, y } = gesture
  el.classList.remove('pressed')
  gesture = null
  if (!drag || e.type !== 'pointerup' || !current.frame.contains(el)) return
  const dx = e.clientX - x,
    dy = e.clientY - y
  if (Math.hypot(dx, dy) < 14) return
  skipClickUntil = performance.now() + 420
  if (drag.classList.contains('rotate-view') && Math.abs(dx) > Math.abs(dy)) {
    const arrow = drag.querySelector(dx > 0 ? '[data-name="left action"]' : '[data-name="next action"]')
    const turn = layers.get(arrow)?.events?.ON_CLICK
    if (turn) {
      run(turn, arrow)
      return
    }
  }
  const action = layers.get(drag).events?.ON_DRAG
  if (!action) return
  if (drag.classList.contains('x') && Math.abs(dy) > Math.abs(dx)) return
  if (['TOP', 'BOTTOM'].includes(action.motion?.[1]) && Math.abs(dx) > Math.abs(dy)) return
  const gallery = [
    [8, 9, 65],
    [37, 38, 80],
  ].find((g) => g.includes(num))
  if (gallery && dx > 0) {
    go(gallery[(gallery.indexOf(num) + 2) % 3], ['PUSH', 'RIGHT', 0.18])
    return
  }
  run(action, drag)
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  app.addEventListener(type, stopGesture)
addEventListener('blur', stopGesture)
addEventListener('keydown', (e) => {
  if (!current || e.target.closest('input,textarea,[data-local]')) return
  if (e.key === 'Escape') {
    back()
    return
  }
  const el = hit(e)
  if (!el) return
  const events = layers.get(el).events
  if ([' ', 'Enter'].includes(e.key)) {
    e.preventDefault()
    run(events.ON_CLICK || events.ON_DRAG, el)
    if (events.ON_PRESS) {
      el.classList.add('pressed')
      setTimeout(() => el.classList.remove('pressed'), 180)
    }
  } else if (events.ON_DRAG && e.key.startsWith('Arrow')) {
    e.preventDefault()
    run(events.ON_DRAG, el)
  }
})

async function start() {
  const loading = document.getElementById('loading')
  try {
    const response = await fetch('screens.json?v=2')
    if (!response.ok) throw new Error('Screens unavailable')
    const data = await response.json()
    screens = data.screens
    state.vars = data.vars
    history.replaceState({ depth: 0 }, '', location.href)
    show(fromAddress())
    loading.remove()
  } catch (e) {
    console.error(e)
    current?.frame.remove()
    const retry = document.createElement('button')
    retry.textContent = 'Try again'
    retry.onclick = () => location.reload()
    loading.replaceChildren('Wanaka couldn’t load.', retry)
  }
}
start()
