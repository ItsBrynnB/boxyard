/* Boxyard data: looks, paints, stencils, inserts, linings, sites and briefs. Plain data, no drawing code. */
const W = 2.44, H = 2.9, LEN = { 20: 6.06, 40: 12.19 }, FT = .15, IN = .12;   // metres: outside width, high-cube height, lengths, floor thickness, wall build-up

/* A look gives every role a colour. Anything you haven't recoloured by hand follows it.
   ext outside paint, trim frames and metalwork, wall, feat cabinets, floor, wood, soft seats, text rugs and bedding, acc accent */
const LOOKS = [
  { id: 'persimmon', name: 'Tomato & ice', src: 'Studio look', c: { ext: '#ff5c34', trim: '#351e28', wall: '#eef6fb', feat: '#a9d3ec', floor: '#c99a6b', wood: '#c08a58', soft: '#ff5c34', text: '#d7efff', acc: '#e9f056' } },
  { id: 'jade', name: 'Sage & plum', src: 'Studio look', c: { ext: '#8d9a7c', trim: '#351e28', wall: '#e9ebe2', feat: '#aeb8a0', floor: '#a9794f', wood: '#8e6240', soft: '#4d2c3a', text: '#d9d3c4', acc: '#e9f056' } },
  { id: 'deco', name: 'Emerald & brass', src: 'Studio look', c: { ext: '#123c3a', trim: '#c9a24a', wall: '#efe6d8', feat: '#14524e', floor: '#5a3a28', wood: '#5b3524', soft: '#7a1f36', text: '#e6d3b0', acc: '#d4a93c' } },
  { id: 'afro', name: 'Terracotta & fern', src: 'Studio look', c: { ext: '#b4532a', trim: '#2b1d16', wall: '#f3e6d2', feat: '#c9772f', floor: '#8a5a36', wood: '#7a4a2a', soft: '#2f5d50', text: '#e0a83e', acc: '#c23b22' } },
  { id: 'funhaus', name: 'Funfair', src: 'Studio look', c: { ext: '#f6c028', trim: '#d8322c', wall: '#fff3dc', feat: '#ee7fa5', floor: '#e6c08f', wood: '#d9a066', soft: '#2f62c9', text: '#f6c028', acc: '#d8322c' } },
  { id: 'celestial', name: 'Moonlit lilac', src: 'Studio look', c: { ext: '#3a4166', trim: '#c4cbd8', wall: '#e8e8f2', feat: '#8e93bd', floor: '#8d8794', wood: '#a59caa', soft: '#6a5f9e', text: '#d9d3f0', acc: '#9fe3e0' } },
  { id: 'japandi', name: 'Japandi', src: 'Studio look', c: { ext: '#3b3a36', trim: '#23221f', wall: '#efeae1', feat: '#c9b79c', floor: '#c7a57a', wood: '#b88f62', soft: '#a7a08f', text: '#ded5c4', acc: '#7c3f2c' } },
  { id: 'scandi', name: 'Scandi light', src: 'Studio look', c: { ext: '#e9ecec', trim: '#2b3033', wall: '#fbfbf8', feat: '#dfe5e4', floor: '#dcc09a', wood: '#d6b384', soft: '#8a9ba3', text: '#eee7da', acc: '#e0a53a' } },
  { id: 'loft', name: 'Industrial loft', src: 'Studio look', c: { ext: '#2f3437', trim: '#17191b', wall: '#c9c5bf', feat: '#4b5154', floor: '#8b8781', wood: '#7b5133', soft: '#8a4b2a', text: '#4a4742', acc: '#e08a24' } },
  { id: 'coast', name: 'Salt & linen', src: 'Studio look', c: { ext: '#2d6e8c', trim: '#f4f6f5', wall: '#fafaf5', feat: '#9cc3cf', floor: '#d9c3a0', wood: '#cda97a', soft: '#3f7f9b', text: '#f1e8d8', acc: '#ee8a6c' } },
  { id: 'mid', name: 'Mid-century', src: 'Studio look', c: { ext: '#d98a2b', trim: '#2a2320', wall: '#f5ecdc', feat: '#4f7a72', floor: '#9b6238', wood: '#8a4f28', soft: '#c8692c', text: '#e8c87d', acc: '#2f6f73' } },
  { id: 'den', name: 'Midnight den', src: 'Studio look', c: { ext: '#15181c', trim: '#0e1012', wall: '#2b3238', feat: '#1f3a34', floor: '#4a3426', wood: '#5a3a26', soft: '#5a2a20', text: '#8c2f2b', acc: '#ff5a3c' } },
  { id: 'cabin', name: 'Forest cabin', src: 'Studio look', c: { ext: '#41474e', trim: '#1b1d1f', wall: '#f3f1ea', feat: '#5c3c28', floor: '#b98d62', wood: '#7a4a2e', soft: '#3f506e', text: '#d9d4c8', acc: '#b5672f' } },
  { id: 'karoo', name: 'Karoo dusk', src: 'Studio look', c: { ext: '#c98b6b', trim: '#3a2c2a', wall: '#f4e7da', feat: '#a65f4a', floor: '#b98a5e', wood: '#96633c', soft: '#76806a', text: '#ebc9a8', acc: '#5b6f8f' } },
];
const ROLE = { ext: 'Outside', trim: 'Metal', wall: 'Pale', feat: 'Cabinet', floor: 'Floor', wood: 'Wood', soft: 'Main', text: 'Second', acc: 'Accent' };
const PAINTS = [['Signal white', '#f1f2ee'], ['Pebble', '#c9c4b8'], ['Slate', '#5b6468'], ['Off-black', '#1d2022'], ['Oxide red', '#9c3524'], ['Tomato', '#dc4128'], ['Tangerine', '#f5822a'], ['Safety yellow', '#ffcf1f'],
  ['Olive', '#6b7040'], ['Leaf', '#3d8b4d'], ['Forest', '#1e4634'], ['Teal', '#14808a'], ['Sky', '#8cc9e4'], ['Harbour blue', '#1f5fa8'], ['Navy', '#16294d'], ['Lilac', '#b9a3dc'], ['Blush', '#f0b6b2'], ['Hot pink', '#e64b86'], ['Sand', '#e3cda4'], ['Chocolate', '#55352a']];
const PRIMER = '#a9aca8';
/* second-hand containers: invented shipping lines, no real companies */
const LINES = [{ c: '#9a3a26', t: 'ORYX LINE' }, { c: '#1f5a8c', t: 'BLUE HERON' }, { c: '#2f6b4f', t: 'TALLOW & SONS' }, { c: '#c07a24', t: 'MARIGOLD' }, { c: '#6b6f73', t: 'GREYWAKE' }];

const STENCILS = [
  { id: 'door', name: 'Doorway', w: .95, h: 2.1, floor: 1 }, { id: 'wide', name: 'Double doorway', w: 1.7, h: 2.1, floor: 1 }, { id: 'patio', name: 'Patio opening', w: 2.6, h: 2.2, floor: 1 }, { id: 'plan', name: 'Open plan', w: 3.8, h: 2.4, floor: 1 },
  { id: 'window', name: 'Window', w: 1.2, h: 1.1, sill: 1.0 }, { id: 'picture', name: 'Picture window', w: 2.2, h: 1.5, sill: .75 }, { id: 'letter', name: 'Letterbox', w: 1.8, h: .45, sill: 1.85 }, { id: 'tall', name: 'Tall slot', w: .5, h: 2.0, sill: .4 },
  { id: 'port', name: 'Porthole', w: .8, h: .8, sill: 1.25 }, { id: 'hatch', name: 'Serving hatch', w: 2.0, h: 1.1, sill: 1.1 }, { id: 'sky', name: 'Skylight', w: 1.2, h: .9, roof: 1 }, { id: 'well', name: 'Stairwell', w: 2.2, h: .95, roof: 1 },
];
/* fit(w,h,roof): does this insert suit the hole?  go: you can walk through it */
const tall = h => h >= 1.8;
const INSERTS = [
  { id: 'open', name: 'Open frame', go: 1, fit: () => 1 },
  { id: 'steel', name: 'Steel door', go: 1, fit: (w, h, r) => !r && tall(h) && w <= 1.3 }, { id: 'glass', name: 'Glass door', go: 1, fit: (w, h, r) => !r && tall(h) && w <= 1.3 },
  { id: 'timber', name: 'Timber door', go: 1, fit: (w, h, r) => !r && tall(h) && w <= 1.3 }, { id: 'french', name: 'French doors', go: 1, fit: (w, h, r) => !r && tall(h) && w >= 1.2 && w <= 2.8 },
  { id: 'slider', name: 'Glass slider', go: 1, fit: (w, h, r) => !r && tall(h) && w >= 1.5 }, { id: 'barn', name: 'Barn door', go: 1, fit: (w, h, r) => !r && tall(h) && w <= 2 }, { id: 'roll', name: 'Roller door', go: 1, fit: (w, h, r) => !r && tall(h) && w >= 1.2 },
  { id: 'fixed', name: 'Clear glass', fit: (w, h, r) => !r }, { id: 'grid', name: 'Factory grid', fit: (w, h, r) => !r }, { id: 'sash', name: 'Sash window', fit: (w, h, r) => !r && !tall(h) }, { id: 'louvre', name: 'Timber louvres', fit: (w, h, r) => !r },
  { id: 'port', name: 'Porthole', fit: (w, h, r) => !r && Math.max(w, h) <= 1.4 && w / h < 1.5 && h / w < 1.5 }, { id: 'hatch', name: 'Serving hatch', fit: (w, h, r) => !r && !tall(h) && w >= 1 },
  { id: 'sky', name: 'Roof glass', fit: (w, h, r) => r }, { id: 'well', name: 'Railed stairwell', go: 1, fit: (w, h, r) => r && w >= 1.6 },
];
const LININGS = [{ id: 'bare', name: 'Bare steel' }, { id: 'board', name: 'Painted board' }, { id: 'ship', name: 'Shiplap' }, { id: 'groove', name: 'Tongue & groove' }, { id: 'ply', name: 'Plywood', role: 'wood' }, { id: 'slat', name: 'Timber slats', role: 'wood' }, { id: 'brick', name: 'Brick slips' }];
const FLOORS = [{ id: 'boards', name: 'Boards', role: 'floor' }, { id: 'herring', name: 'Herringbone', role: 'floor' }, { id: 'check', name: 'Checker tile', role: 'feat' }, { id: 'conc', name: 'Polished concrete', role: 'wall' }, { id: 'carpet', name: 'Carpet', role: 'text' }, { id: 'raw', name: 'Old deck ply', role: 'wood' }];
const SITES = [
  { id: 'yard', name: 'The yard', g: '#a5a39b', far: '#9a9a90', sky: ['#4c93d1', '#dfeaf0'], tree: 0 }, { id: 'pines', name: 'Pine forest', g: '#6f7f4a', far: '#51663d', sky: ['#4f8fc4', '#e2ebe6'], tree: 'pine' },
  { id: 'karoo', name: 'Karoo', g: '#c39a6b', far: '#a9805a', sky: ['#3f86cf', '#f3e1c8'], tree: 'scrub' }, { id: 'beach', name: 'Beach', g: '#e2cfa3', far: '#4d9db5', sky: ['#3d9be0', '#e6f4f6'], tree: 'palm' },
];
/* wants: [label, test]; helpers has(tag,n) counts furnishings, ins(ids) counts fitted inserts, painted() outside state */
const BRIEFS = [
  { id: 'free', name: 'Anything I like', note: 'No list to follow. Just make something good.', wants: [['A way in', s => s.go()], ['A coat of paint', s => s.painted()], ['Some light', s => s.has('light')]] },
  { id: 'home', name: 'Tiny house', note: 'Somewhere to sleep, cook and wash.', wants: [['A way in', s => s.go()], ['Windows', s => s.win(2)], ['Somewhere to sleep', s => s.has('sleep')], ['Somewhere to cook', s => s.has('cook')], ['Somewhere to wash', s => s.has('wash') && s.has('loo')], ['Somewhere to sit', s => s.has('seat')], ['Some light', s => s.has('light')], ['Painted outside', s => s.painted()]] },
  { id: 'cave', name: 'Mancave', note: 'Loud, comfortable and nobody else’s.', wants: [['A way in', s => s.go()], ['A proper seat', s => s.has('seat')], ['A big screen or a game', s => s.has('play')], ['A bar', s => s.has('bar')], ['Mood lighting', s => s.has('light', 2)], ['Painted outside', s => s.painted()]] },
  { id: 'hobby', name: 'Hobby room', note: 'A place where the mess can stay out.', wants: [['A way in', s => s.go()], ['Daylight', s => s.win(1)], ['A work surface', s => s.has('work')], ['Storage', s => s.has('store')], ['Your hobby', s => s.has('hobby')], ['Some light', s => s.has('light')], ['Painted outside', s => s.painted()]] },
  { id: 'office', name: 'Garden studio', note: 'Ten steps from the house, a world away.', wants: [['A way in', s => s.go()], ['Daylight', s => s.win(2)], ['A desk', s => s.has('work')], ['A chair', s => s.has('seat')], ['Something green', s => s.has('plant')], ['Some light', s => s.has('light')], ['Painted outside', s => s.painted()]] },
  { id: 'kiosk', name: 'Coffee kiosk', note: 'One hatch, one queue, good coffee.', wants: [['A serving hatch', s => s.ins('hatch')], ['A way in for staff', s => s.go()], ['A coffee machine', s => s.has('coffee')], ['A counter', s => s.has('cook') || s.has('bar')], ['A sign', s => s.has('sign')], ['Seats outside', s => s.outside('seat')], ['Painted outside', s => s.painted()]] },
];
const LAYOUTS = [
  { name: 'Single', b: [[40, 0, 0, 0]] }, { name: 'Side by side', b: [[20, 0, -1.22, 0], [20, 0, 1.22, 0]] }, { name: 'L-shape', b: [[40, 0, 0, 0], [20, 4.875, 4.25, 1]] },
  { name: 'Courtyard', b: [[40, 0, -3, 0], [20, -4.875, 1.25, 1], [20, 4.875, 1.25, 1]] }, { name: 'Stacked', b: [[40, 0, 0, 0], [20, -3.065, 0, 0]] }, { name: 'Bridge', b: [[20, -4.875, 0, 1], [20, 4.875, 0, 1], [40, 0, 0, 0]] },
];
