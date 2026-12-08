
import ChainGame from './games/chain/ChainGame'

function App() {
  return (
    <>
      <nav className="navbar">
        <div className="brand">
          {Array.from('OBCDLE').map((letter, index) => (
            <span
              key={index}
              className={`brand-tile brand-${index}`}
            >
              {letter}
            </span>
          ))}
        </div>
      </nav>

      <ChainGame />
    </>
  )
}

export default App
