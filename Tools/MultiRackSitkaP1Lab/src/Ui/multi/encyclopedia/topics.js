// In-Game Encyclopedia content (UI Redesign Slice 4). Pure data: this module imports nothing and contains no DOM or engine
// logic, so a later copy editor or translation pack can replace it whole. Every entry has three reading depths:
//   everyday  – two or three plain sentences;
//   practical – typical ranges, trade-offs and what to watch;
//   technical – silvicultural detail, using only behaviour verified in the simulator's engine (see
//               Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice4/FACT-CHECK.md for the citations).
// A depth is a list of blocks: a string is a paragraph, { h } a small heading and { list } a bulleted list.
// The ranges quoted from the tutorial (a Crop Tree framework roughly 5–7 m apart, 40–55 m²/ha for an unthinned Sitka stand,
// about 15–20 % of basal area for a first thinning that takes two rivals per Crop Tree, and the review cycle) are the owner's
// teaching guidance (locked first-thinning framework calibration, 2026-12-13), not engine rules, and the copy says so. The
// candidate wording follows the engine's candidate rules (src/Core/MultiArea/CropCandidateSpacing.cs). Where the engine does
// not model something, the copy says that plainly instead of inventing it.

export const DEPTHS = Object.freeze([
  Object.freeze({ id: 'everyday', number: 1, label: 'Everyday', hint: 'The idea in plain words' }),
  Object.freeze({ id: 'practical', number: 2, label: 'Practical', hint: 'Ranges, trade-offs, what to watch' }),
  Object.freeze({ id: 'technical', number: 3, label: 'Technical', hint: 'Silvicultural detail' }),
]);

export const CATEGORIES = Object.freeze([
  Object.freeze({ id: 'lenses', label: 'Map Lenses' }),
  Object.freeze({ id: 'species', label: 'Tree Species' }),
  Object.freeze({ id: 'measurements', label: 'Measurements & Reading the Stand' }),
  Object.freeze({ id: 'silviculture', label: 'Silviculture & Work Plans' }),
]);

// Panel wording. {n}, {title} and {query} are filled in by the panel.
export const ENCYCLOPEDIA_TEXT = Object.freeze({
  heading: 'Encyclopedia',
  scopeGuided: 'Scenario 1 · topics appear as you meet them',
  scopeAll: 'Every topic is open',
  searchLabel: 'Search topics',
  searchPlaceholder: 'Search topics',
  listLabel: 'Encyclopedia topics',
  depthLabel: 'Reading depth',
  relatedHeading: 'Related topics',
  newBadge: 'New',
  newBadgeLabel: 'new topic',
  noMatch: 'No topic matches “{query}”.',
  moreTopicsOne: '1 more topic appears as you play.',
  moreTopicsMany: '{n} more topics appear as you play.',
  allTopicsShown: 'Showing every topic. Later ones are marked with the chapter that introduces them.',
  showAll: 'Show all topics',
  showMet: 'Show only topics met so far',
  backToWoodland: 'Back to the woodland',
  backToStep: 'Back to Step {n}',
  backToMenu: 'Back to the Starting Menu',
  quoteLabel: 'Why this matters · Step {n}',
  quoteLabelNoStep: 'Why this matters',
  outsideScenario: 'Free Play',
  dockReading: 'Waiting while you read',
});

// Scope variants (Repair 2). Pure data: which topics a scope hides, and exact text swaps for the topics it keeps, applied by
// encyclopedia/discovery.js setTopicScope. Demo 1 (Scenario 1, Free Play, Demo 1 Woodland Builder) is pure forestry: no
// money, quotes, contractor costs or felling destinations, and no Harvesting / Habitat lens (Scenario 2+). A swap to '' drops
// that paragraph, heading or list item. Nothing is deleted: Scenario 2+ reads the original topics unchanged.
export const TOPIC_SCOPES = Object.freeze({
  demo1: Object.freeze({
    hidden: Object.freeze(['harvesting-lens', 'habitat-lens']),
    topics: Object.freeze({
      'work-plans': Object.freeze({
        title: 'Work Plans (Mark → Review → Approve → Execute)',
        keywords: Object.freeze(['work plan', 'plan', 'mark', 'review', 'approve', 'execute', 'pending', 'approved']),
        related: Object.freeze(['crown-thinning', 'crop-trees', 'extraction-racks']),
        swaps: Object.freeze([
          Object.freeze(['Quote: read the contractor cost and the timber value before you commit.',
            'Review: read the listed trees and the projected change in basal area before you commit.']),
          Object.freeze(['Felling choices', '']),
          Object.freeze(['Each tree to fell can be set to Sell & Extract, Keep for Own Use or Leave as Deadwood.', '']),
          Object.freeze(['Costs', '']),
          Object.freeze(['Commercial contractor felling carries a €2,500 minimum job fee in this game, so a very small cut can make a loss. Grouping work into one worthwhile visit avoids paying the minimum again and again.', '']),
          Object.freeze(['The quote and timber figures are worked out by the simulator from each tree’s measurements; the page only displays them.',
            'The projected basal area and every tree figure are worked out by the simulator from each tree’s measurements; the page only displays them.']),
        ]),
      }),
      'ccf': Object.freeze({
        swaps: Object.freeze([
          Object.freeze(['Light, frequent thinnings keep the stand sheltered, but each contractor visit has a cost. Heavier, rarer cuts earn more at once but open the stand to wind and to bramble and bracken.',
            'Light, frequent thinnings keep the stand sheltered but mean more visits. Heavier, rarer cuts take more at once but open the stand to wind and to bramble and bracken.']),
        ]),
      }),
      'planting-shelters': Object.freeze({
        swaps: Object.freeze([
          Object.freeze(['Each has a cost, so decide what the spot needs.', 'Use each only where the spot needs it.']),
        ]),
      }),
    }),
  }),
});

export const TOPICS = Object.freeze([
  // ---- Map Lenses ----------------------------------------------------------------------------------------------------
  {
    id: 'woodland-lens',
    title: 'Woodland Lens',
    category: 'lenses',
    summary: 'The one main view: crowns, racks and every tree you click',
    keywords: ['lens', 'overview', 'canopy', 'map', 'view', 'shift 1', 'select tree', 'inspect cell', 'tools', 'tree', 'competitors', 'candidates'],
    levels: {
      everyday: [
        'The Woodland lens shows the whole stand from above: the tree crowns, the racks and the trees you have marked. Click any tree and its details appear in the Tree tab, all in this same view. Like every lens, it only changes what you see; it never changes the woodland.',
      ],
      practical: [
        'Use it to get your bearings: where the racks run, how closely the crowns touch, where the gaps are, and which trees are Crop Trees or already in the Work Plan.',
        { list: [
          'Shift + 1 switches to it.',
          'Select Tree is the default. Choose Inspect Cell beside the lens bar to read the ground. Click it again or press Esc to return to trees.',
          'Click a tree to read it in the Tree tab, mark Crop or Habitat Trees, and tick its rivals 1 to 5.',
          'G cycles the Crop and Habitat candidate rings (Overlays has the same switches).',
          'The status bar readings, Avg diameter and Basal area, describe the whole woodland whichever lens you use.',
          'The 5 m / 10 m border ruler helps you judge distances.',
        ] },
        'Switching lens always returns you to safe Select Tree inspection. A lens never approves, executes or removes anything.',
      ],
      technical: [
        'Every lens draws the same woodland state sent by the simulator. A lens changes only what is emphasised, which ground overlay starts switched on and which tools are offered.',
        'The Woodland lens starts with no ground overlay, and a ground overlay you switch on stays on when you change lens. Its map key always covers the tree species present, Crop Trees, Habitat Trees, pending and approved work and the rack boundary; the selected tree, its competitors, prune orders and candidate rings join the key while they are on the map.',
        'Crown circles show the crown radius reported for each tree. Overlap is a visual clue. The crowding score compares stem diameters and distances to living neighbours within 8 m.',
        'During a guided chapter the lens bar shows only the lenses that chapter teaches; Show all controls in the lessons list (Learn) reveals every lens this part of the game offers.',
      ],
    },
    related: ['trees-lens', 'regeneration-lens', 'extraction-racks', 'basal-area'],
  },
  {
    id: 'trees-lens',
    title: 'Reading a Tree',
    category: 'lenses',
    summary: 'Tree sizes, stem form, competitors and Crop Tree marking, in the Woodland lens',
    keywords: ['tree', 'dbh', 'height', 'stem form', 'class a', 'class b', 'class c', 'competitors', 'candidates', 'tree tab'],
    levels: {
      everyday: [
        'Click any tree in the Woodland lens to look at it closely: its trunk width, height, stem form and the neighbours crowding it. This is how you choose your Crop Trees. There is no separate tree lens; the detail follows the tree you select.',
      ],
      practical: [
        { list: [
          'Click a tree to read its Diameter, Height and Crown radius in the Tree tab.',
          'Read its stem form: Class A straight and clean, Class B minor sweep or branching, Class C forked, coarse or damaged.',
          'With a tree selected, the Competitors list ranks the five neighbours crowding it most.',
          'Overlays (or G) can show the simulator’s suggested Crop Tree and Habitat Tree candidates.',
        ] },
        'Good Crop Trees are tall, straight and healthy, with full crowns. The tutorial suggests a well-spaced framework of them, roughly 5 to 7 m apart across the whole stand.',
      ],
      technical: [
        'The stem-form class is worked out by the simulator from each tree’s measurements compared with the rest of the stand: its height against the tallest trees, its crown spread, its slenderness (height ÷ diameter) against the stand median, and how crowded it is. A straight bole is Class A, a minor sweep Class B, and a fork, coarse branching or trunk cavity Class C.',
        'Crown position compares the tree’s height with the top height (the mean height of the 100 largest trees per hectare): dominant at 95 % of it or more, co-dominant from 85 %, subdominant from 70 %, otherwise suppressed. A heavily crowded or very narrow crown drops one position.',
        'Suggested Crop Tree candidates are the biggest, straightest trees with strong crowns, spread out so they are not bunched together. Where a patch of the stand has no tree that good, the simulator suggests the best eligible tree in that patch when one is available, so wide gaps are avoided wherever an eligible stem exists. It never suggests a poor-form Class C stem, a suppressed tree under the canopy, a Habitat Tree or a tree already in the Fell plan. Suggested Habitat Tree candidates are Class C trees, or trees noted with a fork, a cavity or coarse branching.',
        'These suggestions are a guide only. The simulator never marks a tree for you.',
      ],
    },
    related: ['crop-trees', 'crown-thinning', 'habitat-trees', 'average-dbh'],
  },
  {
    id: 'regeneration-lens',
    title: 'Regeneration Lens',
    category: 'lenses',
    summary: 'Ground light, undergrowth, seedlings and planting',
    keywords: ['lens', 'regeneration', 'light', 'light guide', 'undergrowth', 'bramble', 'bracken', 'seedlings', 'plant', 'spot clear', 'shift 2', 'shade'],
    levels: {
      everyday: [
        'The Regeneration lens shows the forest floor: how much light reaches it, where bramble and bracken grow, and where young trees are starting. It is also where you plant.',
      ],
      practical: [
        { list: [
          'Shift + 2 switches to it.',
          'Choose Light Guide, Undergrowth or Natural Seedlings in Overlays.',
          'Plant and Spot Clear appear above the lens bar. Click the active tool again or press Esc to return to Select Tree. Planting waits until you execute the Work Plan.',
          'Inspect Cell reports the light, bramble and bracken cover, browse pressure and any seedlings in that patch.',
        ] },
        { h: 'What to look for' },
        'Brighter patches without a thick mat of bramble or bracken give young trees the best chance. Very dark patches under dense crowns rarely support seedlings.',
      ],
      technical: [
        'Light here is the simulator’s light index: a relative score from 0 (deep shade) to 1 (open ground) for each small ground cell, worked out from the size, height and distance of the crowns around it. It is a comparison inside the simulator, not a field measurement of light.',
        'Each living crown shades the ground out to its crown radius plus 2.5 m, more strongly the taller the tree (full effect from 8 m tall). Felled and dead trees cast no shade.',
        'Bramble and bracken drift each year towards a cover that rises with light, from about 8 % of the ground in deep shade to 80 % in full light.',
        'Natural Sitka seedlings grow and establish in proportion to a light response that is nil in deep shade, about 30 % of full at an index of 0.2 and about 90 % at 0.55. Below an index of about 0.125 they also lose a fifth of their number each year to shade.',
        'The simulator does not use basal area to decide regeneration. Young trees respond to the light index, undergrowth and browsing; thinning helps them because removing crowns raises the light index beneath.',
      ],
    },
    related: ['planting-shelters', 'sessile-oak', 'european-beech', 'sitka-spruce'],
  },
  {
    id: 'harvesting-lens',
    title: 'Harvesting Lens',
    category: 'lenses',
    summary: 'Trees to fell, timber destinations and quotes',
    keywords: ['lens', 'harvest', 'harvesting', 'felling', 'fell', 'timber', 'quote', 'salvage', 'sell', 'deadwood', 'shift 3'],
    levels: {
      everyday: [
        'The Harvesting lens highlights the trees chosen for felling and what will happen to their timber. Use it to check the weight and value of a thinning before you approve it.',
      ],
      practical: [
        'The Scenario 1 guided chapters keep this lens hidden. It is available in Free Play, or after Show all controls in the lessons list.',
        { list: [
          'Shift + 3 switches to it (from Scenario 2).',
          'Its map key shows trees to fell, pending and approved work, felled stumps, Crop Trees and reference trees.',
          'Each tree in the Work Plan can be set to Sell & Extract, Keep for Own Use or Leave as Deadwood.',
          'Where windstorms are switched on, fallen storm stems can be salvaged.',
        ] },
      ],
      technical: [
        'The quote shown with the Work Plan is worked out by the simulator from each tree’s measurements: timber volume, contractor cost and timber income. The page only displays it.',
        'Commercial contractor felling carries a €2,500 minimum job fee in this game, so a very small cut on a small woodland can make a loss.',
        'Leave as Deadwood keeps the felled stem in the woodland as a fallen log; Keep for Own Use retains the graded timber without a cash sale.',
        'The lens changes what you see and which tools are offered. Approve locks the Work Plan for review and is your confirmation. Execute then carries out the planned work at once.',
      ],
    },
    related: ['work-plans', 'habitat-trees', 'crown-thinning'],
  },
  {
    id: 'habitat-lens',
    title: 'Habitat Lens',
    category: 'lenses',
    summary: 'Deadwood, undergrowth and wildlife value',
    keywords: ['lens', 'habitat', 'wildlife', 'deadwood', 'fallen log', 'standing dead', 'biodiversity', 'undergrowth', 'shift 4'],
    levels: {
      everyday: [
        'The Habitat lens shows the parts of the woodland that matter most for wildlife: deadwood, undergrowth and the mix of tree species. Like every lens, it changes only what you see.',
      ],
      practical: [
        'The Scenario 1 guided chapters keep this lens hidden. It is available in Free Play, or after Show all controls in the lessons list.',
        { list: [
          'Shift + 4 switches to it (from Scenario 2).',
          'It opens with the Undergrowth overlay.',
          'Its map key covers standing dead trees, fallen logs, undergrowth, the tree species present and, where the woodland has the data, soil moisture.',
          'Use it to see where Habitat Trees and deadwood are before you plan more work.',
        ] },
      ],
      technical: [
        'Standing deadwood and its gradual decay are an optional natural process. They are switched off in the Scenario 1 tutorial woodland.',
        'Stems you fell and leave as deadwood are kept in the woodland as fallen logs.',
        'Like every lens, it only changes the drawing.',
      ],
    },
    related: ['habitat-trees', 'regeneration-lens', 'ccf'],
  },

  // ---- Tree Species --------------------------------------------------------------------------------------------------
  {
    id: 'sitka-spruce',
    title: 'Sitka Spruce',
    category: 'species',
    summary: 'The fast-growing evergreen conifer that fills this plantation',
    keywords: ['sitka', 'spruce', 'conifer', 'picea sitchensis', 'evergreen', 'plantation', 'species'],
    levels: {
      everyday: [
        'Sitka spruce is a tall, fast-growing evergreen conifer, and the most widely planted conifer in Irish and British forestry. It fills the Scenario 1 plantation.',
        'Planted close together and all the same age, the trees compete for space and light, so a crowded, unthinned stand has little growing beneath it.',
      ],
      practical: [
        { h: 'Where it comes from' },
        'Sitka spruce is native to the Pacific coast of North America. It grows well in the mild, wet climate of Ireland and western Britain.',
        { h: 'What to watch' },
        { list: [
          'Dense, unthinned stands grow tall, thin stems with small crowns.',
          'A sudden heavy thinning can leave such slender trees exposed to wind.',
          'Its seedlings need light: few survive beneath crowded, unthinned crowns, but they can appear in gaps near mature, seed-bearing trees.',
        ] },
        { h: 'In this scenario' },
        'The starter plot is a 25-year-old, unthinned plantation with about 1,800 stems per hectare, so the crowns are crowded and basal area is high.',
      ],
      technical: [
        'In this simulator a Sitka tree’s yearly diameter growth is its potential (up to 1.2 cm a year, shrinking towards nothing as the trunk approaches 120 cm) multiplied by 1 ÷ (1 + crowding score ÷ 5). See Crown Thinning & Competition for the crowding score.',
        'Its height growth follows an age-based site curve and is not slowed by crowding, which is why crowded trees become more slender over time.',
        'Its crown radius moves a little each year towards a target that is set by its diameter and shrinks as it gets more crowded, so a released tree spreads into new space over several years.',
        'Trees start producing seed at about 20 years old and reach full seed output at 30. Natural seedlings then depend on the light index at the forest floor (see Regeneration Lens).',
        'The stem-form class in the Tree panel (A straight and clean, B minor sweep or branching, C forked, coarse or damaged) is the simulator’s guide to timber quality.',
      ],
    },
    related: ['crown-thinning', 'stand-stability', 'average-dbh', 'regeneration-lens'],
  },
  {
    id: 'sessile-oak',
    title: 'Sessile Oak',
    category: 'species',
    summary: 'A native broadleaf that needs a bright opening to establish',
    keywords: ['oak', 'sessile oak', 'quercus petraea', 'broadleaf', 'native', 'acorn', 'planting', 'species'],
    levels: {
      everyday: [
        'Sessile oak is a native broadleaf tree of Ireland and Britain. It can live for centuries and supports a great variety of insects, birds, lichens and fungi.',
        'Young oaks need plenty of light, so they do best in brighter openings.',
      ],
      practical: [
        { h: 'Establishing oak' },
        { list: [
          'Plant where the ground is bright and not smothered by bramble or bracken.',
          'Deer browse young oak readily: an 8-year tree shelter protects a planted sapling while it is small.',
          'Oak starts slowly; judge it over more than one review cycle.',
          'Without parent oaks nearby it will not arrive by itself, so planting is how it is brought into a Sitka plantation.',
        ] },
        { h: 'Trade-offs' },
        'Oak planted into shade survives poorly and barely grows. A large opening that suits oak also suits bramble, which competes with it, so a spot clear can help.',
      ],
      technical: [
        'In this simulator a planted oak is a 3-year-old nursery sapling about 0.6 m tall.',
        'Its height growth (up to 0.35 m a year) follows a light table: almost none below a light index of about 0.05, about 30 % of full growth at 0.2, 60 % at 0.3 and full growth from 0.5 upwards.',
        'Its survival also follows light: in the deepest shade it has only a 20 % chance of surviving a year, rising to 90 % at an index of 0.15, with no loss to shade from 0.2 upwards.',
        'Oak is the more palatable of the two planted broadleaves. A sapling is fully exposed to deer up to 1.2 m tall, partly exposed up to 1.8 m and out of reach above that. An effective shelter within 0.25 m of the sapling stops browsing for 8 years.',
        'Bramble and bracken add a chance of loss each year while the sapling is under 1.5 m tall, greatest at 0.3 m or less.',
        'An oak becomes a full tree on the map once it is 3.5 m tall and its spot has a light index of at least 0.2.',
      ],
    },
    related: ['european-beech', 'planting-shelters', 'regeneration-lens', 'ccf'],
  },
  {
    id: 'european-beech',
    title: 'European Beech',
    category: 'species',
    summary: 'A broadleaf whose young trees cope with more shade than oak',
    keywords: ['beech', 'european beech', 'fagus sylvatica', 'broadleaf', 'shade', 'planting', 'species'],
    levels: {
      everyday: [
        'European beech is a broadleaf tree with smooth grey bark and dense summer shade. Its young trees cope with more shade than oak, so they can establish under a partly open canopy.',
      ],
      practical: [
        { h: 'Establishing beech' },
        { list: [
          'Beech saplings tolerate shade better than oak, but still grow faster with more light.',
          'Deer browse beech too, though less readily than oak in this simulator; a shelter still helps.',
          'Mature beech casts heavy shade, which limits what grows beneath it later.',
        ] },
        { h: 'Where it comes from' },
        'Beech is native to much of mainland Europe and southern Britain. In Ireland it was introduced and is now widely planted.',
      ],
      technical: [
        'A planted beech in this simulator starts as a 3-year-old sapling about 0.6 m tall.',
        'Its height growth (up to 0.35 m a year) follows a light table: none below an index of about 0.02, about 35 % of full growth at 0.1, 65 % at 0.2 and full growth from 0.35 upwards.',
        'Its survival uses a simpler rule than oak’s: when the light is so low that growth falls below 15 % of full (an index below about 0.05), it has a 20 % chance each year of dying from shade; above that, shade causes no loss.',
        'It is half as palatable to deer as oak, fully exposed up to 1.2 m and out of reach above 1.8 m. An effective shelter stops browsing for 8 years.',
        'It becomes a full tree on the map at 3.5 m tall, with no minimum light.',
        'Beech reaches its full juvenile growth rate at a lower light index than oak (0.35 and 0.5 respectively). In bright light both can grow up to 0.35 m a year before browsing losses.',
      ],
    },
    related: ['sessile-oak', 'planting-shelters', 'regeneration-lens'],
  },

  // ---- Measurements & Reading the Stand ------------------------------------------------------------------------------
  {
    id: 'average-dbh',
    title: 'Average Diameter (DBH)',
    category: 'measurements',
    summary: 'The typical trunk width in the woodland',
    keywords: ['dbh', 'diameter', 'average diameter', 'avg diameter', 'trunk', 'breast height', 'growth', 'quadratic mean', 'status bar'],
    levels: {
      everyday: [
        'DBH means diameter at breast height: the width of a trunk measured about 1.3 m above the ground. Average diameter is the average DBH of all the living trees, shown in the status bar.',
        'It climbs slowly as the trees grow, and faster where they have been given room.',
      ],
      practical: [
        { h: 'Reading it around a thinning' },
        'The average can jump or dip on the day of a thinning simply because of which trees were removed: taking out small trees raises it, taking out large ones lowers it. The growth response shows over the following years.',
        'After Thinning 1 the status bar also shows the change since that thinning, for example “+1.8 cm since Thinning 1”.',
        { h: 'What to watch over a four-year review' },
        { list: [
          'Read it together with Basal Area.',
          'Look at your Crop Trees too: a stand average can hide strong growth on your best trees.',
          'Then vs. Now in History (beside the recorded years) sets a Crop Tree’s earlier diameter beside today’s.',
        ] },
      ],
      technical: [
        'The status bar figure is the plain arithmetic mean of the DBH of every living tree in the woodland, all racks pooled.',
        'Woodland History also shows the quadratic mean DBH (the diameter of the tree of average basal area). It gives more weight to large trees and is the figure foresters usually use.',
        'Each tree’s yearly diameter growth is its potential multiplied by 1 ÷ (1 + crowding score ÷ 5) for Sitka spruce. Lowering a tree’s crowding score speeds its diameter growth, but never beyond its potential.',
        'The change since the last thinning is the current average minus the average recorded at that thinning.',
      ],
    },
    related: ['basal-area', 'crown-thinning', 'crop-trees'],
  },
  {
    id: 'basal-area',
    title: 'Basal Area',
    category: 'measurements',
    summary: 'How tightly packed the stand is',
    keywords: ['basal area', 'ba', 'density', 'stocking', 'm2/ha', 'm²/ha', 'packed', 'thinning intensity', 'status bar'],
    levels: {
      everyday: [
        'Basal area is the area of all the trunk cross-sections at chest height (1.3 m), added together for one hectare. A higher number means a more tightly packed stand.',
      ],
      practical: [
        { h: 'Figures this tutorial uses as a guide' },
        { list: [
          'An unthinned Sitka plantation often starts around 40–55 m²/ha, sometimes higher.',
          'A first thinning usually aims to remove about 15–20 % of the basal area.',
          'After a thinning it steps down, then creeps back up as the trees grow.',
        ] },
        'These are teaching guidance, not rules the simulator enforces.',
        { h: 'Trade-offs' },
        { list: [
          'Too little removed: Crop Trees stay hemmed in and respond slowly.',
          'Too much at once: the remaining trees lose shelter and are more exposed to wind, and the sudden light favours bramble and bracken.',
          'Little and often is the steadier route.',
        ] },
        { h: 'What to watch over a four-year review' },
        'Has basal area climbed back towards its level before the thinning? Then the crowns are closing again and another light thinning may be due.',
      ],
      technical: [
        'The simulator adds up π × (DBH ÷ 200)² for every living tree (DBH in cm, giving square metres) and divides by the woodland area in hectares.',
        'The status bar shows the current basal area for the whole woodland. The change since the last thinning is shown on Avg diameter.',
        'In mixed stands using the general density rule, basal area helps set how much stem area can be lost to crowding in a year. Each tree’s growth responds to its own crowding score. There is no basal-area target for regeneration. Seedlings respond to conditions such as light beneath the crowns.',
      ],
    },
    related: ['average-dbh', 'crown-thinning', 'stand-stability', 'regeneration-lens'],
  },
  {
    id: 'stand-stability',
    title: 'Stand Stability & Wind',
    category: 'measurements',
    summary: 'Why slender trees and sudden openings invite wind damage',
    keywords: ['wind', 'storm', 'windthrow', 'windblow', 'stability', 'slenderness', 'height to diameter', 'h/d', 'exposure', 'shelter'],
    levels: {
      everyday: [
        'Trees that grow up crowded become tall and thin. If a thinning suddenly removes their neighbours, they are left exposed to strong winds before they have had time to strengthen.',
      ],
      practical: [
        'Slenderness compares a tree’s height with its trunk width. Trees grown in dense, unthinned stands are usually the most slender.',
        { list: [
          'Thin early, lightly and often, so trees can widen their stems gradually.',
          'Avoid opening every side of a Crop Tree at once, and avoid large holes in a stand that has never been thinned.',
          'Edges and freshly opened gaps are the most exposed places.',
        ] },
        'Storms are switched off in the Scenario 1 tutorial woodland, so no tree there will blow over. The habits still matter in woodlands with windstorms switched on.',
      ],
      technical: [
        'Slenderness is usually written as height ÷ diameter at breast height, both in the same unit: a 20 m tree with a 25 cm DBH has a ratio of 80.',
        'Where windstorms are switched on, the simulator gives each tree a relative exposure score that rises with its height (squared, against 20 m), how close it is to the local top height, its slenderness (squared, against a ratio of 70), the openness of its spot and recent felling or windthrow nearby. Executed felling adds to that recent-opening effect, which fades by half about every three years.',
        'The score is shown in three bands, Stable, Watch and Exposed. It is a relative judgement for comparing trees, not a chance of failure, and the band limits are game settings.',
        'There is no fixed slenderness cut-off in the simulator: exposure rises smoothly as trees become more slender rather than switching at a particular ratio.',
        'A Sitka tree’s height growth follows its age while its diameter growth slows with crowding, so trees in a crowded stand become more slender year by year. Releasing them lets their diameter catch up.',
        'The stem-form check also compares each tree’s slenderness with the stand median: an unusually whippy stem is noted as minor sweep, and unusually stocky stems can be noted as forked or coarse-branched.',
      ],
    },
    related: ['crown-thinning', 'basal-area', 'sitka-spruce', 'crop-trees'],
  },

  // ---- Silviculture & Work Plans -------------------------------------------------------------------------------------
  {
    id: 'ccf',
    title: 'Continuous-Cover Forestry (CCF)',
    category: 'silviculture',
    summary: 'Managing a woodland without ever clearing it',
    keywords: ['ccf', 'continuous cover', 'clearfell', 'clear-fell', 'selective', 'transformation', 'irregular', 'silviculture'],
    levels: {
      everyday: [
        'Continuous-cover forestry means looking after a woodland so that it is never cut down all at once. Instead of clear-felling, you remove some trees at a time and let the rest keep growing.',
        'Over many years the woodland keeps its shelter, wildlife and timber, while young trees grow up beneath and between the older ones.',
      ],
      practical: [
        { h: 'What you are aiming for' },
        'A woodland with trees of different sizes and ages, where your best trees (Crop Trees) have room to grow and new trees can establish in the gaps.',
        { h: 'How this scenario teaches it' },
        { list: [
          'Choose Crop Trees and a Habitat Tree before cutting anything.',
          'Thin a little around each Crop Tree rather than opening the whole stand.',
          'Come back on a regular review (the tutorial uses a four-year cycle) and judge the response before the next cut.',
          'Bring on a new generation by planting, or by natural seedlings where there is enough light.',
        ] },
        { h: 'Trade-offs' },
        'Light, frequent thinnings keep the stand sheltered, but each contractor visit has a cost. Heavier, rarer cuts earn more at once but open the stand to wind and to bramble and bracken.',
        'Moving an even-aged plantation like this one towards continuous cover takes several thinnings over decades. There is no single right cut.',
      ],
      technical: [
        'Continuous cover is a family of silvicultural systems, such as single-tree selection, group selection and irregular shelterwood, that avoid clear-felling large areas and rely on repeated thinning with regeneration under or beside the existing canopy.',
        'In this simulator each tree grows year by year from its own diameter, height and crown. A thinning lowers the crowding around the remaining neighbours, which speeds their diameter growth and lets their crowns spread over the following years. The canopy also sets the light at the forest floor, which decides how natural seedlings and planted broadleaves grow and survive.',
        'For planned work such as felling or planting, Approve locks the Work Plan for review and is your confirmation; Execute then carries it out at once. When you advance time, natural changes continue even without a plan. Trees may die in a crowded stand or fall in a windstorm if storms are enabled.',
        'Not modelled here: rutting or soil damage from machines. In the Scenario 1 woodland, site factors such as fertility are held neutral.',
      ],
    },
    related: ['crop-trees', 'crown-thinning', 'work-plans', 'planting-shelters'],
  },
  {
    id: 'extraction-racks',
    title: 'Extraction Racks',
    category: 'silviculture',
    summary: 'The strips the woodland is managed in, and the routes for machines',
    keywords: ['rack', 'racks', 'corridor', 'extraction', 'lane', 'harvester', 'forwarder', 'strip', 'single-rack focus'],
    levels: {
      everyday: [
        'Racks are the routes machines use to reach the trees and carry timber out. In this simulator the woodland is also divided into racks, so you can plan and inspect one strip at a time.',
        'Scenario 1 has two racks, Rack 1 and Rack 2.',
      ],
      practical: [
        { h: 'Reading racks on the map' },
        { list: [
          'Each rack has its own label on the map; [ and ] move the focus from one rack to the next.',
          'Press M to show the focused rack on its own. Press M again to show all racks.',
          'The Work Plan and the counts cover the whole woodland, even when the map shows only some racks.',
        ] },
        { h: 'Why racks matter' },
        'Machines working from a rack can reach the trees beside it without driving through the stand. Planning thinnings rack by rack keeps the work organised and the routes the same from one visit to the next.',
        { h: 'In the tutorial woodland' },
        'The Scenario 1 woodland is 40 m by 40 m. A 4 m strip along the boundary between its two racks is left without trees from the start, as the extraction route.',
      ],
      technical: [
        'In forestry practice, extraction racks are unplanted or cleared corridors laid out at regular spacing so harvesters and forwarders can work without damaging the stand. Their spacing and width depend on the machines’ reach and are a site decision.',
        'In this simulator a rack is also a planning unit: each has its own trees, Crop Trees and orders, and the woodland summary pools every rack. Tree growth is not split by rack: crowding and crowns are worked out across the whole connected woodland, so a tree near the boundary is crowded by trees in the next rack too.',
        'The Scenario 1 starter woodland is created with a 4.0 m tree-free strip, from 18 m to 22 m across and the full 40 m long, straddling the boundary between Rack 1 and Rack 2. This is a convenience of the tutorial woodland, not a rule applied to other woodlands.',
        'Not modelled: soil compaction, rutting or damage to standing trees during extraction.',
      ],
    },
    related: ['work-plans', 'woodland-lens', 'ccf'],
  },
  {
    id: 'stem-form-icons',
    title: 'Stem Form & Habitat Icons',
    category: 'measurements',
    summary: 'Read the shapes in the Tree tab and the numbered competitor tags.',
    keywords: ['straight bole', 'minor sweep', 'coarse branching', 'forked stem', 'trunk cavity', 'relative crown', 'shield', 'wolf', 'icons'],
    levels: {
      everyday: ['Read the trunk shape first. Then compare each rival’s crown with the selected tree and check its shields.'],
      practical: ['A shield flags a candidate or a tree you already marked. Check the Tree tab before adding a rival to the Fell plan.'],
      technical: ['The crown symbols compare height with the selected tree. Level includes differences of up to one metre. A shield describes a possible or chosen role, so marking a tree leaves its physical form unchanged.'],
    },
    related: ['trees-lens', 'crop-trees', 'habitat-trees', 'crown-thinning'],
  },
  {
    id: 'crop-trees',
    title: 'Crop Trees',
    category: 'silviculture',
    summary: 'The trees you choose to keep and give room to',
    keywords: ['crop tree', 'crop trees', 'retain', 'marking', 'spacing', 'future tree', 'pruning', 'prune', 'gold ring'],
    levels: {
      everyday: [
        'Crop Trees are the best trees in the woodland, the ones you choose to keep for the long term. Each thinning is planned around them: you remove the neighbours holding them back.',
      ],
      practical: [
        { h: 'Choosing them' },
        { list: [
          'Strong, straight, healthy, dominant trees with full crowns; stem-form Class A is ideal.',
          'At first thinning, choose Crop Trees roughly 5 to 7 m apart across the stand. As their crowns grow, they need more room. The course guideline for mature Crop Trees is 10–12 m apart.',
          'Spread across both racks.',
        ] },
        { h: 'In the game' },
        { list: [
          'Choose Retain as Crop Tree in the Tree panel; the tree gets a double gold ring and a C badge.',
          'A Crop Tree cannot be added to the Fell plan unless you unmark it first, and it cannot also be a Habitat Tree.',
          'Prune All Eligible Crop Trees, in the Work Plan, removes lower branches so the wood they grow from then on is knot-free.',
        ] },
        'In a first thinning, releasing each Crop Tree by removing its two strongest direct rivals usually takes about 15–20 % of the basal area; taking just one is a lighter cut and is fine too. There is no single right cut.',
      ],
      technical: [
        'Marking a Crop Tree records your intention; it does not change the tree’s growth by itself. The tree grows faster only once its rivals are actually felled and its crowding score falls.',
        'The simulator’s suggested candidates (Overlays, Show Crop Candidates) start with the biggest, straightest trees with strong crowns, and leave out stems standing right beside a Crop Tree you have already marked. Where a patch of the stand has no such tree, it suggests the best eligible tree in that patch when one is available, leaving a patch uncovered if every stem in it is ineligible. It never offers a poor-form Class C stem, a suppressed tree, a Habitat Tree or a tree already queued to fell.',
        'Prune All Eligible Crop Trees leaves out Habitat Trees, Class C stems and trees outside the size range the simulator allows for pruning.',
        'The 5 to 7 m spacing is guidance, not a rule: the simulator accepts any spacing you choose.',
      ],
    },
    related: ['crown-thinning', 'trees-lens', 'habitat-trees', 'work-plans'],
  },
  {
    id: 'crown-thinning',
    title: 'Crown Thinning & Competition',
    category: 'silviculture',
    summary: 'Removing the rivals pressing on your best trees',
    keywords: ['crown thinning', 'thinning', 'competition', 'competitors', 'crowding', 'crowding score', 'crowding share', 'share', 'release', 'rivals', 'thinning from above', 'thinning from below'],
    levels: {
      everyday: [
        'Crown thinning removes the trees whose crowns press hardest into your Crop Trees, so the Crop Trees get more light and room to grow. The Competitors list shows which neighbours crowd a tree most.',
      ],
      practical: [
        'In a first crown thinning, removing the two strongest direct rivals around each Crop Tree usually gives a good release without opening a large, wind-prone hole, and typically takes about 15–20 % of the basal area. Removing just one is a lighter cut and is fine too.',
        { h: 'Reading the Competitors list' },
        { list: [
          'The five neighbours crowding the selected tree most are numbered on the map and in the list.',
          'Each has a crowding share: its part of the tree’s total crowding, as a percentage, with a band of Low (under 5 %), Moderate (5 to 10 %) or Strong (10 % or more).',
          'The crowding share is a clue, not an order to cut number 1. Keep valuable neighbours, rare species and your Habitat Tree.',
        ] },
        { h: 'From above or from below' },
        'Crown thinning (thinning from above) targets main-canopy rivals. Thinning from below removes small, suppressed trees first; they take little light from your Crop Trees, so it does less to release them.',
        'Avoid opening every side of a Crop Tree at once.',
      ],
      technical: [
        { h: 'How the crowding score is worked out' },
        'For the selected tree, every living tree within 8 m adds its own DBH divided by the selected tree’s DBH, divided again by its distance in metres. A neighbour twice as wide counts double; one twice as far away counts half. The selected tree’s DBH is never taken as less than 1 cm, and distances under 0.5 m count as 0.5 m.',
        'Height, crown size and species do not enter the score: only trunk diameters and distances.',
        'The neighbours are ranked by their own contribution (ties by tree ID) and the five largest are listed. Each share is that neighbour’s contribution as a percentage of the tree’s total.',
        'When neighbours are already in the Work Plan, the panel can also show what the score would be once they are felled. Nothing changes until the plan is executed.',
        { h: 'What the score does' },
        'Each year a tree’s diameter growth is multiplied by 1 ÷ (1 + score ÷ 5) for Sitka spruce and oak, and 1 ÷ (1 + score ÷ 6.5) for beech. Its crown also moves towards a target size that shrinks as the score rises.',
      ],
    },
    related: ['crop-trees', 'stand-stability', 'basal-area', 'average-dbh'],
  },
  {
    id: 'habitat-trees',
    title: 'Habitat Trees & Deadwood',
    category: 'silviculture',
    summary: 'Trees and dead wood kept for wildlife',
    keywords: ['habitat tree', 'habitat trees', 'deadwood', 'dead wood', 'wildlife', 'veteran', 'cavity', 'fork', 'biodiversity', 'fallen log'],
    levels: {
      everyday: [
        'Habitat Trees are trees you keep for wildlife rather than timber, often ones with forks, heavy branches or scars. They and dead wood give shelter to birds, bats, insects, fungi and lichens.',
      ],
      practical: [
        { list: [
          'Good candidates are poor timber trees: forked, coarse-branched or damaged stems (Class C).',
          'A Habitat Tree is kept out of felling and pruning. To fell one you must first remove its designation, and the game asks you to confirm.',
          'A tree cannot be both a Crop Tree and a Habitat Tree.',
          'A tree already in the Work Plan to fell or prune must come out of the plan before it can be designated.',
          'When you fell a tree you can choose Leave as Deadwood, which keeps it in the woodland as a fallen log.',
        ] },
        'A few Habitat Trees spread through the stand add the variety of structure that a uniform plantation lacks.',
      ],
      technical: [
        'The simulator suggests habitat candidates (Overlays, Show Habitat Candidates): Class C stems, or trees noted with a fork, a trunk cavity or coarse branching.',
        'A trunk cavity note appears only on veteran trees at least 60 years old and 40 cm in diameter.',
        'Designating a Habitat Tree changes nothing biologically; it keeps the tree out of felling and pruning orders. The engine never fells a Habitat Tree: felling one means removing the designation first, as a separate, confirmed step.',
        'Standing deadwood and its gradual decay are an optional natural process, switched off in the Scenario 1 tutorial woodland.',
      ],
    },
    related: ['habitat-lens', 'crop-trees', 'work-plans', 'trees-lens'],
  },
  {
    id: 'planting-shelters',
    title: 'Planting, Undergrowth & Tree Shelters',
    category: 'silviculture',
    summary: 'Bringing in new trees and helping them survive',
    keywords: ['planting', 'plant', 'shelter', 'tree shelter', 'tube', 'deer', 'browsing', 'browse', 'bramble', 'bracken', 'undergrowth', 'spot clear', 'sapling'],
    levels: {
      everyday: [
        'Where the woodland needs trees that will not arrive by themselves, you can plant them. Young trees face deer browsing and competition from bramble and bracken, so tree shelters and spot clearing help them through the first years.',
      ],
      practical: [
        { h: 'Before planting' },
        { list: [
          'Read the ground first with the Regeneration lens: light, bramble, bracken and any natural seedlings.',
          'Planting is not automatically good: a sapling in deep shade or a thick mat of bramble is likely to be wasted.',
          'Match the species to the spot: oak for brighter openings, beech where there is more shade.',
        ] },
        { h: 'Choices when planting' },
        { list: [
          'Add 8-year shelter: protects the sapling from deer while it is small.',
          'Spot-clear ~1 m²: clears bramble and bracken around the new sapling and spares natural seedlings.',
          'Each has a cost, so decide what the spot needs.',
        ] },
        { h: 'After planting' },
        'Planting goes through the Work Plan like felling: nothing is planted until you approve and execute. Come back after a review cycle and look honestly at survival, browsing and growth.',
      ],
      technical: [
        'Planted saplings start 3 years old and 0.6 m tall, and must stand at least 0.7 m from any living adult tree.',
        'A shelter protects a sapling only if it stands within 0.25 m of it, and it works for 8 years. After that the sapling is exposed again unless it has grown out of reach (above 1.8 m for oak and beech).',
        'Each year a short sapling risks being smothered by bramble or bracken. The risk grows with the denser of the two covers and is greatest at 0.3 m tall or less, fading to nothing at 1.5 m.',
        'A spot clear removes the cover in a 1 m² circle around the point. The ground then grows back towards its light-driven cover over the following years, so a clear is temporary.',
        'How well oak and beech grow and survive depends on the light index at the planting spot (see Sessile Oak and European Beech).',
      ],
    },
    related: ['sessile-oak', 'european-beech', 'regeneration-lens', 'work-plans'],
  },
  {
    id: 'work-plans',
    title: 'Work Plans (Mark → Quote → Approve → Execute)',
    category: 'silviculture',
    summary: 'Nothing is cut until you approve and execute it',
    keywords: ['work plan', 'plan', 'mark', 'quote', 'approve', 'execute', 'contractor', 'cost', 'sell', 'deadwood', 'pending', 'approved'],
    levels: {
      everyday: [
        'The Work Plan is your list of proposed jobs: trees to fell or prune, saplings to plant, ground to clear. Nothing in the woodland changes until you approve the plan and then execute it.',
      ],
      practical: [
        { h: 'The four stages' },
        { list: [
          'Mark: choose trees and add them to the plan. This is a draft only.',
          'Quote: read the contractor cost and the timber value before you commit.',
          'Approve: lock the plan so you can check it before work starts.',
          'Execute: the only step that fells, prunes, plants or clears. It asks you to confirm.',
        ] },
        'After executing, Advance Year moves time on so the woodland can respond. Advancing time never executes work, and Skip to Review stops early if the Work Plan is still open.',
        { h: 'Felling choices' },
        'Each tree to fell can be set to Sell & Extract, Keep for Own Use or Leave as Deadwood.',
        { h: 'Costs' },
        'Commercial contractor felling carries a €2,500 minimum job fee in this game, so a very small cut can make a loss. Grouping work into one worthwhile visit avoids paying the minimum again and again.',
      ],
      technical: [
        'Pending and approved orders change nothing in the woodland’s growth, light or wildlife until you choose Execute.',
        'Plans cover the whole woodland, organised by rack. A tree with a Fell or Prune order cannot be designated a Habitat Tree, and a Crop Tree cannot be queued for felling unless it is unmarked first.',
        'The quote and timber figures are worked out by the simulator from each tree’s measurements; the page only displays them.',
        'Executed work is recorded in History, so you can compare the years before and after each thinning.',
      ],
    },
    related: ['crown-thinning', 'harvesting-lens', 'crop-trees', 'extraction-racks'],
  },
]);
