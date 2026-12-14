import { games } from './catalog.js'

const byName = (node, name) => node.c.find((n) => n.n === name)
const copy = (node) => structuredClone(node)
const click = (go) => ({ ON_CLICK: { go } })
const compact = (n) => (n < 1000 ? String(n) : (n / 1000).toFixed(1) + 'K')
const artwork = (game) => [game.cover, 'FILL', null, 1]
const avatars = new Map()
export const comments = [11, 12, 28, 62, 83]
export const gamePages = [1, 71, 92, 56, 78, ...comments]
export const catalog = new Map(games.map((g) => [g.slug, g]))
export const playlist = []
const originals = [
  [1, 1, 19],
  [18, 18, 47],
  [41, 41, 42],
  ['paper-isles', 91, 91],
  ['summit-trail', 92, 92],
  ['night-shift', 93, 93],
]

function visit(node, fn) {
  fn(node)
  for (const child of node.c || []) visit(child, fn)
}

export function prepareLibrary(screens) {
  // The other Ember Veil detail variant has a fixed exit to Friends.
  byName(byName(screens[41], 'Game & reactions'), 'Game identity').events = click(68)
  const library = byName(screens[417], 'Game library')
  for (const card of library.c) avatars.set(card.c[3].t, card.c[2].image)
  const first = originals.map(([key, template, play]) => {
    const source = screens[template]
    const image = byName(source, 'Game viewport').image
    const base = {
      id: typeof key === 'number' ? key : 1,
      slug: typeof key === 'string' ? key : '',
      template,
      play,
      cover: image[0],
      focus: 50,
    }
    if (base.slug) catalog.set(base.slug, base)
    return base
  })
  // Keep the two original opening games. Interleave the other four with the new set.
  playlist.push(first[0], first[1])
  for (const [i, game] of games.entries()) {
    playlist.push({ id: 1, ...game })
    if ([2, 7, 12, 17].includes(i)) playlist.push(first[2 + (i - 2) / 5])
  }

  const discover = screens[3]
  const small = byName(discover, 'Game / 1')
  for (const [i, game] of games.entries()) {
    const card = gameCard(small, game)
    card.b[0] = 16 + (i % 3) * 130
    card.b[1] = 549 + (Math.floor(i / 3) + 1) * 240
    discover.c.push(card)
  }
  // Extend the two staggered columns from their actual design boundaries.
  const ends = [12, 212].map(
    (x) => Math.max(...library.c.filter((c) => c.b[0] === x).map((c) => c.b[1] + c.b[3])) + 12,
  )
  const variants = library.c.slice()
  const following = games.map((_, i) => games[(i * 7 + 4) % games.length])
  for (const [i, game] of following.entries()) {
    const card = gameCard(variants[(i * 5 + 3) % variants.length], game)
    const col = ends[0] < ends[1] ? 0 : 1
    card.b[0] = 12 + 200 * col
    card.b[1] = ends[col]
    ends[col] += card.b[3] + 12
    library.c.push(card)
  }
}

function gameCard(base, game) {
  const card = copy(base)
  visit(card, (node) => {
    node.id += '/' + game.slug
  })
  card.n = 'Game / ' + game.title
  card.game = game.slug
  card.events = { ON_CLICK: { go: 71, slug: game.slug } }
  const [art, name, avatar, creator, , count] = card.c
  art.n = game.title + ' / cover'
  art.image = artwork(game)
  art.focus = game.focus
  art.lazy = true
  name.t = name.n = game.title
  name.b[2] = card.b[2] - name.b[0] * 2
  avatar.image = avatars.get(game.creator)
  creator.t = creator.n = game.creator
  creator.b[2] = 88
  if (count) {
    count.t = count.n = compact(game.likes)
    count.b[2] = 39
  }
  return card
}

const reactionKeys = {
  '52117:28180': 'like-off',
  '52117:28181': 'like-on',
  '52117:28182': 'save-off',
  '52117:28183': 'save-on',
}
function localReactions(node, game, vars) {
  const prefix = game.slug + ':'
  function bind(subtree, scope) {
    const key = (name) => prefix + scope + (reactionKeys[name] || name)
    if (subtree.v) {
      const original = subtree.v
      const token = key(original)
      vars[token] ??= reactionKeys[original] ? token.endsWith('-off') : vars[original]
      subtree.v = token
    }
    const action = subtree.events?.ON_CLICK
    if (action?.set) {
      const set = Object.fromEntries(Object.entries(action.set).map(([id, v]) => [key(id), v]))
      // The sticky favorite button and inline counts must update together.
      if (!scope) {
        for (const [type, initial] of [
          ['save', game.saves],
          ['like', game.likes],
        ]) {
          const selected = set[prefix + type + '-on']
          if (selected != null) set[prefix + type + 'd-total'] = compact(initial + Number(selected))
        }
      }
      action.set = set
    }
    if (subtree.vt === '52117:28192') subtree.vt = prefix + 'latest'
    if (subtree.vt === '52117:28193') subtree.vt = prefix + 'count'
    if (subtree.n.startsWith('Comment / ')) scope = 'comment:' + subtree.n + ':'
    for (const c of subtree.c || []) bind(c, scope)
  }
  bind(node, '')
}

function identity(heading, game, width) {
  const [title, avatar, author] = heading.c
  title.t = game.title
  title.b[2] = width
  avatar.image = avatars.get(game.creator)
  author.t = game.creator
  author.b[2] = 120
}

function fillFooter(frame, game) {
  const footer = byName(frame, 'Game & reactions')
  identity(byName(footer, 'Game identity'), game, 194)
  const totals = {
    heart: game.likes,
    star: game.saves,
    chat: game.comments + game.discussion.posts.length,
    share: game.shares,
  }
  for (const action of footer.c.slice(1)) {
    if (action.n === 'chat') action.events = click(11)
    for (const variant of action.c) {
      const value = totals[action.n] + Number(variant.n.endsWith(' selected'))
      if (variant.t) variant.t = compact(value)
      else if (variant.v) variant.c.find((c) => c.t).t = compact(value)
    }
  }
}

function fillDetails(frame, game, vars) {
  frame.n = '071   /   ' + game.title
  const list = byName(frame, 'Game details • scroll')
  const gallery = byName(list, 'Gallery').c[0]
  gallery.image = artwork(game)
  gallery.events = click(92)
  gallery.n = game.title + ' / cover'
  const heading = byName(list, 'Identity')
  identity(heading, game, 282)
  byName(heading, 'Rating').c.find((n) => n.t).t = (8 + (game.likes % 19) / 10).toFixed(1)
  list.c[2].t = game.description
  const badges = byName(list, 'At a glance')
  badges.c[1].c[0].t = game.minutes + ' min'
  const size = byName(byName(list, 'Game information'), 'Download size').c[1]
  size.t = game.size + ' MB'
  size.b[0] = 282
  size.b[2] = 68
  size.font[5] = 'right'
  const genre = badges.c[0].c[0]
  genre.t = game.genre
  genre.font[5] = 'center'
  genre.b[0] = 0
  genre.b[2] = 82
  const count = game.comments + game.discussion.posts.length
  const reactions = byName(list, 'Reactions')
  const totals = [compact(game.likes), String(count), String(game.saves), String(game.shares)]
  reactions.c.forEach((action, i) => {
    const label = action.c.find((n) => n.t)
    label.t = totals[i]
    label.b[2] = 44
    if (action.n === 'chat') action.events = click(11)
    if (action.n === 'star' || action.n === 'heart') {
      const token = game.slug + (action.n === 'star' ? ':saved-total' : ':liked-total')
      label.vt = token
      const initial = action.n === 'star' ? game.saves : game.likes
      vars[token] = compact(
        initial + Number(!!vars[game.slug + (action.n === 'star' ? ':save-on' : ':like-on')]),
      )
    }
  })
  const discussion = byName(list, 'Discussion')
  discussion.c[1].t = String(count)
  discussion.c[1].b[2] = 55
  discussion.events = click(11)
  const comment = byName(list, 'Comment / Aya')
  comment.c[2].t = game.quote
  byName(byName(comment, 'Metadata'), 'Reply').events = click(62)
}

function fillDiscussion(frame, game) {
  frame.c[0].image = artwork(game)
  frame.c[0].focus = game.focus
  const lines = [
    game.quote,
    'This one is going in my favorites.',
    'I keep coming back to this game.',
    'How far did everyone get?',
    'Just sent this to my friends.',
  ]
  let index = 0
  visit(frame, (node) => {
    if (node.n === 'Dismiss' || node.n === 'close button') node.events = click(-1)
    if (node.n.startsWith('Comment / ') && node.n !== 'Comment / You') {
      const message = node.c.find((c) => c.t && c.b[2] >= 200)
      if (message) message.t = lines[index++ % lines.length]
    }
  })
}

// Reuse the same Figma screens and controls for each game. Never mutate the master.
export function gameScreen(screens, num, game, vars) {
  if (!game) return screens[num]
  if (game.template) {
    const frame = copy(screens[18])
    const base = screens[game.template]
    frame.n = base.n
    frame.c[2].image = byName(base, 'Game viewport').image
    frame.c[2].events.ON_CLICK.go = game.play
    frame.c[3] = byName(base, 'Game & reactions')
    return frame
  }
  const frame = copy(screens[num === 1 ? 18 : num])
  if (num === 1 || num === 92) {
    frame.n = num + ' / ' + game.title
    const cover = byName(frame, 'Game viewport')
    cover.image = artwork(game)
    cover.focus = game.focus
    frame.c[3] = copy(byName(screens[92], 'Game & reactions'))
    fillFooter(frame, game)
    if (num === 1) cover.events.ON_CLICK.go = 92
    else {
      const bar = byName(frame, 'Bottom bar')
      byName(bar, 'Collapse to video').events = click(-1)
      byName(bar, 'Back to game').events = click(-1)
    }
  } else if (num === 71) fillDetails(frame, game, vars)
  else if (comments.includes(num)) fillDiscussion(frame, game)
  else if (num === 78) byName(byName(frame, 'Top navigation'), 'back button').events = click(-1)
  localReactions(frame, game, vars)
  return frame
}
