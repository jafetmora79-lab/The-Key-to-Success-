// Everything that can turn up in a box. Pure data. Prices are what a dealer pays for a sound one.
// cat: junk, value, premium, work, mystery. rar: 1 common to 5 once in a lifetime. lo/hi: range of value. m/c: shape and colour (things.js).
// set: which shelf of the collection it belongs on. frag: suffers from a hammer. mend: can be restored. fake: may be a copy.
// use: what it does for the workshop. one: turns up only once.
const I = (id, name, cat, rar, lo, hi, m, c, text, more = {}) => ({ id, name, cat, rar, lo, hi, m, c, text, ...more });
export const THINGS = [
  // ---- junk
  I('spoon', 'Rusted spoon', 'junk', 1, 0, 2, 'spoon', null, 'Somebody kept it. Nobody knows why.'),
  I('wallet', 'Empty wallet', 'junk', 1, 1, 5, 'wallet', null, 'Empty apart from a bus ticket from a line that closed.'),
  I('glasses', 'Broken sunglasses', 'junk', 1, 0, 3, 'glasses', null, 'One lens. You could wink in them.'),
  I('coupons', 'Expired coupons', 'junk', 1, 0, 1, 'coupons', null, 'Two for one on something that isn’t made any more.'),
  I('socks', 'Old socks', 'junk', 1, 0, 1, 'sock', null, 'Clean. That is the best that can be said.'),
  I('caps', 'Bottle caps', 'junk', 1, 0, 4, 'caps', null, 'Five of them. Sorted by colour once.'),
  I('toycar', 'Damaged toy car', 'junk', 1, 1, 6, 'toy', 0xa83a2a, 'Three wheels and plenty of miles.'),
  I('watchcase', 'Empty watch case', 'junk', 1, 1, 6, 'watchcase', null, 'The shape of a watch, without the watch.'),
  I('calculator', 'Broken calculator', 'junk', 1, 0, 4, 'calculator', null, 'The seven is missing. Everything else adds up.'),
  I('figure', 'Bent metal figurine', 'junk', 1, 1, 7, 'figurine', null, 'It was probably dancing.'),
  I('toothbrush', 'Single used toothbrush', 'junk', 1, 0, 0, 'toothbrush', null, 'Used. Singular. Sealed for freshness.'),
  I('skate', 'One children’s roller skate', 'junk', 1, 1, 6, 'skate', null, 'Left foot. Somewhere a child went round in circles.'),
  I('snowglobe', 'Cracked snow globe', 'junk', 1, 1, 8, 'snowglobe', null, 'It has stopped snowing. It did that years ago.'),
  I('chicken', 'Rubber chicken', 'junk', 1, 1, 9, 'chicken', null, 'It was in protective packaging.'),
  I('granny', 'Photograph of an unfamiliar grandmother', 'junk', 1, 0, 2, 'photo', null, 'She looks disappointed. It can’t be you. You have never met.'),
  I('leftshoe', 'Single left shoe', 'junk', 1, 0, 4, 'shoe', null, 'Size nine. Recently polished.'),
  I('dino', 'Tiny plastic dinosaur', 'junk', 1, 0, 5, 'dino', null, 'Extinct, and it shows.'),
  I('ringbox', 'Empty ring box', 'junk', 1, 1, 7, 'ringbox', null, 'She said no, or she said yes and he kept the box.'),
  I('parking', 'Expired parking ticket', 'junk', 1, 0, 0, 'ticket', null, 'Twelve dollars, due 1987. It isn’t yours. Yet.'),
  I('remote', 'Useless television remote', 'junk', 1, 0, 3, 'remote', null, 'It controls nothing. Most things don’t.'),
  // ---- ordinary valuables
  I('cash', 'Bundle of notes', 'value', 2, 8, 900, 'cash', null, 'Used, unmarked, and nobody has asked for it.', { exact: true }),
  I('pocketwatch', 'Antique pocket watch', 'value', 2, 20, 190, 'watch', null, 'It has stopped at twenty past four. It would like to go on.', { set: 'watch', frag: true, mend: true, fake: true }),
  I('silverring', 'Silver ring', 'value', 2, 8, 70, 'ring', 0xb8bcc0, 'Worn thin on one side.', { set: 'jewel', fake: true }),
  I('camera', 'Vintage camera', 'value', 2, 25, 220, 'camera', null, 'There is still a film in it, half used.', { set: 'tech', frag: true, mend: true }),
  I('phone', 'Old mobile phone', 'value', 1, 4, 35, 'phone', null, 'One bar of battery. No signal since 1999.', { set: 'tech', frag: true }),
  I('coinset', 'Collectible coins', 'value', 2, 10, 120, 'coins', 0xa9adb0, 'Seven, in paper, labelled in pencil.', { set: 'coin' }),
  I('pen', 'Fountain pen', 'value', 2, 8, 85, 'pen', null, 'Gold nib, chewed cap.', { mend: true }),
  I('lighter', 'Antique lighter', 'value', 2, 8, 75, 'lighter', null, 'It lights the first time. They always did.', { mend: true }),
  I('radio', 'Pocket radio', 'value', 2, 10, 95, 'gadget', 0x7a3b2a, 'Warm static, then a voice reading shipping news.', { set: 'tech', frag: true, mend: true }),
  I('cards', 'Trading cards', 'value', 2, 5, 80, 'cards', 0x2f5d74, 'A goalkeeper, a goalkeeper and a goalkeeper.'),
  I('chainwatch', 'Steel wristwatch', 'value', 2, 15, 130, 'wrist', 0x9a9da0, 'Running four minutes fast, and proud of it.', { set: 'watch', frag: true, mend: true }),
  I('opera', 'Brass compass', 'value', 2, 12, 110, 'compass', null, 'It points a little to the left of north.', { set: 'artifact', mend: true }),
  I('bell', 'Ship’s hand bell', 'value', 2, 10, 90, 'bell', null, 'Engraved with a name, mostly polished away.', { set: 'artifact' }),
  I('glass', 'Opera glasses', 'value', 2, 12, 105, 'opera', 0x5a2030, 'For watching the people in the other boxes.', { set: 'artifact', mend: true }),
  I('cigarette', 'Silver card case', 'value', 2, 14, 120, 'cardcase', 0xb8bcc0, 'Six visiting cards, six different names.', { mend: true }),
  // ---- premium
  I('goldchain', 'Gold chain', 'premium', 3, 90, 900, 'chain', 0xc79b3c, 'Heavier than it looks, which is the point.', { set: 'jewel', fake: true }),
  I('diamondring', 'Diamond ring', 'premium', 4, 250, 3200, 'ring', 0xd8d8d4, 'Inside the band: “Not before time.”', { set: 'jewel', gem: 0xdfefff, fake: true }),
  I('luxwatch', 'Luxury watch', 'premium', 4, 300, 4200, 'wrist', 0xc79b3c, 'It has been looked after by somebody who no longer needs it.', { set: 'watch', frag: true, fake: true }),
  I('raregold', 'Rare gold coin', 'premium', 3, 120, 1500, 'coin', 0xc0963a, 'A queen who reigned eleven days.', { set: 'coin', fake: true }),
  I('raresilver', 'Misprinted crown', 'premium', 3, 80, 700, 'coin', 0xb4b8bb, 'The head is upside down. That is why it is worth anything.', { set: 'coin' }),
  I('garnets', 'Antique garnet necklace', 'premium', 3, 140, 1600, 'necklace', null, 'Cut by hand, no two alike.', { set: 'jewel', fake: true }),
  I('pearls', 'String of pearls', 'premium', 3, 110, 1300, 'necklace', 0xe6dfd0, 'One is not a pearl. Good luck.', { set: 'jewel', fake: true }),
  I('goldbar', 'Gold bar', 'premium', 5, 1800, 9000, 'bar', null, 'No number on it. That is either a problem or the appeal.'),
  I('emerald', 'Loose emerald', 'premium', 4, 400, 5200, 'gem', 0x2f8a4a, 'In a twist of black cloth.', { set: 'jewel', fake: true }),
  I('sapphire', 'Loose sapphire', 'premium', 4, 350, 4600, 'gem', 0x2a4f9a, 'Cold for longer than it should be.', { set: 'jewel', fake: true }),
  I('signedphoto', 'Signed photograph', 'premium', 3, 70, 850, 'photo', null, 'A singer you half remember. “To Harold, who waited.”', { fake: true }),
  I('rarecard', 'Rare card', 'premium', 3, 90, 1100, 'cards', 0x7a2f6a, 'The one everybody’s brother had and lost.', { fake: true }),
  I('synth', 'Prototype music box', 'premium', 4, 220, 2600, 'musicbox', 0x24465a, 'One of nine. It plays one tune and will not be argued with.', { set: 'tech', frag: true, mend: true }),
  I('goldmask', 'Gilded mask', 'premium', 5, 900, 9500, 'mask', null, 'It looks as though it knows your name.', { set: 'artifact' }),
  I('egg', 'Jewelled egg', 'premium', 5, 900, 5600, 'egg', null, 'There were said to be seven. This would be the eighth.', { set: 'artifact', frag: true }),
  I('stamp', 'Blue penny stamp', 'premium', 4, 180, 2400, 'stamp', null, 'Smaller than a thumb, and insured for more than the thumb.', { fake: true }),
  I('firsted', 'First edition, signed', 'premium', 4, 160, 2200, 'book', null, '“The Night Porter”. Signed by the porter.', { fake: true }),
  I('locket', 'Gold locket', 'premium', 3, 85, 780, 'locket', null, 'Two portraits, facing away from each other.', { set: 'jewel', fake: true }),
  // ---- workshop
  I('drivers', 'Precision screwdrivers', 'work', 2, 12, 90, 'drivers', null, 'Five, in a roll, each one used.', { use: 'parts', n: 2 }),
  I('finefile', 'Swiss-pattern file', 'work', 2, 10, 80, 'file', null, 'Better than anything Ferrow sells.', {}),
  I('rareblanks', 'Bundle of blanks', 'work', 2, 10, 60, 'blanks', null, 'Uncut, tied with red thread.', { use: 'blanks', n: 12 }),
  I('spares', 'Machine components', 'work', 2, 15, 160, 'gear', null, 'Gears from something that ran for thirty years.', { use: 'parts', n: 4 }),
  I('circuit', 'Circuit boards', 'work', 2, 10, 120, 'board', null, 'Pulled from something, carefully.', { use: 'parts', n: 3 }),
  I('batteries', 'Fresh batteries', 'work', 1, 4, 25, 'battery', null, 'Still in date. Somebody had plans.', { use: 'parts', n: 2 }),
  I('motor', 'Precision motor', 'work', 3, 90, 700, 'motor', null, 'The bearings don’t make a sound.', { use: 'parts', n: 8 }),
  I('fakewatch', 'Convincing wristwatch', 'value', 1, 6, 28, 'wrist', 0xc79b3c, 'The name has one letter too many. It keeps perfect time.'),
  I('lampbrass', 'Workshop ornament', 'work', 2, 15, 140, 'locksmith', null, 'A little brass locksmith. He is looking for something.', { set: 'artifact' }),
  // ---- mystery
  I('oldkey', 'Unidentified key', 'mystery', 2, 5, 60, 'oldkey', null, 'It has been carried a long time. It fits something.', { set: 'key' }),
  I('silverkey', 'Key with no cuts', 'mystery', 3, 40, 380, 'oldkey', 0xb4b8bb, 'Finished, polished, and blank. Made that way on purpose.', { set: 'key' }),
  I('goldkey', 'Gilded key', 'mystery', 4, 180, 2200, 'oldkey', 0xc79b3c, 'For a door somebody wanted remembered.', { set: 'key' }),
  I('bonekey', 'Key of black glass', 'mystery', 5, 700, 7000, 'oldkey', 0x16181c, 'It should have broken a hundred years ago.', { set: 'key' }),
  I('photo', 'Photograph of a window', 'mystery', 2, 2, 25, 'photo', null, 'Harrow Street, at night. One light is on. It is yours.', { set: 'odd' }),
  I('papers', 'Old documents', 'mystery', 2, 4, 70, 'doc', null, 'A lease, a will, and a receipt for the will.', { set: 'odd' }),
  I('tape', 'Cassette tape', 'mystery', 2, 3, 45, 'tape', null, 'Rain, and somebody counting to eleven.', { set: 'odd', frag: true }),
  I('sealed', 'Sealed envelope', 'mystery', 2, 3, 60, 'sealed', null, 'Addressed to the person who finds it. You have decided not to.', { set: 'odd' }),
  I('map', 'Folded map', 'mystery', 3, 20, 260, 'map', null, 'The harbour, with a route in red that goes through walls.', { set: 'odd' }),
  I('idol', 'Small stone figure', 'mystery', 3, 50, 900, 'idol', null, 'Nobody has admitted to making it.', { set: 'artifact', fake: true }),
  I('redscarf', 'Ticket stub, two seats', 'mystery', 2, 2, 20, 'ticket', null, 'A matinee in Lisbon. One half is torn, one isn’t. Mr. Graves had a cousin there.', { set: 'odd' }),
  I('ledgerpage', 'Page from a ledger', 'mystery', 2, 3, 40, 'doc', null, 'Eleven names. Nine are crossed out. Ms. Bishop is not.', { set: 'odd' }),
  I('smallbox', 'A smaller locked box', 'mystery', 3, 0, 0, 'smallbox', null, 'Of course there is.', { use: 'open' }),
];
export const thingById = (id) => THINGS.find((t) => t.id === id);
export const RARITY = ['', 'Common', 'Uncommon', 'Rare', 'Very rare', 'Singular'];
export const CATS = { junk: 'Junk', value: 'Valuables', premium: 'Premium', work: 'Workshop', mystery: 'Mystery' };

// The eighteen kinds of container. cost: usual asking price. lock: mechanism, hard: harder version. needs: equipment to open it here.
// n: how many things are inside. mix: how likely each kind of content is to fill it up.
const B = (id, name, cost, lock, kg, n, mix, text, more = {}) => ({ id, name, cost, lock, kg, n, mix, text, ...more });
const LOOSE = { junk: 5, value: 4, work: 1, mystery: 2 }, TOOLS = { junk: 2, value: 1, work: 6, mystery: 1 }, FINE = { value: 4, premium: 3, mystery: 1, junk: 1 }, OFFICE = { value: 3, mystery: 4, premium: 1, junk: 1 }, RICH = { premium: 5, value: 2, mystery: 2 }, PLANT = { work: 5, premium: 3, value: 1 };
export const BOXTYPES = [
  B('rustbox', 'Rusty cash box', 15, 'springs', 1.4, [2, 3], LOOSE, 'Found under a stall. It rattles.'),
  B('backpack', 'Forgotten backpack', 25, 'zip', 3, [3, 4], LOOSE, 'Left on a night bus. The buckles are rusted shut.'),
  B('jewelry', 'Small jewelry box', 35, 'petals', 0.9, [2, 3], FINE, 'No key. Something slides when you tilt it.'),
  B('suitcase', 'Lost suitcase', 50, 'symbols', 9, [3, 5], LOOSE, 'Unclaimed for two years. The name tag is cut off.'),
  B('lunchbox', 'Old lunchbox', 60, 'balance', 1.8, [2, 4], { junk: 3, value: 4, mystery: 3, premium: 1 }, 'Taped, untaped and taped again. Not lunch.'),
  B('toolbox', 'Abandoned toolbox', 80, 'tiles', 14, [3, 5], TOOLS, 'From a workshop that closed on a Tuesday.'),
  B('casket', 'Antique jewelry case', 100, 'rings', 2.6, [3, 4], FINE, 'The drawers are painted on. The lid is not.'),
  B('doccase', 'Locked document case', 150, 'sequence', 3.2, [3, 5], OFFICE, 'Somebody paid to have this forgotten.', { hard: true }),
  B('trunk', 'Vintage travel trunk', 200, 'links', 21, [4, 6], { value: 5, mystery: 3, premium: 1, junk: 2 }, 'Six labels, four countries, no owner.', { large: true }),
  B('briefcase', 'Businessman’s briefcase', 250, 'sync', 4.5, [3, 5], OFFICE, 'Left in a hotel bar. Nobody rang.', { hard: true, needs: 'picks' }),
  B('military', 'Military-style storage case', 350, 'paths', 17, [3, 5], { work: 4, value: 2, premium: 2, mystery: 2 }, 'Surplus. The stencil has been painted over twice.', { needs: 'picks', large: true }),
  B('hotel', 'Abandoned hotel safe', 500, 'memory', 48, [3, 5], FINE, 'Torn out of a wall on the fourth floor. Still shut.', { hard: true, needs: 'heavy', large: true }),
  B('collector', 'Collector’s storage chest', 750, 'emblem', 19, [4, 6], { premium: 4, value: 3, mystery: 3 }, 'The family argued for nine years and then sold it unopened.', { hard: true, needs: 'heavy', large: true }),
  B('luxury', 'Luxury travel trunk', 1000, 'ornaments', 24, [4, 6], RICH, 'It has crossed more oceans than you have.', { hard: true, needs: 'heavy', large: true }),
  B('oldsafe', 'Old mechanical safe', 1500, 'gears', 95, [3, 5], RICH, 'Four men carried it up. One of them asked no questions.', { hard: true, needs: 'heavy', large: true }),
  B('private', 'Private collection safe', 2500, 'private', 88, [3, 5], RICH, 'The insurers stopped asking in March.', { hard: true, needs: 'heavy', large: true }),
  B('industrial', 'Industrial equipment crate', 5000, 'energy', 130, [4, 6], PLANT, 'Consigned to a factory that was never built.', { hard: true, needs: 'heavy', large: true }),
  B('blackbox', 'Mysterious black vault', 10000, 'vault18', 60, [3, 5], { premium: 5, mystery: 5 }, 'No seams, no maker, no seller who will give a name. It is faintly warm.', { hard: true, needs: 'stand', large: true }),
];
// Always for sale, apart from the auctions: a cardboard box with one thing in it. No lock, only tape.
export const DROP = B('mystery', 'Mystery Drop', 100, null, 1.6, [1, 1], {}, 'Unclaimed merchandise.\nOne sealed package.\nContents unknown.\nAll sales final.');
export const boxById = (id) => BOXTYPES.find((b) => b.id === id) || (id === DROP.id ? DROP : undefined);
