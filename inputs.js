// The prototype's search, composer and profile forms share session-only data.
const at = (root, id) => root.querySelector('[data-id="52174:' + id + '"]')
const named = (root, name) => root.querySelector('[data-name="' + name + '"]')
const texts = (root) => [...root.querySelectorAll('.text')]
const hide = (node) => {
  if (node) node.style.display = 'none'
}

function local(node, label, action) {
  if (!node) return
  node.dataset.local = ''
  node.tabIndex = 0
  node.setAttribute('role', 'button')
  node.setAttribute('aria-label', label)
  node.classList.add('local-action')
  node.addEventListener('click', (event) => {
    event.stopPropagation()
    action()
  })
  node.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      event.stopPropagation()
      action()
    }
  })
}

function field(anchor, { value = '', label, placeholder = '', left, right, enter, limit = 120, submit }) {
  const box = anchor.parentElement
  const input = document.createElement('input')
  input.className = 'local-field'
  input.dataset.local = ''
  input.setAttribute('aria-label', label)
  input.autocomplete = 'off'
  input.enterKeyHint = enter
  input.placeholder = placeholder
  input.value = value
  input.maxLength = limit
  input.style.left = left + 'px'
  input.style.width = 'calc(100% - ' + (left + right) + 'px)'
  input.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Escape') input.blur()
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return
    event.preventDefault()
    submit(input)
  })
  hide(anchor)
  box.classList.add('local-box')
  box.append(input)
  return input
}

const searchViews = {
  // Placeholder, heading, first row, distance in layer IDs, first top, row pitch.
  57: [5424, 5425, 5426, 5, 252, 91],
  79: [7811, 7812, 7813, 8, 256, 83],
  85: [8233, 8234, 8235, 6, 256, 83],
  86: [8360, 8361, 8362, 6, 256, 83],
}

function gameResult(template, game, go) {
  const row = template.cloneNode(true)
  const [cover, title, subtitle] = row.children
  row.removeAttribute('data-id')
  row.querySelectorAll('[data-id]').forEach((node) => node.removeAttribute('data-id'))
  row.dataset.game = game.slug
  row.dataset.name = title.dataset.name = game.title
  subtitle.dataset.name = game.genre ? game.genre + '  ·  ' + game.creator : game.creator
  cover.dataset.name = game.title + ' / Cover'
  showPhoto(cover, 'url("assets/' + game.cover + '")')
  if (game.focus != null) cover.style.backgroundPosition = game.focus + '% 50%'
  replaceText(title, game.title, 250)
  replaceText(subtitle, subtitle.dataset.name, 250)
  local(row, game.title + ' by ' + game.creator, () => go(71, undefined, false, game.slug))
  return row
}

function search({ root, num, go, data, games = [] }) {
  const [id, headingId, first, step, top, pitch] = searchViews[num]
  const anchor = at(root, id)
  const heading = at(root, headingId)
  const title = heading.textContent
  const rows = Array.from({ length: 6 }, (_, i) => at(root, first + i * step))
  const keys = rows.map((row) =>
    texts(row)
      .map((el) => el.textContent)
      .join(' ')
      .toLowerCase(),
  )
  // Keep the search field and Back control reachable while scrolling a long result set.
  let results
  if (num === 57) {
    const plane = rows[0].parentElement
    plane.classList.add('local-search-plane')
    results = document.createElement('div')
    results.className = 'layer scroll v'
    results.style.top = top + 'px'
    results.setAttribute('role', 'region')
    results.setAttribute('aria-label', 'Games')
    plane.append(results)
    rows.forEach((row, index) => {
      row.style.top = index * pitch + 'px'
      results.append(row)
    })
    for (const game of games) {
      const row = gameResult(rows[0], game, go)
      row.classList.add('local-missing')
      results.append(row)
      rows.push(row)
      keys.push([game.title, game.creator, game.genre].join(' ').toLowerCase())
    }
  }
  const placeholder = anchor.textContent
  let count = rows.length
  const input = field(anchor, {
    label: placeholder,
    placeholder,
    left: num === 57 ? 47 : 46,
    right: 10,
    enter: 'search',
    submit() {
      input.blur()
      if (!count && num === 57) go(227)
    },
  })
  input.type = 'search'
  input.autocapitalize = 'none'
  input.spellcheck = false
  heading.setAttribute('aria-live', 'polite')
  heading.style.width = '370px'
  input.addEventListener('input', () => {
    const query = input.value.trim().replace(/^@/, '').toLowerCase()
    count = 0
    if (results) results.scrollTop = 0
    rows.forEach((row, i) => {
      const found = query ? keys[i].includes(query) : !row.dataset.game
      row.classList.toggle('local-missing', !found)
      if (found) row.style.top = (results ? 0 : top) + pitch * count++ + 'px'
    })
    heading.textContent = query ? (count ? 'Results' : 'No results found') : title
  })
  if (num === 85) {
    rows.forEach((row) => {
      const name = row.dataset.name
      local(row, 'Message ' + name, () => {
        data.recipient = name
        go(name === 'Ash' ? 203 : 55)
      })
    })
  }
}

function profile({ root, data, go, notify }) {
  const display = field(at(root, 9154), {
    value: data.edit?.name ?? data.name ?? 'Wanaka QA',
    label: 'Display name',
    left: 16,
    right: 48,
    limit: 28,
    enter: 'next',
    submit: () => handle.focus(),
  })
  const handle = field(at(root, 9158), {
    value: data.edit?.handle ?? data.handle ?? '@wanaka_qa',
    label: 'Username',
    left: 16,
    right: 48,
    limit: 25,
    enter: 'done',
    submit: save,
  })
  handle.autocapitalize = 'none'
  handle.spellcheck = false
  data.edit ??= { photo: data.photo }
  if (data.edit.photo) showPhoto(at(root, 9150), data.edit.photo)
  for (const input of [display, handle]) {
    input.parentElement.addEventListener('click', () => input.focus())
    input.addEventListener('input', () => {
      data.edit.name = display.value
      data.edit.handle = handle.value
    })
  }
  function save() {
    const name = display.value.trim()
    const username = handle.value.trim().replace(/^@/, '')
    if (!name || !/^[\p{L}\p{N}_.]{1,24}$/u.test(username)) {
      ;(name ? handle : display).focus()
      notify(name ? 'Use letters, numbers, dots or underscores' : 'Enter a display name')
      return
    }
    data.name = name
    data.handle = '@' + username
    if (data.photo !== data.edit.photo) releasePhoto(data.photo)
    data.photo = data.edit.photo
    go(7)
  }
  local(at(root, 9160), 'Save changes', save)
}

function replaceText(node, value, width) {
  node.textContent = value
  node.style.width = width + 'px'
  node.classList.add('local-line')
}

function showProfile({ root, data }) {
  if (!data.name) return
  if (data.photo) {
    for (const node of root.querySelectorAll('[data-name="Art / 6198"]')) {
      if ([56, 55].includes(parseFloat(node.style.width))) showPhoto(node, data.photo)
    }
  }
  for (const node of texts(root)) {
    const text = node.textContent
    if (text !== 'Wanaka QA' && text !== '@wanaka_qa') continue
    const left = parseFloat(node.style.left) || 0
    const width = left === 84 ? 166 : left === 86 ? 250 : parseFloat(node.style.width) || 112
    replaceText(node, text[0] === '@' ? data.handle : data.name, width)
  }
}

const reactions = ['😁', '🥰', '😂', '😳', '😏', '😅', '🥺', '😌', '😬']

// On a phone the real field also accepts the OS keyboard and composition.
// The keys in the mock are independently operable with a pointer.
function keyboard({ root, num, go }, input, submit, initialSelection = 0) {
  const pad = named(root, 'iOS / keyboard')
  const letters = [...pad.querySelectorAll('[data-name^="Key "]')]
  const shift = named(pad, 'arrowup button')
  const mode = named(pad, '123')
  let upper = false,
    numeric = false
  let example = initialSelection >= 0 && !!input.value
  function edit(value) {
    let start = example ? initialSelection : input.selectionStart
    const end = example ? input.value.length : input.selectionEnd
    if (value === null && start === end && start) {
      const chars = Array.from(input.value.slice(0, start))
      start -= chars.pop().length
    }
    if (input.value.length - end + start + (value?.length || 0) > input.maxLength) return
    input.setRangeText(value ?? '', start, end, 'end')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.scrollLeft = input.scrollWidth
    if (upper && !numeric) {
      upper = false
      update()
    }
  }
  input.addEventListener('input', () => {
    example = false
  })
  input.addEventListener(
    'focus',
    () => {
      if (!example) return
      input.setSelectionRange(initialSelection, input.value.length)
    },
    { once: true },
  )
  function update() {
    const symbols = upper ? '[]{}#%^*+=_\\|~<>€£¥.,?!\'":' : '1234567890-/:;()$&@.,?!\'"_'
    letters.forEach((key, i) => {
      const raw = key.dataset.name.slice(-1)
      const value = numeric ? symbols[i] : upper ? raw.toUpperCase() : raw
      key.querySelector('.text').textContent = value
      key.setAttribute('aria-label', value)
    })
    mode.querySelector('.text').textContent = numeric ? 'ABC' : '123'
    mode.setAttribute('aria-label', numeric ? 'Letters' : 'Numbers')
    shift.setAttribute('aria-pressed', String(upper))
  }
  letters.forEach((key) => {
    const label = key.querySelector('.text')
    local(key, label.textContent, () => edit(label.textContent))
  })
  local(shift, 'Shift', () => {
    upper = !upper
    update()
  })
  local(mode, 'Numbers', () => {
    upper = false
    numeric = !numeric
    update()
  })
  local(named(pad, 'Delete'), 'Delete', () => edit(null))
  local(named(pad, 'space'), 'Space', () => edit(' '))
  local(named(pad, 'return'), 'Send', submit)
  hide(named(pad, 'Emoji reactions'))
  const shortcuts = named(pad, 'Emoji shortcuts')
  ;[...shortcuts.querySelectorAll('[data-name^="image "]')].forEach((node, index) => {
    local(node, reactions[index], () => edit(reactions[index]))
    node.classList.add('local-shortcut')
  })
  if (num === 217 || num === 83) {
    const reveal = () => {
      input.blur()
      shortcuts.classList.toggle('local-highlight')
      shortcuts.querySelector('[data-local]')?.focus({ preventScroll: true })
    }
    local(named(pad, 'smile button'), 'Emoji shortcuts', reveal)
    if (num === 217) local(named(pad, 'down button'), 'Dismiss keyboard', () => go(203))
    else local(at(root, 11650), 'Emoji shortcuts', reveal)
  }
}

function displayComments({ root, data, num, game }) {
  const scroll = named(root, 'Comments / scroll')
  const heading = named(root, 'Discussion sheet').querySelector('.text')
  if (game || data.posts.length) {
    const count = (game?.comments ?? (num === 67 ? 12 : 231)) + data.posts.length
    heading.textContent = count + (count === 1 ? ' comment' : ' comments')
  }
  const feedback = at(root, 9951)
  if (feedback) {
    if (!data.justPosted) hide(feedback)
    else feedback.classList.add('local-feedback')
    data.justPosted = false
  }
  if (!scroll || !data.posts.length) return
  // Keep the exact posted-comment row and reflow longer and repeated posts.
  const latest = at(root, 9867)
  const own = document.createElement('div')
  own.className = 'local-comments'
  for (const post of data.posts.slice(latest ? 1 : 0)) {
    const row = document.createElement('div')
    row.className = 'local-comment'
    const avatar = named(named(root, 'Write comment'), 'Avatar')?.cloneNode(true)
    if (avatar) {
      avatar.removeAttribute('data-id')
      avatar.style.left = '16px'
      avatar.style.top = '17px'
      row.append(avatar)
    }
    const author = document.createElement('strong')
    author.textContent = 'You'
    const stamp = document.createElement('small')
    stamp.textContent = 'Just now'
    row.append(author, document.createTextNode(post), stamp)
    own.append(row)
  }
  scroll.append(own)
  if (latest) {
    latest.classList.add('local-post')
    latest.textContent = data.posts[0]
  }
  const rows = [...scroll.querySelectorAll('[data-name^="Comment / "], [data-name="View 2 replies"]')]
    .filter((node) => !node.classList.contains('text'))
    .map((node) => [node, parseFloat(node.style.top)])
  function layout() {
    if (!scroll.isConnected) return
    const extra = latest ? Math.max(0, latest.offsetHeight - 20) : 0
    own.style.top = (latest ? 92 + extra : 0) + 'px'
    if (latest) at(root, 9868).style.top = 69 + extra + 'px'
    for (const [row, start] of rows) row.style.top = start + extra + own.offsetHeight + 'px'
  }
  requestAnimationFrame(layout)
  document.fonts.ready.then(layout)
}

function comments(ctx) {
  const { root, num, go, state, data, notify, game } = ctx
  displayComments(ctx)
  for (const row of root.querySelectorAll('[data-name^="Comment / "]')) {
    const name = row.dataset.name.split(' / ')[1]
    local(named(row, 'Reply'), 'Reply to ' + name, () => {
      data.reply = name
      delete data.commentDraft
      go(62)
    })
  }
  if (num === 11 || num === 28) {
    local(named(root, 'at button'), 'Mention a friend', () => {
      data.commentDraft = '@'
      go(12)
    })
    return
  }
  const anchor = at(root, { 12: 9768, 62: 11467, 83: 11648 }[num])
  const prefix = num === 62 ? '@' + (data.reply ?? 'Aya') + '  ' : ''
  const example = anchor.textContent.replace(/^@Aya  /, prefix)
  const input = field(anchor, {
    label: 'Write comment',
    placeholder: 'Add a comment…',
    enter: 'send',
    left: 15,
    right: 45,
    value: data.commentDraft ?? example,
    limit: 240,
    submit: post,
  })
  input.classList.add('local-compose')
  hide(named(root, 'Caret'))
  input.addEventListener('input', () => {
    data.commentDraft = input.value
  })
  function post() {
    const text = input.value.trim()
    if (!text || text === '@' || text === prefix.trim()) {
      input.focus()
      notify('Write a comment first')
      return
    }
    data.posts.unshift(text)
    data.justPosted = true
    delete data.commentDraft
    state.vars[game ? game.slug + ':latest' : '52117:28192'] = text
    state.vars[game ? game.slug + ':count' : '52117:28193'] = String(
      (game?.comments ?? 231) + data.posts.length,
    )
    input.blur()
    go(28)
  }
  local(named(root, 'send button'), 'Post comment', post)
  keyboard(ctx, input, post, data.commentDraft == null ? prefix.length : -1)
}

function chat(ctx) {
  const { root, num, go, data } = ctx
  const ash = num !== 55
  const recipient = ash ? 'Ash' : (data.recipient ?? 'Bowie')
  const other = !ash && recipient !== 'Bowie'
  const history = (data.messages[recipient] ??= [])
  if (other) {
    at(root, 8103).textContent = recipient
    for (const id of [8108, 8109, 8111, 8115]) hide(at(root, id))
  }
  const log = document.createElement('div')
  log.className = 'local-log'
  log.dataset.local = ''
  log.setAttribute('role', 'log')
  log.setAttribute('aria-label', 'Messages to ' + recipient)
  log.style.top = (other ? 190 : ash ? 543 : 595) + 'px'
  log.style.bottom = (ash ? 126 : 9) + 'px'
  if (ash) log.classList.add('local-ash')
  function revealLast() {
    if (!log.isConnected || !log.childElementCount) return
    const viewport = root.querySelector('.viewport')
    if (!ash) {
      const plane = root.querySelector('.plane')
      const available = viewport.clientHeight - plane.offsetTop - log.offsetTop - 9
      log.style.height = Math.max(64, available) + 'px'
      if (available < 64) viewport.scrollTop = 64 - available
    }
    log.scrollTop = log.scrollHeight
  }
  function append(message) {
    const bubble = document.createElement('div')
    bubble.textContent = message
    log.append(bubble)
  }
  if (num !== 217) {
    root.querySelector('.plane').append(log)
    history.forEach(append)
    requestAnimationFrame(revealLast)
    if (ash) return
  } else {
    hide(at(root, 8224)) // The prototype's generic "send" hit area covers all keyboard keys.
    const panel = at(root, 8139)
    panel.dataset.local = ''
    panel.removeAttribute('role')
    panel.removeAttribute('tabindex')
    local(at(root, 8140), 'Share', () => go(56))
    panel.removeAttribute('aria-label')
    panel.removeAttribute('href')
  }

  const label = 'Message ' + recipient
  const input = field(at(root, ash ? 8141 : 8122), {
    label,
    placeholder: label + (ash ? '…' : ''),
    value: data.drafts[recipient] ?? '',
    left: ash ? 53 : 17,
    right: 66,
    enter: 'send',
    limit: 500,
    submit: send,
  })
  const smile = at(root, ash ? 8142 : 8123)
  const button = document.createElement('button')
  button.className = 'local-send'
  button.type = 'button'
  button.textContent = 'Send'
  button.dataset.local = ''
  button.addEventListener('click', send)
  input.parentElement.append(button)
  function update() {
    data.drafts[recipient] = input.value
    button.hidden = !input.value.trim()
    smile.classList.toggle('local-missing', !button.hidden)
  }
  function send() {
    const value = input.value.trim()
    if (!value) {
      input.focus()
      return
    }
    history.push(value)
    input.value = ''
    update()
    input.blur()
    if (ash) go(data.chatReturn ?? 203)
    else {
      append(value)
      revealLast()
    }
  }
  input.addEventListener('input', update)
  update()
  if (ash) {
    keyboard(ctx, input, send, -1)
    local(smile, 'Show emoji', () => named(root, 'Emoji shortcuts').classList.toggle('local-highlight'))
  } else {
    const picker = document.createElement('div')
    picker.dataset.local = ''
    picker.className = 'local-reactions'
    picker.hidden = true
    at(root, 8117).append(picker)
    for (const face of reactions) {
      const choice = document.createElement('button')
      choice.type = 'button'
      choice.textContent = face
      choice.addEventListener('click', () => {
        input.value += face
        update()
        picker.hidden = true
      })
      picker.append(choice)
    }
    local(smile, 'Show emoji', () => {
      picker.hidden = !picker.hidden
    })
    input.addEventListener('focus', () => {
      picker.hidden = true
    })
  }
}

function showPreviews({ root, data, go }) {
  const rows = { Ash: 'After school', Bowie: 'Bowie', Aya: 'Aya', Clover: 'Clover', Miko: 'Miko' }
  for (const [name, title] of Object.entries(rows)) {
    const last = data.messages[name]?.at(-1)
    if (!last) continue
    const row = named(root, title)
    if (!row) continue
    const [, time, preview] = texts(row)
    time.textContent = 'Now'
    replaceText(preview, 'You: ' + last, 310)
    hide(named(row, 'Badge'))
    local(row, 'Chat with ' + name, () => {
      data.recipient = name
      go(name === 'Ash' ? 203 : 55)
    })
  }
}

export function bindInputs(ctx) {
  const { num, state } = ctx
  ctx.data = state.input ??= { posts: [], ember: [], messages: {}, drafts: {}, prompts: {} }
  const data = ctx.data
  if (num !== 81 && num !== 210 && data.edit) {
    if (data.edit.photo !== data.photo) releasePhoto(data.edit.photo)
    delete data.edit
  }
  if (![55, 85].includes(num)) delete data.recipient
  if (num === 203 || num === 204) data.chatReturn = num
  if (num === 122) {
    const names = ['Ash', 'Bowie', 'Aya', 'Niko', 'Clover', 'Miko']
    ctx.root.querySelectorAll('[data-name="Action / Chat"]').forEach((node, i) => {
      local(node, 'Message ' + names[i], () => {
        data.recipient = names[i]
        ctx.go(55)
      })
    })
  }
  if (searchViews[num]) search(ctx)
  if (num === 81) profile(ctx)
  else showProfile(ctx)
  if ([11, 12, 28, 62, 83].includes(num)) {
    const game = ctx.game
    const discussion = game
      ? { ...ctx, data: game.discussion, go: (id) => ctx.go(id, undefined, false, game.slug) }
      : ctx
    comments(discussion)
  }
  if (num === 61 && data.posts.length) at(ctx.root, 10000).textContent = String(231 + data.posts.length)
  if (data.ember.length) {
    for (const el of ctx.root.querySelectorAll('[data-name="chat"] .text, [data-name="Discussion"] .text')) {
      if (el.textContent === '12') el.textContent = String(12 + data.ember.length)
    }
  }
  if (num === 67) displayComments({ ...ctx, data: { posts: data.ember } })
  if (num === 88) emberComposer(ctx)
  if (num === 220) {
    const box = at(ctx.root, 8958)
    const input = multiline(box, 'New post', data.postDraft ?? box.textContent, 118)
    input.addEventListener('input', () => {
      data.postDraft = input.value
    })
    local(at(ctx.root, 8970), 'Share', () => {
      if (!input.value.trim()) {
        input.focus()
        ctx.notify('Write a post first')
        return
      }
      data.post = input.value.trim()
      delete data.postDraft
      ctx.go(124)
    })
  }
  if (num === 124 && data.post) {
    const post = document.createElement('div')
    post.className = 'local-comment'
    const label = document.createElement('strong')
    label.textContent = 'You'
    post.append(label, document.createTextNode(data.post))
    const feed = at(ctx.root, 7467)
    feed.append(post)
    post.style.position = 'absolute'
    post.style.top = '96px'
    post.style.padding = '16px 0'
    post.style.width = '100%'
    const space = feed.querySelector('.dock-space')
    if (space) space.style.marginTop = post.offsetHeight + 'px'
    for (const row of feed.querySelectorAll('[data-name^="Feed / "]')) {
      row.style.top = parseFloat(row.style.top) + post.offsetHeight + 'px'
    }
  }
  if (num === 126 || num === 210) choosePhoto(ctx)
  if (num === 125) {
    releasePhoto(data.reference)
    delete data.reference
    delete data.crop
  }
  if (num === 127 || num === 128) reference(ctx)
  const description = named(ctx.root, 'Description')
  if (description?.querySelector('.text')) promptField(ctx, description)
  if ([6, 84].includes(num)) showPreviews(ctx)
  if ([55, 203, 204, 217].includes(num)) chat(ctx)
}

function multiline(box, label, value, height) {
  const area = document.createElement('textarea')
  area.className = 'local-area'
  area.dataset.local = ''
  area.setAttribute('aria-label', label)
  area.value = value
  area.maxLength = 500
  area.style.height = height + 'px'
  area.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Escape') area.blur()
  })
  box.dataset.local = ''
  box.removeAttribute('tabindex')
  box.removeAttribute('role')
  box.removeAttribute('aria-label')
  box.classList.remove('hit')
  box.classList.add('local-box')
  hide(box.querySelector('.text'))
  box.append(area)
  box.addEventListener('click', (event) => {
    if (event.target === box) area.focus()
  })
  return area
}

function promptField({ data, num }, box) {
  const key = [178, 179, 180].includes(num) ? 178 : num === 193 ? 192 : num
  const sample = box.querySelector('.text').textContent
  const input = multiline(box, 'Description', data.prompts[key] ?? sample, 70)
  input.placeholder = 'Add details…'
  input.addEventListener('input', () => {
    data.prompts[key] = input.value
  })
}

function emberComposer({ root, data, go, notify }) {
  const initial = at(root, 11744).textContent
  const input = multiline(at(root, 11743), 'Write comment', data.emberDraft ?? initial, 82)
  input.addEventListener('input', () => {
    data.emberDraft = input.value
  })
  local(at(root, 11745), 'Add emoji', () => {
    input.setRangeText(reactions[0], input.selectionStart, input.selectionEnd, 'end')
    data.emberDraft = input.value
  })
  local(at(root, 11746), 'Post comment', () => {
    if (!input.value.trim()) {
      input.focus()
      notify('Write a comment first')
      return
    }
    data.ember.unshift(input.value.trim())
    delete data.emberDraft
    go(67)
  })
}

function releasePhoto(background) {
  const url = background?.match(/^url\(["']?(blob:[^"')]+)["']?\)$/)?.[1]
  if (url) URL.revokeObjectURL(url)
}

function showPhoto(node, background) {
  Object.assign(node.style, {
    backgroundImage: background,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  })
}

function choosePhoto({ root, data, num, go, notify }) {
  const avatar = num === 126
  const cells = [...root.querySelectorAll('[data-name="Panel"]')]
  const sample = (node) => node.querySelector('[data-name^="Art / "]').style.backgroundImage
  function remember(image) {
    if (avatar) {
      releasePhoto(data.reference)
      data.reference = image
      delete data.crop
    } else {
      data.edit ??= {}
      if (data.edit.photo !== data.photo) releasePhoto(data.edit.photo)
      data.edit.photo = image
    }
  }
  for (const cell of cells) {
    // Preserve alternative Figma destinations, including unavailable and retry states.
    cell.addEventListener('click', () => remember(sample(cell)), true)
  }
  at(root, avatar ? 16563 : 8806).addEventListener('click', () => remember(sample(cells[0])), true)
  const recent = named(root, 'Recent')
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = 'image/*'
  picker.hidden = true
  const open = document.createElement('button')
  open.type = 'button'
  open.className = 'local-library'
  open.textContent = 'Photo library'
  open.dataset.local = ''
  open.addEventListener('click', () => picker.click())
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0]
    if (!file) return
    picker.value = ''
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      notify('Choose a photo or drawing')
      return
    }
    const url = URL.createObjectURL(file)
    open.disabled = true
    try {
      const preview = new Image()
      preview.src = url
      await preview.decode()
      if (!open.isConnected) {
        URL.revokeObjectURL(url)
        return
      }
      remember('url("' + url + '")')
      go(avatar ? 127 : 81)
    } catch {
      URL.revokeObjectURL(url)
      notify('Cannot open image. Try another photo.')
    } finally {
      open.disabled = false
    }
  })
  recent.after(open, picker)
}

function reference({ root, num, data }) {
  const area = named(root, 'Turntable')
  const layer = named(area, 'Art / catref')
  const crop = (data.crop ??= { x: 0, y: 0, scale: 1 })
  const editing = num === 127
  const custom = data.reference && data.reference !== layer.style.backgroundImage
  const width = editing ? 382 : (270 * 382) / 443
  const height = editing ? 443 : 270
  if (custom) {
    showPhoto(layer, data.reference)
    layer.style.inset = '0 auto auto ' + (382 - width) / 2 + 'px'
    layer.style.width = width + 'px'
    layer.style.height = height + 'px'
    if (!editing) showPhoto(at(root, 16599), data.reference)
  }
  function render() {
    layer.style.transform =
      'translate(' + crop.x * width + 'px, ' + crop.y * height + 'px) scale(' + crop.scale + ')'
  }
  render()
  if (!editing) return
  area.dataset.local = ''
  area.classList.add('local-crop')
  area.tabIndex = 0
  area.setAttribute('aria-label', 'Drag image or pinch to zoom')
  const points = new Map()
  const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v))
  let edge = false
  function adjust(zoom, x = 0, y = 0) {
    crop.scale = Math.max(1, Math.min(4, crop.scale * zoom))
    const limit = (crop.scale - 1) / 2 + (custom ? 0 : 0.22)
    crop.x = clamp(crop.x + x, limit)
    crop.y = clamp(crop.y + y, limit)
    render()
  }
  function point(event) {
    const rect = area.getBoundingClientRect()
    return [(event.clientX - rect.left) / rect.width - 0.5, (event.clientY - rect.top) / rect.height - 0.5]
  }
  area.addEventListener('pointerdown', (event) => {
    const [x, y] = point(event)
    edge = Math.abs(x) > 0.32 && Math.abs(y) > 0.32
    points.set(event.pointerId, [x, y])
    area.setPointerCapture(event.pointerId)
  })
  area.addEventListener('pointermove', (event) => {
    if (!points.has(event.pointerId)) return
    const [x, y] = point(event)
    const [px, py] = points.get(event.pointerId)
    const other = [...points].find(([id]) => id !== event.pointerId)
    if (other || edge) {
      const [ox, oy] = other?.[1] ?? [0, 0]
      adjust(Math.hypot(x - ox, y - oy) / Math.max(0.01, Math.hypot(px - ox, py - oy)))
    } else {
      adjust(1, x - px, y - py)
    }
    points.set(event.pointerId, [x, y])
  })
  area.addEventListener('lostpointercapture', (event) => {
    points.delete(event.pointerId)
    edge = false
  })
  area.addEventListener('dblclick', () => {
    crop.x = crop.y = 0
    crop.scale = crop.scale > 1 ? 1 : 1.6
    render()
  })
  area.addEventListener('keydown', (event) => {
    const keys = {
      '+': [1.2],
      '-': [1 / 1.2],
      ArrowLeft: [1, -0.05],
      ArrowRight: [1, 0.05],
      ArrowUp: [1, 0, -0.05],
      ArrowDown: [1, 0, 0.05],
    }
    if (!keys[event.key]) return
    event.preventDefault()
    adjust(...keys[event.key])
  })
}
