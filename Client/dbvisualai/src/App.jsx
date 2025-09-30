import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'
import MongoDB_AI_Assistant from './ MongoDB_AI_Assistant'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
     <MongoDB_AI_Assistant/>
    </>
  )
}

export default App
