import { useState } from 'react'
import Canvas from './components/Canvas'
import ConceptIndex from './components/ConceptIndex'
import Navigation, { type View } from './components/Navigation'
import { Reader } from './components/Overlays'
import { concepts, type Concept } from './data/concepts'

export default function App() {
  const [view, setView] = useState<View>('home')
  const [concept, setConcept] = useState<Concept | null>(null)
  const home = view === 'home'

  return (
    <>
      <div className="window-edge" aria-hidden="true" />
      <Navigation view={view} onNavigate={setView} />
      <Canvas concepts={concepts} visible={home} active={home && !concept} onOpen={setConcept} />
      {!home && <ConceptIndex concepts={concepts} onOpen={setConcept} />}
      {concept && (
        <Reader
          concept={concept}
          count={concepts.length}
          onNavigate={(id) => setConcept(concepts[id - 1])}
          onDismiss={() => setConcept(null)}
        />
      )}
    </>
  )
}
