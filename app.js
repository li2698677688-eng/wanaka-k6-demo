import { layers, present } from './render.js?v=5'
import { bindSession } from './session.js?v=2'
import { bindInputs } from './inputs.js?v=4'
import { games } from './catalog.js'
import { gameScreen, prepareLibrary, catalog, comments, gamePages } from './library.js'
import { bindFeatured } from './featured.js'
import { createDock, prepareNavigation, isFriends } from './navigation.js?v=5'

const app = document.querySelector('#app')
const notice = document.querySelector('#notice')
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const state = { vars: {} }
const stack = []
const positions = new Map()
let home = 3
let friends = 5
let profile = 7
let featured = { id: 1, slug: '' }
let slug = ''
const address = (id, game) => '#' + id + (game ? '/' + game : '')
let screens,
  current,
  num,
  timeout,
  toast,
  gesture,
  skipClickUntil = 0

let mountDock
function selectTab(name) {
  if (name === 'Featured') return go(featured.id, undefined, false, featured.slug)
  const destination = { Home: home, Messages: 6, You: profile, Create: 59 }[name]
  if (num === destination) {
    const list = current.scene.querySelector('.scroll.v') || current.viewport
    list.scrollTo({ top: 0, behavior: reduce.matches ? 'instant' : 'smooth' })
    return
  }
  go(destination)
}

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
  const actionName = layers.get(el)?.n
  const previousGame = catalog.get(stack.at(-1)?.slug)
  const returnToFeed =
    previousGame?.template === num && (actionName === 'Collapse to video' || actionName === 'Back to game')
  if (event.go === -1 || returnToFeed) {
    back()
    return
  }
  if (actionName === 'Copy link') {
    const url = new URL(location.href)
    const origin = stack.at(-1)
    url.hash = address(origin?.id || 3, origin?.slug)
    if (navigator.clipboard)
      navigator.clipboard.writeText(url.href).catch(() => notify('Copy the page address to share'))
    else notify('Copy the page address to share')
  }
  if (actionName === 'Friends' && el.closest('[data-name="Home sections"]')) {
    go(friends, event.motion)
  } else if (event.go) go(event.go, event.motion, timed, event.slug)
  else if (event.set) updateVariables(current.scene)
}

function remember() {
  return {
    id: num,
    slug,
    search: current.scene.querySelector('input[type=search]')?.value,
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
  if (previous.tab && next.tab) {
    previous.frame.remove()
    next.viewport.animate([{ opacity: 0.58 }, { opacity: 1 }], { duration: 165, easing: 'ease-out' })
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

function show(id, motion, saved, gameSlug = '') {
  clearTimeout(timeout)
  const previous = current
  previous?.dispose()
  if (previous?.tab && !slug) positions.set(num, remember())
  if (!saved && positions.has(id)) saved = positions.get(id)
  slug = gameSlug
  const game = catalog.get(slug)
  const data = gameScreen(screens, id, game, state.vars)
  num = id
  if ([1, 18, 41, 61].includes(num)) featured = { id: num, slug }
  if (data.tab === 'You' && num !== 207) profile = num
  if (isFriends(num)) friends = num
  if (isFriends(num) || [3, 417, 418].includes(num)) home = num
  current = present(data, num, state.vars)
  const { frame, scene, layout, viewport } = current
  app.append(frame)
  layout()
  if (data.tab) mountDock(scene, data.tab, !state.read && data.tab !== 'Messages')
  bindInputs({ root: scene, num, go, state, back, notify, games, game: game?.template ? null : game })
  bindFeatured(current, num, slug, (next) => go(next.id, null, true, next.slug))
  if (saved?.search) {
    const search = scene.querySelector('input[type=search]')
    if (search) {
      search.value = saved.search
      search.dispatchEvent(new Event('input'))
    }
  }
  if (saved)
    [viewport, ...scene.querySelectorAll('.scroll')].forEach((el, i) => {
      if (saved.scroll[i]) el.scrollTo(...saved.scroll[i])
    })
  document.title = 'Wanaka · ' + scene.getAttribute('aria-label')
  if (previous && previous.frame.contains(document.activeElement)) scene.focus({ preventScroll: true })
  animate(previous, current, motion)
  const delay = bindSession(scene, num, state, notify)
  const handle = scene.querySelector('[data-name="Drag handle"]')
  if (handle) bindSheet(handle)
  const auto = data.events?.AFTER_TIMEOUT
  if (auto) timeout = setTimeout(() => run(auto, null, true), delay || auto.delay)
}
function go(id, motion = ['DISSOLVE', null, 0.18], replace = false, gameSlug) {
  id = Number(id)
  const activeGame = slug && !catalog.get(slug)?.template
  gameSlug ??= activeGame && gamePages.includes(id) && id !== 1 ? slug : ''
  if (activeGame && ((comments.includes(num) && comments.includes(id)) || (num === 56 && id === 78)))
    replace = true
  if (id === 6 && state.read && num !== 84) id = 84
  if (id === 7 && state.published && num !== state.published) id = state.published
  if ([142, 186].includes(id) || /· (Publish|Published|Profile)$/.test(screens[id]?.n || '')) {
    if (screens[id]?.c.some((n) => n.n === 'Bottom bar')) state.published = id
  }
  if (!screens[id] || (id === num && slug === gameSlug)) return
  if (!replace && !screens[num].events?.AFTER_TIMEOUT) {
    stack.push(remember())
    history.pushState({ depth: stack.length }, '', address(id, gameSlug))
  } else history.replaceState({ depth: stack.length }, '', address(id, gameSlug))
  show(id, motion, null, gameSlug)
}
function back() {
  if (stack.length && history.state?.depth) history.back()
  else if (num !== 3) go(3, undefined, true)
}
function fromAddress() {
  const id = parseInt(location.hash.slice(1), 10)
  return screens[id] ? id : 3
}
function gameFromAddress(id) {
  const token = location.hash.split('/')[1]
  const game = catalog.get(token)
  return game && gamePages.includes(id) && (!game.template || id === 1) ? token : ''
}
addEventListener('popstate', () => {
  if (!screens) return
  const id = fromAddress()
  const depth = history.state?.depth ?? 0
  const restore = stack[depth]
  if (depth < stack.length) stack.length = depth
  else if (depth > stack.length) stack.push(remember())
  const token = gameFromAddress(id)
  show(id, ['DISSOLVE', null, 0.16], restore?.id === id && restore.slug === token ? restore : null, token)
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
    prepareLibrary(screens)
    prepareNavigation(screens)
    mountDock = createDock(screens[3], selectTab)
    state.vars = data.vars
    history.replaceState({ depth: 0 }, '', location.href)
    const id = fromAddress()
    show(id, null, null, gameFromAddress(id))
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
