import { useState } from 'react'
import { About } from './components/About'
import { Contact } from './components/Contact'
import { Cta } from './components/Cta'
import { CustomShop } from './components/CustomShop'
import { Footer } from './components/Footer'
import { Gallery } from './components/Gallery'
import { Hero } from './components/Hero'
import { Intro } from './components/Intro'
import { Lines } from './components/Lines'
import { ScrollReveal } from './components/ScrollReveal'
import { ScrollFilm } from './components/ScrollFilm'
import { SmoothScroll } from './components/SmoothScroll'
import { DiamondsByTheYard } from './components/DiamondsByTheYard'
import { StudTryOn } from './components/StudTryOn'
import type { ProductLineId } from './data/catalog'

export default function App() {
  const [activeLine, setActiveLine] = useState<ProductLineId | 'all'>('all')

  return (
    <SmoothScroll>
      <div className="page">
        <Hero />
        <Intro />
        <ScrollFilm film="diamonds-fall" words={['Stone', 'by stone']} caption="Kite diamond cross, 14K yellow gold" />
        <Lines active={activeLine} onSelect={setActiveLine} />
        <Gallery active={activeLine} />
        {activeLine === 'earrings' ? <StudTryOn /> : null}
        {activeLine === 'necklaces' || activeLine === 'all' ? <DiamondsByTheYard /> : null}
        <ScrollFilm
          film="bracelet-turn"
          words={['Every angle,', 'every stone']}
          caption="Clover station tennis, 14K white gold"
          layout="corners"
        />
        <CustomShop />
        <ScrollFilm film="cross-light" words={['Cut', 'for light']} caption="Kite diamond cross, 14K white gold" />
        <About />
        <ScrollFilm
          film="silk-unveil"
          words={['Ready', 'for your case']}
          caption="Hexagon bezel bangle, 14K yellow gold"
          layout="corners"
        />
        <Contact />
        <Cta />
        <Footer />
      </div>
      <ScrollReveal />
    </SmoothScroll>
  )
}
