import { useState } from 'react'
import './Background.css'

const Background = () => {
  const [isDay, setIsDay] = useState(() => new Date().getHours() < 18)

  return (
    <div className={isDay ? 'app-container' : 'app-container night'}>
      <div className="clouds" />
      <button
        className={isDay ? 'sphear sun' : 'sphear moon'}
        aria-label={isDay ? 'Switch to night' : 'Switch to day'}
        onClick={() => setIsDay(!isDay)}
      />
    </div>
  )
}

export default Background
