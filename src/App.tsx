import { useState, useEffect, useCallback, useRef } from 'react'
import './App.css'

const ROWS = 20
const COLS = 10
const TICK_MS = 500

type Board = number[][]
type Piece = { shape: number[][]; x: number; y: number; color: number }

const TETROMINOES: number[][][] = [
  [[1,1,1,1]],                    // I
  [[1,1],[1,1]],                  // O
  [[0,1,0],[1,1,1]],             // T
  [[1,0,0],[1,1,1]],             // L
  [[0,0,1],[1,1,1]],             // J
  [[0,1,1],[1,1,0]],             // S
  [[1,1,0],[0,1,1]],             // Z
]

const COLORS = ['#000', '#00f0f0', '#f0f000', '#a000f0', '#f0a000', '#0000f0', '#00f000', '#f00000']

function emptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0))
}

function randomPiece(): Piece {
  const idx = Math.floor(Math.random() * TETROMINOES.length)
  const shape = TETROMINOES[idx].map(r => [...r])
  return { shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0, color: idx + 1 }
}

function rotate(shape: number[][]): number[][] {
  const rows = shape.length, cols = shape[0].length
  const r: number[][] = Array.from({ length: cols }, () => Array(rows).fill(0))
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++)
      r[x][rows - 1 - y] = shape[y][x]
  return r
}

function collides(board: Board, piece: Piece): boolean {
  for (let y = 0; y < piece.shape.length; y++)
    for (let x = 0; x < piece.shape[y].length; x++)
      if (piece.shape[y][x]) {
        const nx = piece.x + x, ny = piece.y + y
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true
        if (ny >= 0 && board[ny][nx]) return true
      }
  return false
}

function merge(board: Board, piece: Piece): Board {
  const b = board.map(r => [...r])
  for (let y = 0; y < piece.shape.length; y++)
    for (let x = 0; x < piece.shape[y].length; x++)
      if (piece.shape[y][x]) {
        const ny = piece.y + y
        if (ny >= 0) b[ny][piece.x + x] = piece.color
      }
  return b
}

function clearLines(board: Board): { board: Board; cleared: number } {
  const kept = board.filter(r => r.some(c => c === 0))
  const cleared = ROWS - kept.length
  const empty = Array.from({ length: cleared }, () => Array(COLS).fill(0))
  return { board: [...empty, ...kept], cleared }
}

const POINTS = [0, 100, 300, 500, 800]

export default function App() {
  const [board, setBoard] = useState<Board>(emptyBoard)
  const [piece, setPiece] = useState<Piece>(randomPiece)
  const [score, setScore] = useState(0)
  const [lines, setLines] = useState(0)
  const [gameOver, setGameOver] = useState(false)
  const [paused, setPaused] = useState(false)
  const tickRef = useRef<ReturnType<typeof setInterval>>(undefined)

  const lockPiece = useCallback((p: Piece, b: Board) => {
    const merged = merge(b, p)
    const { board: newBoard, cleared } = clearLines(merged)
    setBoard(newBoard)
    setScore(s => s + POINTS[cleared])
    setLines(l => l + cleared)
    const np = randomPiece()
    if (collides(newBoard, np)) {
      setGameOver(true)
      return p
    }
    return np
  }, [])

  const drop = useCallback(() => {
    if (gameOver || paused) return
    setPiece(prev => {
      const next = { ...prev, y: prev.y + 1 }
      if (!collides(board, next)) return next
      return lockPiece(prev, board)
    })
  }, [board, gameOver, paused, lockPiece])

  useEffect(() => {
    tickRef.current = setInterval(drop, TICK_MS)
    return () => clearInterval(tickRef.current)
  }, [drop])

  const move = useCallback((dx: number, dy: number) => {
    if (gameOver || paused) return
    setPiece(prev => {
      const next = { ...prev, x: prev.x + dx, y: prev.y + dy }
      return collides(board, next) ? prev : next
    })
  }, [board, gameOver, paused])

  const rotatePiece = useCallback(() => {
    if (gameOver || paused) return
    setPiece(prev => {
      const newShape = rotate(prev.shape)
      const next = { ...prev, shape: newShape }
      if (!collides(board, next)) return next
      // wall kick attempts
      for (const kick of [-1, 1, -2, 2]) {
        const kicked = { ...next, x: next.x + kick }
        if (!collides(board, kicked)) return kicked
      }
      return prev
    })
  }, [board, gameOver, paused])

  const hardDrop = useCallback(() => {
    if (gameOver || paused) return
    setPiece(prev => {
      let p = { ...prev }
      while (!collides(board, { ...p, y: p.y + 1 })) p = { ...p, y: p.y + 1 }
      return lockPiece(p, board)
    })
  }, [board, gameOver, paused, lockPiece])

  const restart = useCallback(() => {
    setBoard(emptyBoard())
    setPiece(randomPiece())
    setScore(0)
    setLines(0)
    setGameOver(false)
    setPaused(false)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowLeft': move(-1, 0); break
        case 'ArrowRight': move(1, 0); break
        case 'ArrowDown': move(0, 1); break
        case 'ArrowUp': rotatePiece(); break
        case ' ': hardDrop(); break
        case 'p': case 'P': setPaused(v => !v); break
        case 'r': case 'R': if (gameOver) restart(); break
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [move, rotatePiece, hardDrop, restart, gameOver])

  // Render board with current piece
  const display = board.map(r => [...r])
  if (!gameOver) {
    for (let y = 0; y < piece.shape.length; y++)
      for (let x = 0; x < piece.shape[y].length; x++)
        if (piece.shape[y][x]) {
          const ny = piece.y + y, nx = piece.x + x
          if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS)
            display[ny][nx] = piece.color
        }
  }

  return (
    <div className="app">
      <h1>🧱 Tetris</h1>
      <div className="game-container">
        <div className="board">
          {display.map((row, y) => (
            <div key={y} className="row">
              {row.map((cell, x) => (
                <div key={x} className="cell" style={{ backgroundColor: COLORS[cell] }} />
              ))}
            </div>
          ))}
        </div>
        <div className="sidebar">
          <div className="info">
            <p>Score: <strong>{score}</strong></p>
            <p>Lines: <strong>{lines}</strong></p>
          </div>
          {gameOver && (
            <div className="overlay">
              <p>GAME OVER</p>
              <button onClick={restart}>Restart (R)</button>
            </div>
          )}
          {paused && <div className="overlay"><p>PAUSED</p></div>}
          <div className="keys">
            <h3>Controls</h3>
            <p>← → Move</p>
            <p>↑ Rotate</p>
            <p>↓ Soft drop</p>
            <p>Space Hard drop</p>
            <p>P Pause</p>
            <p>R Restart</p>
          </div>
        </div>
      </div>
    </div>
  )
}
