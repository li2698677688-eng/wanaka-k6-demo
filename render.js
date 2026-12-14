import { artwork, placeControls, tone } from './appearance.js?v=5'

// Positions and crop matrices use each component's own Figma coordinate system.
const px = (v) => v + 'px'
const asset = (file) => 'url("assets/' + file + '")'
export const layers = new WeakMap()
function paint(el, node) {
  const s = el.style
  if (node.color) {
    if (node.k === 'TEXT') s.color = tone(node.color, node)
    else s.backgroundColor = tone(node.color, node)
  }
  const bg = []
  if (node.gradient) bg.push(node.gradient)
  if (node.image?.[0]) {
    const [file, mode, matrix, opacity] = node.image
    const target = opacity < 1 ? document.createElement('div') : el
    if (target !== el) {
      target.className = 'art'
      target.style.cssText = 'border-radius:inherit;background-repeat:no-repeat;opacity:' + opacity
      el.append(target)
    }
    const style = target.style
    bg.push(asset(file))
    let size = mode === 'FIT' ? 'contain' : 'cover'
    let pos = (node.focus ?? 50) + '% 50%'
    if (matrix && mode === 'CROP') {
      const [x, , u, , , v] = matrix,
        y = matrix[4]
      const [, , w, h] = node.b
      size = px(w / x) + ' ' + px(h / y)
      pos = px((-u * w) / x) + ' ' + px((-v * h) / y)
    }
    style.backgroundSize = (node.gradient ? '100% 100%,' : '') + size
    style.backgroundPosition = (node.gradient ? '0 0,' : '') + pos
    if (node.lazy) target.dataset.poster = bg.join(',')
    else style.backgroundImage = bg.join(',')
  } else if (bg.length) s.backgroundImage = bg.join(',')
  if (node.r) s.borderRadius = [].concat(node.r).map(px).join(' ')
  const shadows = []
  if (node.line?.[0]?.[0]) {
    const [[color], width, align] = node.line
    shadows.push((align === 'INSIDE' ? 'inset ' : '') + '0 0 0 ' + px(width) + ' ' + tone(color))
  }
  for (const [kind, r, offset, rgba] of node.fx || []) {
    if (kind === 'LAYER_BLUR') s.filter = 'blur(' + px(r / 2) + ')'
    if (kind === 'BACKGROUND_BLUR') s.webkitBackdropFilter = s.backdropFilter = 'blur(' + px(r / 2) + ')'
    if (kind.endsWith('_SHADOW'))
      shadows.push(
        (kind === 'INNER_SHADOW' ? 'inset ' : '') +
          [offset.x, offset.y, r].map(px).join(' ') +
          ' rgba(' +
          rgba.join(',') +
          ')',
      )
  }
  if (shadows.length) s.boxShadow = shadows.join(',')
  if (node.o != null) s.opacity = node.o
  if (node.rot) {
    s.transformOrigin = '0 0'
    s.transform = 'rotate(' + -node.rot + 'deg)'
  }
}

function setText(el, n, vars) {
  const [family, weight, size, height, space, align, mode] = n.font
  el.classList.add('text')
  Object.assign(el.style, {
    fontFamily: family + ',sans-serif',
    fontSize: px(size),
    fontWeight: weight,
    lineHeight: px(height || n.b[3]),
    letterSpacing: px(space),
    textAlign: align,
  })
  if (mode === 'TRUNCATE') el.classList.add('truncate')
  else if (n.b[3] > height * 1.25 || n.t.includes('\n')) el.classList.add('wrap')
  el.textContent = vars[n.vt] ?? n.t
}
function labelOf(n) {
  const name = n.n.replace(/^(Action|Art) \/ /, '').replace(/ (action|button)$/, '')
  if (n.n.startsWith('Game / ')) return n.c?.find((c) => c.t)?.t || name
  if (n.n.startsWith('Art / ')) return 'Open ' + (n.events?.ON_CLICK?.go === 197 ? 'profile' : 'details')
  if (name === 'heart selected' || name === 'heart unselected') return 'Like'
  if (name === 'star selected' || name === 'star unselected') return 'Favorite'
  return name.split(' / ')[0]
}
function statusBar(el, n) {
  el.classList.add('status')
  el.setAttribute('aria-hidden', 'true')
  el.innerHTML =
    '<span>9:41</span><span class="levels"><img alt="" src="assets/80aba401500db4c1.svg"><img alt="" src="assets/4a5b16699bad14d4.svg"><span class="battery"><img alt="" src="assets/0e4f860589ba2c7f.svg"></span></span>'
  if (n.levels) {
    el.querySelectorAll('img').forEach((img, i) => (img.src = 'assets/' + n.levels[i]))
    el.style.padding = '2px 33px 0 49px'
  }
}
function makeLayer(n, vars) {
  const el = document.createElement('div')
  layers.set(el, n)
  const [x, y, w, h] = n.b
  el.className = 'layer'
  el.dataset.id = n.id
  el.dataset.name = n.n
  if (n.game) el.dataset.game = n.game
  if (n.current) el.setAttribute('aria-current', 'page')
  el.hidden = n.v ? !vars[n.v] : !!n.hide
  if (n.v || n.vt) el.dataset.bound = ''
  Object.assign(el.style, { left: px(x), top: px(y), width: px(w), height: px(h) })
  paint(el, n)
  if (n.scroll) el.classList.add('scroll', n.scroll === 'VERTICAL' ? 'v' : 'h')
  else if (n.clip) el.style.overflow = 'hidden'
  if (n.k === 'TEXT') setText(el, n, vars)
  if (n.status) statusBar(el, n)
  if (n.progress) el.classList.add('progress')
  if (n.label) {
    el.classList.add('label')
    el.style.color = n.labelColor === '#191a1e' ? 'var(--on-action)' : tone(n.labelColor)
    el.style.fontSize = px(n.size)
    el.textContent = n.label
  }
  if ((n.t || n.label)?.startsWith('+ ')) {
    el.classList.add('inline-plus')
    el.textContent = el.textContent.slice(1).trimStart()
    el.prepend(artwork(n.label ? '40147ea8d4a40b39.svg' : '700d10d6ae6a1c1e.svg'))
  }
  if (n.svg) {
    const icon = artwork(n.svg)
    icon.className = 'art'
    el.append(icon)
  }
  const events = n.events || {}
  if (events.ON_CLICK || events.ON_PRESS || events.ON_DRAG) {
    el.classList.add('hit')
    if (h > 250) el.classList.add('large')
    el.tabIndex = 0
    el.setAttribute('role', 'button')
    el.setAttribute('aria-label', labelOf(n))
    if (/^(heart|star) (un)?selected$/.test(n.n))
      el.setAttribute('aria-pressed', String(n.n.endsWith(' selected')))
    if (events.ON_DRAG || n.n === 'Move') {
      el.classList.add('swipe')
      if (
        ['LEFT', 'RIGHT'].includes(events.ON_DRAG?.motion?.[1]) ||
        n.n.includes(' / after-') ||
        n.n.includes(' / bo-')
      )
        el.classList.add('x')
    }
  }
  for (const child of n.c || []) el.append(makeLayer(child, vars))
  return el
}

export function present(f, num, vars) {
  const frame = document.createElement('div')
  frame.className = 'device'
  const scene = document.createElement('section')
  scene.className = 'scene'
  scene.dataset.screen = num
  scene.setAttribute('aria-label', f.n.split('/').pop().trim())
  scene.tabIndex = -1
  const viewport = document.createElement('div')
  viewport.className = 'viewport'
  const plane = document.createElement('div')
  plane.className = 'plane'
  paint(scene, { gradient: f.gradient, color: f.color })
  frame.append(scene)
  scene.append(viewport)
  viewport.append(plane)
  const dock = f.c.find((n) => n.n === 'Bottom bar')
  const footer = f.c.find((n) => n.n === 'Game & reactions')
  const height = f.b[3]
  const artEnd = dock?.b[1] ?? height
  const items = f.c
    .filter((n) => !(f.tab && n === dock))
    .map((n) => {
      const el = makeLayer(n, vars)
      const home = n.n.endsWith('Home indicator')
      const pinned = num === 3 && n.n === 'Top navigation'
      const fixed = pinned || home || n.status || dock === n || footer === n
      ;(fixed ? scene : plane).append(el)
      return { el, n, fixed, home, pinned }
    })
  let posters
  if (plane.querySelector('[data-poster]')) {
    posters = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue
          target.style.backgroundImage = target.dataset.poster
          delete target.dataset.poster
          posters.unobserve(target)
        }
      },
      { root: plane.querySelector('[data-name="Game library"]') || viewport, rootMargin: '650px 0px' },
    )
    plane.querySelectorAll('[data-poster]').forEach((el) => posters.observe(el))
  }
  const turntable = items.find((o) => o.n.n === 'Turntable' && o.n.b[1] < 125 && o.n.b[3] >= 330)
  const chatSheet = items.some((o) => o.n.n === 'Discussion sheet')
  if (f.events?.ON_DRAG) {
    scene.classList.add('page-swipe')
    layers.set(scene, f)
  }
  for (const control of scene.querySelectorAll('[data-name="Turntable"]')) {
    if (control.querySelector('[data-name="next action"]')) control.classList.add('swipe', 'rotate-view')
  }
  const layout = () => {
    if (document.activeElement?.matches('input,textarea') && frame.style.width) return
    const [, , w, h] = f.b
    const W = innerWidth,
      H = innerHeight
    const wide = w > h
    const rotate = wide && W < H
    const availW = rotate ? H : W,
      availH = rotate ? W : H
    const mobile = !wide && W <= 520
    const scale = mobile ? W / w : Math.min(availW / w, availH / h, wide ? 1.6 : 1)
    const realH = mobile ? Math.round((H / scale) * 1000) / 1000 : h
    const css = getComputedStyle(document.documentElement)
    const topInset = (parseFloat(css.getPropertyValue('--safe-t')) || 0) / scale
    const bottomInset = (parseFloat(css.getPropertyValue('--safe-b')) || 0) / scale
    const native = mobile && (topInset > 0 || realH < h - 24 || /iPhone|Android/i.test(navigator.userAgent))
    const trimT = native ? Math.min(44, 51 - topInset) : 0
    let trimB = native ? Math.min(21, 26 - bottomInset) : 0
    if (f.tab) {
      // Use screen points on phones, even when the source art is scaled.
      const size = mobile ? 56 / scale : 58
      const base = native ? Math.max(10 / scale, bottomInset) : 24
      trimB = h - artEnd - size - base - 6
      scene.style.setProperty('--dock-size', px(size))
      scene.style.setProperty('--dock-bottom', px(base))
    }
    const delta = realH + trimT + trimB - h
    const flowEnd = footer?.b[1] ?? artEnd
    const maxY = flowEnd + delta
    const surfaceH = Math.max(flowEnd, maxY)
    frame.classList.toggle('framed', !mobile && W > w * scale + 10 && !wide)
    frame.classList.toggle('wide', wide)
    const left = (W - (rotate ? realH : w) * scale) / 2
    const top = (H - (rotate ? w : realH) * scale) / 2
    Object.assign(frame.style, {
      width: px(w),
      height: px(realH),
      left: px(left),
      top: px(top),
      transform:
        (rotate ? 'translateX(' + px(realH * scale) + ') rotate(90deg) ' : '') + 'scale(' + scale + ')',
    })
    frame.dataset.scale = scale
    const clearance = h - artEnd - trimB
    viewport.style.bottom = px(f.tab && !footer ? 0 : h - flowEnd - trimB)
    if (f.tab && !footer) viewport.style.scrollPaddingBottom = px(clearance)
    if (num === 3) viewport.style.top = px(103 - trimT)
    plane.style.top = px(num === 3 ? -103 : -trimT)
    if (num !== 3) plane.style.height = px(surfaceH)
    const turnDelta = turntable ? Math.max(-turntable.n.b[3] * 0.46, delta) : 0
    const shift = Math.max(-125, delta)
    const shortfall = Math.min(0, delta - shift)
    let compress = 0
    if (footer) compress = delta
    if (num === 3 && delta < 0) compress = Math.max(-150, delta)
    for (const { el, n, home, fixed, pinned } of items) {
      const [, y, , nh] = n.b
      if (num === 3 && !fixed) {
        el.style.height = px(nh)
        for (const child of el.children) {
          const cn = layers.get(child)
          if (cn) {
            child.style.top = px(cn.b[1])
            child.style.height = px(cn.b[3])
          }
        }
      }
      if (n.status || home) {
        el.hidden = native || (wide && (rotate || W < 1000))
        if (home) el.style.top = px(realH - h + y)
        continue
      }
      if (pinned) {
        el.style.top = px(y - trimT)
        continue
      }
      if (fixed) {
        el.style.top = px(y + realH - h + trimB)
        if (n === dock) el.style.height = px(nh - trimB)
        continue
      }
      // Keep primary actions above the dock when Safari's controls take up height.
      const compact = Math.min(0, Math.max(-135, delta))
      if ([2, 69].includes(num)) {
        if (n.n === 'Cards') {
          el.style.height = px(nh + compact)
          for (const card of el.children) {
            const cn = layers.get(card)
            if (!cn) continue
            const scaleY = (nh + compact) / nh
            card.style.top = px(cn.b[1] * scaleY)
            card.style.height = px(cn.b[3] * scaleY)
          }
        } else if (y > 500) el.style.top = px(y + compact)
        plane.style.height = px(flowEnd + compact)
        continue
      }
      if (num === 58) {
        const hero = y === 171
        const poster = y === 523
        if (hero || poster) {
          el.style.height = px(nh + compact / 2)
          if (poster) el.style.top = px(y + compact / 2)
          for (const child of el.children) {
            const cn = layers.get(child)
            if (cn) child.style.top = px(cn.b[1] + compact / 2)
          }
        } else if (y > 440) el.style.top = px(y + (y > 700 ? compact : compact / 2))
        plane.style.height = px(flowEnd + compact)
        continue
      }
      if ([6, 84].includes(num)) {
        const saved = Math.max(-110, compact)
        if (y >= 270) {
          const dy = saved / 7
          el.style.top = px(y + dy * (1 + (y - 270) / 85))
          el.style.height = px(nh + dy)
          for (const child of el.children) {
            const cn = layers.get(child)
            if (cn) child.style.top = px(cn.b[1] + dy * (cn.n === 'Divider' ? 1 : 0.5))
          }
        } else if (y > 210) el.style.top = px(y + saved / 10)
        plane.style.height = px(flowEnd + saved)
        continue
      }
      if ([27, 31, 59].includes(num)) {
        const create = num === 59
        const shift = Math.max(create ? -70 : -92, compact * (create ? 0.55 : 1))
        if (n.n.startsWith('My Space /')) {
          el.style.height = px(nh + shift)
          for (const child of el.children) {
            const cn = layers.get(child)
            if (!cn) continue
            if (cn.n.startsWith('Art / cat')) {
              child.style.transformOrigin = 'bottom center'
              child.style.scale = 1 + shift / nh
            }
            if (cn.b[3] !== 110) child.style.top = px(cn.b[1] + shift)
          }
        } else if (y > 300) {
          if (create) {
            const dy = compact * 0.118
            el.style.top = px(y + shift + dy * ((y - 373) / 99))
            el.style.height = px(nh + dy * 0.8)
            if (el.firstElementChild) el.firstElementChild.style.top = px(10 + dy * 0.4)
          } else el.style.top = px(y + shift)
        }
        plane.style.height = px(flowEnd + shift + (create ? compact * 0.448 : 0))
        continue
      }
      if (num === 127) {
        const fit = Math.min(1, Math.max(0.64, (maxY - 298) / 443))
        const bottom = Math.max(141 + 443 * fit + 115, 798 + delta)
        plane.style.height = px(bottom + 98)
        if (n.n === 'Turntable') {
          el.style.transformOrigin = 'top center'
          el.style.transform = 'scale(' + fit + ')'
        } else if (y >= 798) el.style.top = px(bottom)
        else if (y >= 615) el.style.top = px(y + 443 * (fit - 1))
        continue
      }
      if (chatSheet) {
        plane.style.height = px(maxY)
        plane.style.overflow = 'hidden'
        if (n.n === 'Discussion sheet') {
          const rise = Math.max(60 - y, Math.min(0, delta))
          const list = el.querySelector('.scroll')
          el.style.top = px(y + rise)
          el.style.height = px(nh + delta - rise)
          if (list) list.style.height = px(layers.get(list).b[3] + delta - rise)
        } else if (n.n === 'Dismiss') {
          el.style.height = px(Math.max(5, nh + Math.min(0, delta)))
        } else if (n.n === 'Write comment' || n.n === 'iOS / keyboard') el.style.top = px(y + delta)
        else if (n.n === 'Feedback') el.style.top = px(Math.max(60, y + delta))
        continue
      }
      if (num === 217) {
        const shrink = Math.max(-126, Math.min(delta, 0))
        plane.style.height = px(maxY - shortfall)
        if (y >= 490) el.style.top = px(y + shift)
        else if (n.n === 'Outgoing') el.style.top = px(y + shrink * 0.89)
        else if (n.n === 'Panel') {
          el.style.height = px(nh + shrink * 0.89)
          for (const child of el.children) {
            const cn = layers.get(child)
            if (!cn) continue
            if (cn.b[1] === 0) child.style.height = px(cn.b[3] + shrink * 0.89)
            else child.style.top = px(cn.b[1] + shrink * 0.89)
          }
        }
        continue
      }
      if ([203, 204].includes(num) && n.n === 'Panel' && y > 700) {
        el.style.top = px(Math.max(596, y + delta))
        plane.style.height = px(Math.max(714, maxY))
        continue
      }
      if (turntable && y >= turntable.n.b[1]) {
        plane.style.height = px(h + turnDelta)
        if (n === turntable.n) {
          el.style.height = px(nh + turnDelta)
          for (const child of el.children) {
            const cn = layers.get(child)
            if (!cn) continue
            if (cn.n.startsWith('Art / ')) {
              child.style.transformOrigin = 'center top'
              child.style.scale = 1 + turnDelta / cn.b[3]
            } else if (cn.b[1] > nh - 60) child.style.top = px(cn.b[1] + turnDelta)
            else if (cn.b[1] > 70) child.style.top = px(cn.b[1] + turnDelta / 2)
          }
        } else el.style.top = px(y + turnDelta)
        continue
      }
      if ([96, 97, 98, 163, 191].includes(num) && y >= 730) {
        el.style.top = px(y + delta)
        continue
      }
      if (n.scroll === 'VERTICAL' && y + nh >= flowEnd - 115) {
        const extend = f.tab && y + nh >= flowEnd - 1 ? clearance : 0
        el.style.height = px(Math.max(130, nh + delta) + extend)
        if (extend) {
          // Extend the content under the glass; let the last row clear it.
          const end = Math.max(...n.c.map((c) => c.b[1] + c.b[3]))
          let space = el.querySelector('.dock-space')
          if (!space) {
            space = document.createElement('div')
            space.className = 'dock-space'
            el.append(space)
          }
          space.style.cssText =
            'position:absolute;width:1px;pointer-events:none;top:' + px(end) + ';height:' + px(extend + 12)
          el.style.scrollPaddingBottom = px(extend)
        }
        plane.style.height = px(maxY + extend)
      }
      if (n.n === 'Game viewport' && footer) {
        const change = Math.max(380 - nh, compress)
        el.style.height = px(nh + change)
        el.style.backgroundSize = n.gradient ? '100% 100%, cover' : 'cover'
        el.style.backgroundPosition = (n.gradient ? '0 0, ' : '') + (n.focus ?? 50) + '% 50%'
        if (!change) paint(el, n)
        for (const child of el.children) {
          const cn = layers.get(child)
          if (!cn) continue
          if (cn.n === 'Drag to look') child.style.height = px(cn.b[3] + change)
          else if (cn.b[3] === nh) child.style.height = px(nh + change)
          else if (cn.b[1] > nh * 0.55) child.style.top = px(cn.b[1] + change)
        }
        plane.style.height = px(flowEnd + change)
      } else if (num === 3 && (compress || delta >= 0)) {
        const trim = Math.max(-144, compress)
        if (delta >= 0) el.style.top = px(y + delta * (y < 105 ? 0 : y < 480 ? 0.34 : 0.83))
        else if (y >= 105) {
          const hero = y === 174 || y === 329
          const card = y === 549
          const cut = trim * 0.45
          const lift = trim * 0.24
          let dy =
            y === 128
              ? lift * 0.48
              : hero
                ? lift + (y === 329 ? cut / 2 : 0)
                : n.game
                  ? trim
                  : trim * (card ? 0.82 : 0.76)
          el.style.top = px(y + dy)
          if (hero) {
            const crop = nh > 200 ? cut : cut / 2
            el.style.height = px(nh + crop)
            for (const child of el.children) {
              const cn = layers.get(child)
              if (cn) child.style.top = px(cn.b[1] + crop)
            }
          } else if (card) {
            for (const child of el.children) {
              const cn = layers.get(child)
              if (!cn) continue
              if (cn.b[1] === 0) child.style.height = px(cn.b[3] + trim * 0.18)
              else child.style.top = px(cn.b[1] + trim * 0.18)
            }
            el.style.height = px(nh + trim * 0.18)
          }
        }
      } else if (!dock && delta > 0 && y >= h - 135) el.style.top = px(y + delta)
    }
    if (num === 3) {
      const last = items.at(-1).el
      plane.style.height = px(parseFloat(last.style.top) + parseFloat(last.style.height) + 14 + clearance)
    }
    placeControls(plane, num)
  }
  return { frame, scene, layout, viewport, tab: f.tab, dispose: () => posters?.disconnect() }
}
