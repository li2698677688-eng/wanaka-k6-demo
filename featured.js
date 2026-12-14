import { playlist } from './library.js'

// Only the current poster and its two neighbors need to be loaded.
// Keep the existing Figma tap actions and let a vertical drag take over after slop.
export function bindFeatured(view, id, slug, change) {
  if (![1, 18, 41, 61].includes(id)) return
  const area = view.scene.querySelector('[data-name="Game viewport"]')
  const index = playlist.findIndex((item) => item.id === (id === 61 ? 1 : id) && item.slug === slug)
  if (index < 0) return
  const track = document.createElement('div')
  track.className = 'featured-track'
  const neighbor = (direction) => playlist[(index + direction + playlist.length) % playlist.length]
  for (const direction of [-1, 0, 1]) {
    const item = neighbor(direction)
    const poster = document.createElement('div')
    poster.style.top = direction * 100 + '%'
    poster.style.backgroundImage = 'url("assets/' + item.cover + '")'
    poster.style.backgroundPosition = item.focus + '% 50%'
    track.append(poster)
  }
  area.prepend(track)
  let offset = 0,
    pointer,
    dragged = false,
    turning = false
  function slide(direction) {
    if (turning) return
    turning = true
    const end = 'translateY(' + -direction * 100 + '%)'
    const animation = track.animate([{ transform: 'translateY(' + offset + 'px)' }, { transform: end }], {
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : direction ? 195 : 145,
      easing: 'cubic-bezier(.2,.75,.22,1)',
      fill: 'forwards',
    })
    animation.onfinish = () => {
      if (!view.frame.isConnected || view.frame.inert) return
      if (direction) change(neighbor(direction))
      else {
        track.style.transform = ''
        animation.cancel()
        offset = 0
        turning = false
      }
    }
  }
  area.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    e.stopPropagation()
    if (turning) return
    dragged = false
    pointer = { id: e.pointerId, y: e.clientY, x: e.clientX }
    e.target.setPointerCapture(e.pointerId)
  })
  area.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer?.id) return
    const dy = e.clientY - pointer.y
    if (!dragged && Math.abs(dy) < Math.max(9, Math.abs(e.clientX - pointer.x))) return
    dragged = true
    const h = area.offsetHeight
    offset = Math.max(-h, Math.min(h, dy / Number(view.frame.dataset.scale)))
    track.style.transform = 'translateY(' + offset + 'px)'
  })
  function end(e) {
    if (e.pointerId !== pointer?.id) return
    pointer = null
    if (dragged) slide(e.type === 'pointerup' && Math.abs(offset) > 42 ? -Math.sign(offset) : 0)
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(type, end)
  area.addEventListener(
    'click',
    (e) => {
      if ((dragged || turning) && e.detail) e.stopPropagation()
    },
    true,
  )
  view.scene.addEventListener('keydown', (e) => {
    if (e.target !== view.scene && !area.contains(e.target)) return
    if (!['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    slide(e.key.endsWith('Down') ? 1 : -1)
  })
  let wheel = 0
  area.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault()
      if (turning || pointer) return
      wheel += e.deltaY * (e.deltaMode === 1 ? 16 : 1)
      if (Math.abs(wheel) > 36) slide(Math.sign(wheel))
    },
    { passive: false },
  )
}
