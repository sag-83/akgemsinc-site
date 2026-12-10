export type ProductLineId =
  | 'bracelets'
  | 'rings'
  | 'earrings'
  | 'pendants'
  | 'necklaces'
  | 'custom'
  | 'loose-diamonds'
  | 'side-stones'
  | 'fancy-layouts'

export type ProductLine = {
  id: ProductLineId
  name: string
  blurb: string
}

export type CatalogShot = {
  src: string
  alt: string
  label: string
}

export type CatalogPiece = {
  id: string
  title: string
  line: ProductLineId
  /** Cover image shown in the catalog strip */
  image: string
  alt: string
  blurb?: string
  /** Studio shots opened on click */
  shots: CatalogShot[]
}

export const productLines: ProductLine[] = [
  {
    id: 'bracelets',
    name: 'Bracelets',
    blurb: 'Diamond tennis and fashion bracelets.',
  },
  {
    id: 'rings',
    name: 'Rings',
    blurb: 'Engagement and fashion rings.',
  },
  {
    id: 'earrings',
    name: 'Earrings',
    blurb: 'Studs and drops for the case.',
  },
  {
    id: 'pendants',
    name: 'Pendants',
    blurb: 'Center-stone pendants and solitaires.',
  },
  {
    id: 'necklaces',
    name: 'Necklaces',
    blurb: 'Chains and diamond necks.',
  },
  {
    id: 'custom',
    name: 'Custom shop',
    blurb: 'Made-to-order pieces around your brief.',
  },
  {
    id: 'loose-diamonds',
    name: 'Loose diamonds',
    blurb: 'Certified loose goods for setters and remounts.',
  },
  {
    id: 'side-stones',
    name: 'Side stones',
    blurb: 'Matched pairs for balance and consistency.',
  },
  {
    id: 'fancy-layouts',
    name: 'Fancy layouts',
    blurb: 'Fancy-shape layouts and special orders.',
  },
]

/** Curated covers for the Featured strip — full line catalogs open via Product lines. */
export const featuredPieceIds: string[] = [
  'ring-titanium-groove',
  'ring-titanium-exclusive',
  'bracelet-emerald-tennis',
  'bracelet-pear',
  'bracelet-multi-shape',
  'bracelet-mixed-bezel',
  'bracelet-hexagon-bangle',
  'bracelet-baguette-deco',
  'bracelet-butterfly',
  'bracelet-clover-tennis',
  'pendant-kite-cross-white',
  'pendant-kite-cross-yellow',
  'earrings-pear-basket',
  'earrings-emerald-basket',
  'earrings-oval-basket',
  'earrings-toi-et-moi',
  'pendant',
  'bracelet-heart',
]

export const catalogPieces: CatalogPiece[] = [
  {
    id: 'bracelet-bezel-tennis',
    title: 'Twisted bezel bracelet',
    line: 'bracelets',
    image: 'images/products/bezel-tennis/cover.jpg',
    alt: 'Yellow gold twisted bezel diamond bracelet on cream silk',
    blurb: 'Yellow gold twisted bezel links set with round diamonds.',
    shots: [
      {
        src: 'images/products/bezel-tennis/cover.jpg',
        alt: 'Yellow gold twisted bezel diamond bracelet on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/bezel-tennis/face.jpg',
        alt: 'Close view of round diamonds in twisted bezel settings',
        label: 'Detail',
      },
      {
        src: 'images/products/bezel-tennis/clasp.jpg',
        alt: 'Clasp detail of twisted bezel bracelet',
        label: 'Clasp',
      },
    ],
  },
  {
    id: 'bracelet-pear',
    title: 'Pear tennis bracelet',
    line: 'bracelets',
    image: 'images/products/pear-tennis/cover.jpg',
    alt: 'Yellow gold alternating pear-cut diamond tennis bracelet on ivory silk',
    blurb: 'Alternating pear-cut diamonds set in yellow gold.',
    shots: [
      {
        src: 'images/products/pear-tennis/cover.jpg',
        alt: 'Yellow gold alternating pear tennis bracelet on ivory silk',
        label: 'Overview',
      },
      {
        src: 'images/products/pear-tennis/face.jpg',
        alt: 'Close view of alternating pear diamonds in yellow gold',
        label: 'Detail',
      },
      {
        src: 'images/products/pear-tennis/clasp.jpg',
        alt: 'Clasp end of pear tennis bracelet',
        label: 'Clasp',
      },
    ],
  },
  {
    id: 'bracelet-heart',
    title: 'Heart link bracelet',
    line: 'bracelets',
    image: 'images/products/heart-link/cover.jpg',
    alt: 'Rose gold heart-link diamond bracelet with pavé halos on ivory silk',
    blurb: '14K rose gold heart links with center heart diamonds and pavé halos.',
    shots: [
      {
        src: 'images/products/heart-link/cover.jpg',
        alt: 'Rose gold heart-link diamond bracelet on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/heart-link/face.jpg',
        alt: 'Close view of rose gold heart links on cream silk',
        label: 'Detail',
      },
      {
        src: 'images/products/heart-link/clasp.jpg',
        alt: 'Clasp end of rose gold heart-link bracelet',
        label: 'Clasp',
      },
    ],
  },
  {
    id: 'bracelet-multi-shape',
    title: 'Multi-shape tennis bracelet',
    line: 'bracelets',
    image: 'images/products/multi-shape/studio-full.jpg',
    alt: '14K white gold multi-shape diamond tennis bracelet on cream silk',
    blurb: '14K white gold tennis bracelet with mixed fancy-cut diamonds in a repeating heart, emerald, oval, marquise, and pear pattern.',
    shots: [
      {
        src: 'images/products/multi-shape/studio-full.jpg',
        alt: '14K white gold multi-shape diamond tennis bracelet on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/multi-shape/studio-clasp.jpg',
        alt: 'Diamond-set clasp on multi-shape white gold tennis bracelet',
        label: 'Clasp',
      },
    ],
  },
  {
    id: 'bracelet-emerald-tennis',
    title: 'Emerald-cut tennis bracelet',
    line: 'bracelets',
    image: 'images/products/emerald-tennis/cover.jpg',
    alt: 'Yellow gold emerald-cut diamond tennis bracelet on cream silk',
    blurb: 'Yellow gold tennis bracelet with matched emerald-cut diamonds.',
    shots: [
      {
        src: 'images/products/emerald-tennis/cover.jpg',
        alt: 'Yellow gold emerald-cut diamond tennis bracelet on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/emerald-tennis/face.jpg',
        alt: 'Close view of emerald-cut diamonds in yellow gold',
        label: 'Detail',
      },
      {
        src: 'images/products/emerald-tennis/clasp.jpg',
        alt: 'Clasp on yellow gold emerald-cut tennis bracelet',
        label: 'Clasp',
      },
    ],
  },
  {
    id: 'bracelet-mixed-bezel',
    title: 'Mixed-shape bezel bracelet',
    line: 'bracelets',
    image: 'images/products/mixed-bezel-bracelet/cover.jpg',
    alt: 'Yellow gold mixed-shape bezel bracelet with round, oval, and marquise diamonds on cream silk',
    blurb:
      'Yellow gold bezel links in a repeating mixed-shape line — round, oval, and marquise diamonds.',
    shots: [
      {
        src: 'images/products/mixed-bezel-bracelet/cover.jpg',
        alt: 'Yellow gold mixed-shape bezel bracelet on cream silk with clasp',
        label: 'Overview',
      },
      {
        src: 'images/products/mixed-bezel-bracelet/face.jpg',
        alt: 'Close view of round and oval bezel-set diamonds on cream silk',
        label: 'Detail',
      },
      {
        src: 'images/products/mixed-bezel-bracelet/angle.jpg',
        alt: 'Angled view of mixed-shape bezel bracelet on cream silk',
        label: 'Angle',
      },
      {
        src: 'images/products/mixed-bezel-bracelet/profile.jpg',
        alt: 'Profile of alternating bezel links on cream silk',
        label: 'Profile',
      },
      {
        src: 'images/products/mixed-bezel-bracelet/detail.jpg',
        alt: 'Line of mixed-shape bezel bracelet toward the clasp on cream silk',
        label: 'Line',
      },
      {
        src: 'images/products/mixed-bezel-bracelet/clasp.jpg',
        alt: 'Box clasp on yellow gold mixed-shape bezel bracelet on cream silk',
        label: 'Clasp',
      },
    ],
  },
  {
    id: 'bracelet-hexagon-bangle',
    title: 'Hexagon bezel bangle',
    line: 'bracelets',
    image: 'images/products/hexagon-bezel-bangle/cover.jpg',
    alt: 'Yellow gold flexible bangle with graduated hexagon bezel-set round diamonds on cream silk',
    blurb:
      'Yellow gold flexible bangle with graduated hexagon bezels set with round diamonds across the front and polished hexagon links around the back.',
    shots: [
      {
        src: 'images/products/hexagon-bezel-bangle/cover.jpg',
        alt: 'Yellow gold hexagon bezel diamond bangle on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/hexagon-bezel-bangle/face.jpg',
        alt: 'Close view of round diamonds in prong-set yellow gold hexagon bezels',
        label: 'Detail',
      },
      {
        src: 'images/products/hexagon-bezel-bangle/angle.jpg',
        alt: 'Hexagon bangle on edge showing diamond front and polished gold hexagon back',
        label: 'Angle',
      },
      {
        src: 'images/products/hexagon-bezel-bangle/back.jpg',
        alt: 'Underside of hexagon bangle showing open gallery settings and hinge',
        label: 'Back',
      },
    ],
  },
  {
    id: 'bracelet-clover-tennis',
    title: 'Clover station tennis',
    line: 'bracelets',
    image: 'images/products/clover-tennis-bracelet/cover.jpg',
    alt: '14K white gold round diamond tennis bracelet with a quatrefoil clover station on cream silk',
    blurb:
      '14K white gold tennis line of prong-set round diamonds with a raised four-stone clover station at the center.',
    shots: [
      {
        src: 'images/products/clover-tennis-bracelet/cover.jpg',
        alt: '14K white gold round diamond tennis bracelet with a quatrefoil clover station on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/clover-tennis-bracelet/face.jpg',
        alt: 'Close view of the four-diamond clover station in white gold prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/clover-tennis-bracelet/angle.jpg',
        alt: 'Low angle of the white gold tennis line showing prong height',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-flower-chain',
    title: 'Pear flower chain',
    line: 'bracelets',
    image: 'images/products/flower-chain-bracelet/cover.jpg',
    alt: '14K white gold chain bracelet with pear diamond flower and marquise leaf sprigs on cream silk',
    blurb:
      '14K white gold cable chain with a pear-petal diamond flower at the center, flanked by marquise diamond leaf sprigs.',
    shots: [
      {
        src: 'images/products/flower-chain-bracelet/cover.jpg',
        alt: '14K white gold chain bracelet with pear diamond flower and marquise leaf sprigs on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/flower-chain-bracelet/face.jpg',
        alt: 'Close view of the pear-petal diamond flower',
        label: 'Detail',
      },
      {
        src: 'images/products/flower-chain-bracelet/angle.jpg',
        alt: 'Low angle of the flower and marquise sprigs on white gold chain',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-halo-round',
    title: 'Round halo station chain',
    line: 'bracelets',
    image: 'images/products/halo-round-bracelet/cover.jpg',
    alt: '14K yellow gold chain bracelet with round diamond pavé halo center and bezel stations on cream silk',
    blurb:
      '14K yellow gold chain with a round center diamond in a pavé halo over a pierced filigree gallery, with bezel-set diamond stations.',
    shots: [
      {
        src: 'images/products/halo-round-bracelet/cover.jpg',
        alt: '14K yellow gold chain bracelet with round diamond pavé halo center and bezel stations on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/halo-round-bracelet/face.jpg',
        alt: 'Close view of the round halo center and filigree gallery',
        label: 'Detail',
      },
      {
        src: 'images/products/halo-round-bracelet/angle.jpg',
        alt: 'Low angle showing the halo profile and bezel stations',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-marquise-bar',
    title: 'Marquise cluster bar',
    line: 'bracelets',
    image: 'images/products/marquise-bar-bracelet/cover.jpg',
    alt: '14K yellow gold bar bracelet with marquise and round diamond clusters on cream silk',
    blurb:
      '14K yellow gold elongated hexagonal bar set with alternating marquise and round diamond clusters on a fine chain.',
    shots: [
      {
        src: 'images/products/marquise-bar-bracelet/cover.jpg',
        alt: '14K yellow gold bar bracelet with marquise and round diamond clusters on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/marquise-bar-bracelet/face.jpg',
        alt: 'Close view of marquise and round diamond clusters in the gold bar',
        label: 'Detail',
      },
      {
        src: 'images/products/marquise-bar-bracelet/angle.jpg',
        alt: 'Low angle along the marquise bar showing the pointed gold end',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-butterfly',
    title: 'Marquise butterfly chain',
    line: 'bracelets',
    image: 'images/products/butterfly-bracelet/cover.jpg',
    alt: '14K yellow gold chain bracelet with four-marquise diamond butterfly on cream silk',
    blurb:
      '14K yellow gold fine chain with a butterfly of four prong-set marquise diamonds around a small round center.',
    shots: [
      {
        src: 'images/products/butterfly-bracelet/cover.jpg',
        alt: '14K yellow gold chain bracelet with four-marquise diamond butterfly on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/butterfly-bracelet/face.jpg',
        alt: 'Close view of the four-marquise diamond butterfly',
        label: 'Detail',
      },
      {
        src: 'images/products/butterfly-bracelet/angle.jpg',
        alt: 'Low angle of the butterfly showing marquise depth and prongs',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-pave-clover',
    title: 'Pavé clover chain',
    line: 'bracelets',
    image: 'images/products/pave-clover-bracelet/cover.jpg',
    alt: '14K yellow gold chain bracelet with pavé diamond four-petal clover on cream silk',
    blurb:
      '14K yellow gold chain with a four-petal clover motif, each petal a marquise diamond framed in pavé.',
    shots: [
      {
        src: 'images/products/pave-clover-bracelet/cover.jpg',
        alt: '14K yellow gold chain bracelet with pavé diamond four-petal clover on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/pave-clover-bracelet/face.jpg',
        alt: 'Close view of the pavé four-petal clover',
        label: 'Detail',
      },
      {
        src: 'images/products/pave-clover-bracelet/angle.jpg',
        alt: 'Low angle of the pavé clover showing gold edge depth',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-pear-clover',
    title: 'Pear clover station chain',
    line: 'bracelets',
    image: 'images/products/pear-clover-bracelet/cover.jpg',
    alt: '14K yellow gold chain bracelet with pear diamond clover stations on cream silk',
    blurb:
      '14K yellow gold chain with five evenly spaced clover stations, each of four prong-set pear diamonds.',
    shots: [
      {
        src: 'images/products/pear-clover-bracelet/cover.jpg',
        alt: '14K yellow gold chain bracelet with pear diamond clover stations on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/pear-clover-bracelet/face.jpg',
        alt: 'Close view of a four-pear diamond clover station',
        label: 'Detail',
      },
      {
        src: 'images/products/pear-clover-bracelet/angle.jpg',
        alt: 'Low angle along the chain of pear clover stations',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-baguette-deco',
    title: 'Baguette deco chain',
    line: 'bracelets',
    image: 'images/products/baguette-deco-bracelet/cover.jpg',
    alt: '14K rose gold double-chain bracelet with three art-deco baguette diamond modules on cream silk',
    blurb:
      '14K rose gold double chain with three art-deco modules of stepped baguette diamonds tipped with trillions.',
    shots: [
      {
        src: 'images/products/baguette-deco-bracelet/cover.jpg',
        alt: '14K rose gold double-chain bracelet with three art-deco baguette diamond modules on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/baguette-deco-bracelet/face.jpg',
        alt: 'Close view of a rose gold baguette and trillion deco module',
        label: 'Detail',
      },
      {
        src: 'images/products/baguette-deco-bracelet/angle.jpg',
        alt: 'Low angle of the three baguette modules on double rose gold chain',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-princess-station',
    title: 'Princess halo station',
    line: 'bracelets',
    image: 'images/products/princess-station-bracelet/cover.jpg',
    alt: '14K yellow gold chain bracelet with on-point princess diamond halo and side stations on cream silk',
    blurb:
      '14K yellow gold chain with an on-point princess-cut diamond in a pavé halo, flanked by on-point princess stations.',
    shots: [
      {
        src: 'images/products/princess-station-bracelet/cover.jpg',
        alt: '14K yellow gold chain bracelet with on-point princess diamond halo and side stations on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/princess-station-bracelet/face.jpg',
        alt: 'Close view of the princess diamond in its pavé halo',
        label: 'Detail',
      },
      {
        src: 'images/products/princess-station-bracelet/angle.jpg',
        alt: 'Angled view of the princess halo center and side stations',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-pave-leaf',
    title: 'Pavé double leaf chain',
    line: 'bracelets',
    image: 'images/products/pave-leaf-bracelet/cover.jpg',
    alt: '14K yellow gold chain bracelet with pavé diamond double-leaf motif on cream silk',
    blurb:
      '14K yellow gold chain with an intertwined double-leaf motif paved in round diamonds.',
    shots: [
      {
        src: 'images/products/pave-leaf-bracelet/cover.jpg',
        alt: '14K yellow gold chain bracelet with pavé diamond double-leaf motif on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/pave-leaf-bracelet/face.jpg',
        alt: 'Close view of the pavé double-leaf motif',
        label: 'Detail',
      },
      {
        src: 'images/products/pave-leaf-bracelet/angle.jpg',
        alt: 'Low angle of the double leaf showing pavé and gold edge',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'bracelet-fancy-bezel',
    title: 'Fancy shape bezel',
    line: 'bracelets',
    image: 'images/products/fancy-bezel-bracelet/cover.jpg',
    alt: '14K yellow gold bezel bracelet with round, pear, princess, heart, emerald and oval diamonds on cream silk',
    blurb:
      '14K yellow gold bezel line mixing round, pear, princess, heart, emerald and oval diamonds in polished bezels.',
    shots: [
      {
        src: 'images/products/fancy-bezel-bracelet/cover.jpg',
        alt: '14K yellow gold bezel bracelet with round, pear, princess, heart, emerald and oval diamonds on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/fancy-bezel-bracelet/face.jpg',
        alt: 'Close view of mixed fancy-shape diamonds in yellow gold bezels',
        label: 'Detail',
      },
      {
        src: 'images/products/fancy-bezel-bracelet/angle.jpg',
        alt: 'Angled view of the fancy-shape bezel line',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'ring-titanium-exclusive',
    title: 'Exclusive waffle titanium',
    line: 'rings',
    image: 'images/products/titanium-ring/cover.jpg',
    alt: 'Matte black titanium ring with waffle texture and yellow-gold bezel diamond on cream silk',
    blurb: 'Exclusive AK Gems design. Matte black titanium waffle band with a 14K yellow-gold bezel and about 3 ct square diamond.',
    shots: [
      {
        src: 'images/products/titanium-ring/cover.jpg',
        alt: 'Exclusive black titanium diamond ring on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/titanium-ring/face.jpg',
        alt: 'Face view of square diamond in yellow-gold bezel on titanium band',
        label: 'Detail',
      },
      {
        src: 'images/products/titanium-ring/profile.jpg',
        alt: 'Profile of waffle-textured black titanium ring',
        label: 'Profile',
      },
      {
        src: 'images/products/titanium-ring/angle.jpg',
        alt: 'Three-quarter view of exclusive titanium diamond ring',
        label: 'Side',
      },
    ],
  },
  {
    id: 'ring-titanium-smooth',
    title: 'Smooth titanium emerald',
    line: 'rings',
    image: 'images/products/titanium-smooth/cover.jpg',
    alt: 'Smooth matte black titanium ring with yellow-gold emerald-cut diamond bezel on cream silk',
    blurb: 'Smooth matte black titanium band with a yellow-gold bezel and about 3 ct emerald-cut diamond.',
    shots: [
      {
        src: 'images/products/titanium-smooth/cover.jpg',
        alt: 'Smooth black titanium emerald-cut diamond ring on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/titanium-smooth/face.jpg',
        alt: 'Face view of emerald-cut diamond in yellow-gold bezel',
        label: 'Detail',
      },
      {
        src: 'images/products/titanium-smooth/profile.jpg',
        alt: 'Profile of smooth black titanium ring with gold bezel',
        label: 'Profile',
      },
      {
        src: 'images/products/titanium-smooth/angle.jpg',
        alt: 'Three-quarter view of smooth titanium emerald ring',
        label: 'Side',
      },
    ],
  },
  {
    id: 'ring-titanium-ribbed',
    title: 'Ribbed titanium emerald',
    line: 'rings',
    image: 'images/products/titanium-ribbed/cover.jpg',
    alt: 'Matte black ribbed titanium ring with yellow-gold emerald-cut diamond bezel on cream silk',
    blurb: 'Matte black ribbed titanium band with a yellow-gold bezel and about 2 ct emerald-cut diamond.',
    shots: [
      {
        src: 'images/products/titanium-ribbed/cover.jpg',
        alt: 'Ribbed black titanium emerald-cut diamond ring on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/titanium-ribbed/face.jpg',
        alt: 'Face view of emerald-cut diamond in yellow-gold bezel on ribbed titanium',
        label: 'Detail',
      },
      {
        src: 'images/products/titanium-ribbed/profile.jpg',
        alt: 'Profile of vertical-rib black titanium ring with gold bezel',
        label: 'Profile',
      },
      {
        src: 'images/products/titanium-ribbed/angle.jpg',
        alt: 'Three-quarter view of ribbed titanium emerald ring',
        label: 'Side',
      },
    ],
  },
  {
    id: 'ring-titanium-eastwest',
    title: 'East-west titanium emerald',
    line: 'rings',
    image: 'images/products/titanium-eastwest/cover.jpg',
    alt: 'Matte black titanium ring with yellow-gold east-west emerald-cut diamond on cream silk',
    blurb: 'Matte black titanium band with a yellow-gold bar setting and about 2 ct east-west emerald-cut diamond.',
    shots: [
      {
        src: 'images/products/titanium-eastwest/cover.jpg',
        alt: 'East-west black titanium emerald-cut diamond ring on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/titanium-eastwest/face.jpg',
        alt: 'Face view of emerald-cut diamond in yellow-gold setting on titanium',
        label: 'Detail',
      },
      {
        src: 'images/products/titanium-eastwest/profile.jpg',
        alt: 'Profile of black titanium ring with gold emerald setting',
        label: 'Profile',
      },
      {
        src: 'images/products/titanium-eastwest/angle.jpg',
        alt: 'Three-quarter view of east-west titanium emerald ring',
        label: 'Side',
      },
    ],
  },
  {
    id: 'ring-titanium-groove',
    title: 'Grooved titanium emerald',
    line: 'rings',
    image: 'images/products/titanium-groove/cover.jpg',
    alt: 'Matte black shoulder-groove titanium ring with yellow-gold emerald-cut diamond basket on cream silk',
    blurb: 'Matte black grooved titanium band with a yellow-gold basket and about 3.5 ct emerald-cut diamond.',
    shots: [
      {
        src: 'images/products/titanium-groove/cover.jpg',
        alt: 'Grooved black titanium emerald-cut diamond ring on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/titanium-groove/face.jpg',
        alt: 'Face view of emerald-cut diamond in yellow-gold basket on grooved titanium',
        label: 'Detail',
      },
      {
        src: 'images/products/titanium-groove/profile.jpg',
        alt: 'Profile of shoulder-groove black titanium ring with gold emerald basket',
        label: 'Profile',
      },
      {
        src: 'images/products/titanium-groove/angle.jpg',
        alt: 'Three-quarter view of grooved titanium emerald ring',
        label: 'Side',
      },
    ],
  },
  {
    id: 'earrings-pear-basket',
    title: 'Pear basket studs',
    line: 'earrings',
    image: 'images/products/pear-studs/card.jpg',
    alt: '14K yellow gold pear-shape diamond studs in three-prong basket settings on cream silk',
    blurb: 'Fancy-shape pear studs in 14K yellow gold three-prong basket settings.',
    shots: [
      {
        src: 'images/products/pear-studs/cover.jpg',
        alt: 'Front view of matched pear-shape diamond studs in 14K yellow gold three-prong baskets on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/pear-studs/face.jpg',
        alt: 'Macro close-up of pear diamond face, facets, and yellow gold V-tip and base prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/pear-studs/angle.jpg',
        alt: 'True side elevation of pear basket stud showing basket height, gallery, and post',
        label: 'Profile',
      },
      {
        src: 'images/products/pear-studs/profile.jpg',
        alt: 'Three-quarter side view of pear studs showing how stones sit in yellow gold baskets',
        label: 'Side',
      },
    ],
  },
  {
    id: 'earrings-emerald-basket',
    title: 'Emerald basket studs',
    line: 'earrings',
    image: 'images/products/emerald-studs/card.jpg',
    alt: '14K yellow gold emerald-cut diamond studs in four-prong basket settings on cream silk',
    blurb: 'Emerald-cut studs in 14K yellow gold four-prong basket settings.',
    shots: [
      {
        src: 'images/products/emerald-studs/cover.jpg',
        alt: 'Front view of matched emerald-cut diamond studs in 14K yellow gold four-prong baskets on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/emerald-studs/face.jpg',
        alt: 'Macro close-up of emerald-cut face, step facets, and yellow gold corner prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/emerald-studs/angle.jpg',
        alt: 'True side elevation of emerald basket stud showing basket height, gallery, and post',
        label: 'Profile',
      },
      {
        src: 'images/products/emerald-studs/profile.jpg',
        alt: 'Three-quarter side view of emerald studs showing how stones sit in yellow gold baskets',
        label: 'Side',
      },
    ],
  },
  {
    id: 'earrings-oval-basket',
    title: 'Oval basket studs',
    line: 'earrings',
    image: 'images/products/oval-studs/card.jpg',
    alt: '14K white gold oval diamond studs in four-prong basket settings on cream silk',
    blurb: 'Oval studs in 14K white gold four-prong basket settings.',
    shots: [
      {
        src: 'images/products/oval-studs/cover.jpg',
        alt: 'Front view of matched oval diamond studs in 14K white gold four-prong baskets on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/oval-studs/face.jpg',
        alt: 'Macro close-up of oval diamond face, facets, and white gold corner prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/oval-studs/angle.jpg',
        alt: 'True side elevation of oval basket stud showing basket height, gallery, and post',
        label: 'Profile',
      },
      {
        src: 'images/products/oval-studs/profile.jpg',
        alt: 'Three-quarter side view of oval studs showing how stones sit in white gold baskets',
        label: 'Side',
      },
    ],
  },
  {
    id: 'earrings-round-basket',
    title: 'Round basket studs',
    line: 'earrings',
    image: 'images/products/round-studs/card.jpg',
    alt: '14K yellow gold round diamond studs in four-prong basket settings on cream silk',
    blurb: 'Round brilliant studs in 14K yellow gold four-prong basket settings.',
    shots: [
      {
        src: 'images/products/round-studs/cover.jpg',
        alt: 'Front view of matched round diamond studs in 14K yellow gold four-prong baskets on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/round-studs/face.jpg',
        alt: 'Macro close-up of round brilliant face, facets, and yellow gold prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/round-studs/angle.jpg',
        alt: 'True side elevation of round basket stud showing basket height, gallery, and post',
        label: 'Profile',
      },
      {
        src: 'images/products/round-studs/profile.jpg',
        alt: 'Three-quarter side view of round studs showing how stones sit in yellow gold baskets',
        label: 'Side',
      },
    ],
  },
  {
    id: 'earrings-asscher-basket',
    title: 'Asscher basket studs',
    line: 'earrings',
    image: 'images/products/asscher-studs/card.jpg',
    alt: '14K yellow gold Asscher-cut diamond studs in four-prong basket settings on cream silk',
    blurb: 'Asscher-cut studs in 14K yellow gold four-prong basket settings.',
    shots: [
      {
        src: 'images/products/asscher-studs/cover.jpg',
        alt: 'Front view of matched Asscher-cut diamond studs in 14K yellow gold four-prong baskets on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/asscher-studs/face.jpg',
        alt: 'Macro close-up of Asscher-cut face, step facets, and yellow gold corner prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/asscher-studs/angle.jpg',
        alt: 'True side elevation of Asscher basket stud showing basket height, gallery, and post',
        label: 'Profile',
      },
      {
        src: 'images/products/asscher-studs/profile.jpg',
        alt: 'Three-quarter side view of Asscher studs showing how stones sit in yellow gold baskets',
        label: 'Side',
      },
    ],
  },
  {
    id: 'earrings-princess-basket',
    title: 'Princess basket studs',
    line: 'earrings',
    image: 'images/products/princess-studs/card.jpg',
    alt: '14K yellow gold princess-cut diamond studs in four-prong basket settings on cream silk',
    blurb: 'Princess-cut studs in 14K yellow gold four-prong basket settings.',
    shots: [
      {
        src: 'images/products/princess-studs/cover.jpg',
        alt: 'Front view of matched princess-cut diamond studs in 14K yellow gold four-prong baskets on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/princess-studs/face.jpg',
        alt: 'Macro close-up of princess-cut face, facets, and yellow gold corner prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/princess-studs/angle.jpg',
        alt: 'True side elevation of princess basket stud showing basket height, gallery, and post',
        label: 'Profile',
      },
      {
        src: 'images/products/princess-studs/profile.jpg',
        alt: 'Three-quarter side view of princess studs showing how stones sit in yellow gold baskets',
        label: 'Side',
      },
    ],
  },
  {
    id: 'earrings-cushion-basket',
    title: 'Cushion basket studs',
    line: 'earrings',
    image: 'images/products/cushion-studs/card.jpg',
    alt: '14K yellow gold cushion-cut diamond studs in four-prong basket settings on cream silk',
    blurb: 'Cushion-cut studs in 14K yellow gold four-prong basket settings.',
    shots: [
      {
        src: 'images/products/cushion-studs/cover.jpg',
        alt: 'Front view of matched cushion-cut diamond studs in 14K yellow gold four-prong baskets on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/cushion-studs/face.jpg',
        alt: 'Macro close-up of cushion-cut face, facets, and yellow gold prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/cushion-studs/angle.jpg',
        alt: 'True side elevation of cushion basket stud showing basket height, gallery, and post',
        label: 'Profile',
      },
      {
        src: 'images/products/cushion-studs/profile.jpg',
        alt: 'Three-quarter side view of cushion studs showing how stones sit in yellow gold baskets',
        label: 'Side',
      },
    ],
  },
  {
    id: 'earrings-toi-et-moi',
    title: 'Pear & emerald studs',
    line: 'earrings',
    image: 'images/products/toi-et-moi-studs/card.jpg',
    alt: '14K yellow gold Toi et Moi studs pairing pear and emerald-cut diamonds on cream silk',
    blurb: 'Toi et Moi studs pairing pear and emerald cuts in 14K yellow gold baskets.',
    shots: [
      {
        src: 'images/products/toi-et-moi-studs/cover.jpg',
        alt: 'Front view of matched pear and emerald Toi et Moi studs in 14K yellow gold on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/toi-et-moi-studs/face.jpg',
        alt: 'Macro close-up of pear and emerald faces with yellow gold three- and four-prong baskets',
        label: 'Detail',
      },
      {
        src: 'images/products/toi-et-moi-studs/angle.jpg',
        alt: 'True side elevation of Toi et Moi stud showing dual baskets, gallery, and post',
        label: 'Profile',
      },
      {
        src: 'images/products/toi-et-moi-studs/profile.jpg',
        alt: 'Three-quarter side view of pear and emerald studs showing how stones sit in yellow gold baskets',
        label: 'Side',
      },
    ],
  },
  {
    id: 'pendant',
    title: 'Pendant work',
    line: 'pendants',
    image: 'images/pendant.jpg',
    alt: 'Diamond pendant necklace on beige linen',
    blurb: 'Center-stone pendants and solitaire necks.',
    shots: [
      {
        src: 'images/pendant.jpg',
        alt: 'Diamond pendant necklace on beige linen',
        label: 'Overview',
      },
    ],
  },
  {
    id: 'pendant-kite-cross-white',
    title: 'Kite diamond cross, white gold',
    line: 'pendants',
    image: 'images/products/kite-cross-white/cover.jpg',
    alt: '14K white gold cross pendant of four tapered kite-cut diamonds on cream silk',
    blurb:
      '14K white gold cross set with four elongated tapered kite-cut diamonds and a small center diamond, held by V-claw prongs on a fine cable chain.',
    shots: [
      {
        src: 'images/products/kite-cross-white/cover.jpg',
        alt: 'White gold kite diamond cross pendant on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/kite-cross-white/face.jpg',
        alt: 'Close view of the tapered step-cut diamonds and V-claw prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/kite-cross-white/angle.jpg',
        alt: 'Low angle of the cross showing diamond depth and open gallery',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'pendant-kite-cross-yellow',
    title: 'Kite diamond cross, yellow gold',
    line: 'pendants',
    image: 'images/products/kite-cross-yellow/cover.jpg',
    alt: '14K yellow gold cross pendant of four tapered kite-cut diamonds on cream silk',
    blurb:
      '14K yellow gold cross set with four elongated tapered kite-cut diamonds and a small center diamond, held by V-claw prongs on a fine cable chain.',
    shots: [
      {
        src: 'images/products/kite-cross-yellow/cover.jpg',
        alt: 'Yellow gold kite diamond cross pendant on cream silk',
        label: 'Overview',
      },
      {
        src: 'images/products/kite-cross-yellow/face.jpg',
        alt: 'Close view of the tapered step-cut diamonds and V-claw prongs',
        label: 'Detail',
      },
      {
        src: 'images/products/kite-cross-yellow/angle.jpg',
        alt: 'Low angle of the cross showing diamond depth and open gallery',
        label: 'Angle',
      },
    ],
  },
  {
    id: 'diamond',
    title: 'Certified loose',
    line: 'loose-diamonds',
    image: 'images/diamond.jpg',
    alt: 'Brilliant cut loose diamond on cream silk',
    blurb: 'Certified loose diamonds for setters and remounts.',
    shots: [
      {
        src: 'images/diamond.jpg',
        alt: 'Brilliant cut loose diamond on cream silk',
        label: 'Overview',
      },
    ],
  },
]
