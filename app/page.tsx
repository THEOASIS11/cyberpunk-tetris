"use client";

import { useEffect, useRef, useState, useCallback } from "react";

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const TETROMINOES = {
  I: { shape: [[1,1,1,1]], color: "#00ffff" },
  O: { shape: [[1,1],[1,1]], color: "#ffff00" },
  T: { shape: [[0,1,0],[1,1,1]], color: "#ff00ff" },
  S: { shape: [[0,1,1],[1,1,0]], color: "#00ff41" },
  Z: { shape: [[1,1,0],[0,1,1]], color: "#ff0040" },
  J: { shape: [[1,0,0],[1,1,1]], color: "#0040ff" },
  L: { shape: [[0,0,1],[1,1,1]], color: "#ff8800" },
};

type TetrominoKey = keyof typeof TETROMINOES;

function randomTetromino(): TetrominoKey {
  const keys = Object.keys(TETROMINOES) as TetrominoKey[];
  return keys[Math.floor(Math.random() * keys.length)];
}

function rotate(shape: number[][]): number[][] {
  const rows = shape.length;
  const cols = shape[0].length;
  const rotated: number[][] = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      rotated[c][rows - 1 - r] = shape[r][c];
  return rotated;
}

type Board = (string | null)[][];

function emptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function isValid(board: Board, shape: number[][], pos: { x: number; y: number }): boolean {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = pos.x + c;
      const ny = pos.y + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
      if (ny >= 0 && board[ny][nx]) return false;
    }
  }
  return true;
}

function place(board: Board, shape: number[][], pos: { x: number; y: number }, color: string): Board {
  const newBoard = board.map(row => [...row]);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      if (shape[r][c] && pos.y + r >= 0)
        newBoard[pos.y + r][pos.x + c] = color;
  return newBoard;
}

function clearLines(board: Board): { board: Board; cleared: number } {
  const newBoard = board.filter(row => row.some(cell => !cell));
  const cleared = ROWS - newBoard.length;
  const emptyRows: Board = Array.from({ length: cleared }, () => Array(COLS).fill(null));
  return { board: [...emptyRows, ...newBoard], cleared };
}

const SCORES = [0, 100, 300, 500, 800];
const SPEEDS = [800, 700, 600, 500, 400, 300, 250, 200, 150, 100];

export default function TetrisGame() {
  const [board, setBoard] = useState<Board>(emptyBoard());
  const [current, setCurrent] = useState<TetrominoKey>(() => randomTetromino());
  const [next, setNext] = useState<TetrominoKey>(() => randomTetromino());
  const [pos, setPos] = useState({ x: 3, y: -2 });
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState(false);

  const boardRef = useRef(board);
  const currentRef = useRef(current);
  const posRef = useRef(pos);
  const pausedRef = useRef(paused);
  const gameOverRef = useRef(gameOver);

  boardRef.current = board;
  currentRef.current = current;
  posRef.current = pos;
  pausedRef.current = paused;
  gameOverRef.current = gameOver;

  const tetro = TETROMINOES[current];

  const spawnNext = useCallback((newBoard: Board, nextPiece: TetrominoKey) => {
    const upcoming = randomTetromino();
    const spawnPos = { x: 3, y: -2 };
    const shape = TETROMINOES[nextPiece].shape;
    if (!isValid(newBoard, shape, spawnPos) && !isValid(newBoard, shape, { x: 3, y: -1 })) {
      setGameOver(true);
      return;
    }
    setCurrent(nextPiece);
    setNext(upcoming);
    setPos(spawnPos);
  }, []);

  const lockPiece = useCallback(() => {
    const b = boardRef.current;
    const t = TETROMINOES[currentRef.current];
    const p = posRef.current;
    const newBoard = place(b, t.shape, p, t.color);
    const { board: cleared, cleared: count } = clearLines(newBoard);
    setBoard(cleared);
    if (count > 0) {
      setScore(s => s + SCORES[count]);
      setLines(l => {
        const newLines = l + count;
        setLevel(Math.floor(newLines / 10));
        return newLines;
      });
    }
    spawnNext(cleared, currentRef.current === next ? randomTetromino() : next as TetrominoKey);
  }, [next, spawnNext]);

  // Drop timer
  const dropRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleNextDrop = useCallback(() => {
    if (dropRef.current) clearTimeout(dropRef.current);
    dropRef.current = setTimeout(() => {
      if (pausedRef.current || gameOverRef.current) return;
      const p = posRef.current;
      const t = TETROMINOES[currentRef.current];
      const newPos = { x: p.x, y: p.y + 1 };
      if (isValid(boardRef.current, t.shape, newPos)) {
        setPos(newPos);
        scheduleNextDrop();
      } else {
        lockPiece();
      }
    }, SPEEDS[Math.min(level, SPEEDS.length - 1)]);
  }, [level, lockPiece]);

  useEffect(() => {
    if (started && !gameOver && !paused) {
      scheduleNextDrop();
    }
    return () => { if (dropRef.current) clearTimeout(dropRef.current); };
  }, [started, gameOver, paused, scheduleNextDrop]);

  const moveLeft = useCallback(() => {
    if (!started || paused || gameOver) return;
    const newPos = { x: posRef.current.x - 1, y: posRef.current.y };
    if (isValid(boardRef.current, TETROMINOES[currentRef.current].shape, newPos))
      setPos(newPos);
  }, [started, paused, gameOver]);

  const moveRight = useCallback(() => {
    if (!started || paused || gameOver) return;
    const newPos = { x: posRef.current.x + 1, y: posRef.current.y };
    if (isValid(boardRef.current, TETROMINOES[currentRef.current].shape, newPos))
      setPos(newPos);
  }, [started, paused, gameOver]);

  const moveDown = useCallback(() => {
    if (!started || paused || gameOver) return;
    const newPos = { x: posRef.current.x, y: posRef.current.y + 1 };
    if (isValid(boardRef.current, TETROMINOES[currentRef.current].shape, newPos)) {
      setPos(newPos);
      if (dropRef.current) clearTimeout(dropRef.current);
      scheduleNextDrop();
    } else {
      lockPiece();
    }
  }, [started, paused, gameOver, scheduleNextDrop, lockPiece]);

  const rotatePiece = useCallback(() => {
    if (!started || paused || gameOver) return;
    const rotated = rotate(TETROMINOES[currentRef.current].shape);
    const p = posRef.current;
    if (isValid(boardRef.current, rotated, p)) {
      TETROMINOES[currentRef.current] = { ...TETROMINOES[currentRef.current], shape: rotated };
      setPos({ ...p }); // trigger re-render
    } else if (isValid(boardRef.current, rotated, { x: p.x + 1, y: p.y })) {
      TETROMINOES[currentRef.current] = { ...TETROMINOES[currentRef.current], shape: rotated };
      setPos({ x: p.x + 1, y: p.y });
    } else if (isValid(boardRef.current, rotated, { x: p.x - 1, y: p.y })) {
      TETROMINOES[currentRef.current] = { ...TETROMINOES[currentRef.current], shape: rotated };
      setPos({ x: p.x - 1, y: p.y });
    }
  }, [started, paused, gameOver]);

  const hardDrop = useCallback(() => {
    if (!started || paused || gameOver) return;
    let p = posRef.current;
    const shape = TETROMINOES[currentRef.current].shape;
    while (isValid(boardRef.current, shape, { x: p.x, y: p.y + 1 })) {
      p = { x: p.x, y: p.y + 1 };
    }
    setPos(p);
    if (dropRef.current) clearTimeout(dropRef.current);
    setTimeout(() => lockPiece(), 0);
  }, [started, paused, gameOver, lockPiece]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft": e.preventDefault(); moveLeft(); break;
        case "ArrowRight": e.preventDefault(); moveRight(); break;
        case "ArrowDown": e.preventDefault(); moveDown(); break;
        case "ArrowUp": e.preventDefault(); rotatePiece(); break;
        case " ": e.preventDefault(); hardDrop(); break;
        case "p": case "P": setPaused(v => !v); break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [moveLeft, moveRight, moveDown, rotatePiece, hardDrop]);

  const restart = () => {
    const fresh = emptyBoard();
    // Reset tetromino shapes that may have been mutated by rotation
    Object.assign(TETROMINOES, {
      I: { shape: [[1,1,1,1]], color: "#00ffff" },
      O: { shape: [[1,1],[1,1]], color: "#ffff00" },
      T: { shape: [[0,1,0],[1,1,1]], color: "#ff00ff" },
      S: { shape: [[0,1,1],[1,1,0]], color: "#00ff41" },
      Z: { shape: [[1,1,0],[0,1,1]], color: "#ff0040" },
      J: { shape: [[1,0,0],[1,1,1]], color: "#0040ff" },
      L: { shape: [[0,0,1],[1,1,1]], color: "#ff8800" },
    });
    setBoard(fresh);
    const first = randomTetromino();
    const second = randomTetromino();
    setCurrent(first);
    setNext(second);
    setPos({ x: 3, y: -2 });
    setScore(0);
    setLines(0);
    setLevel(0);
    setGameOver(false);
    setPaused(false);
    setStarted(true);
  };

  // Ghost piece calculation
  const ghostPos = (() => {
    let p = pos;
    const shape = tetro.shape;
    while (isValid(board, shape, { x: p.x, y: p.y + 1 })) {
      p = { x: p.x, y: p.y + 1 };
    }
    return p;
  })();

  // Render board with current piece and ghost
  const renderBoard = () => {
    const display: (string | null)[][] = board.map(row => [...row]);

    // Ghost
    const shape = tetro.shape;
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c]) {
          const ny = ghostPos.y + r;
          const nx = ghostPos.x + c;
          if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS && !display[ny][nx])
            display[ny][nx] = "ghost";
        }

    // Current piece
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c]) {
          const ny = pos.y + r;
          const nx = pos.x + c;
          if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS)
            display[ny][nx] = tetro.color;
        }

    return display;
  };

  const displayBoard = renderBoard();

  const renderNextPiece = () => {
    const t = TETROMINOES[next];
    const size = 4;
    const grid: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
    const offsetR = Math.floor((size - t.shape.length) / 2);
    const offsetC = Math.floor((size - t.shape[0].length) / 2);
    t.shape.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell) grid[offsetR + r][offsetC + c] = t.color;
      })
    );
    return grid;
  };

  const nextGrid = renderNextPiece();

  return (
    <div style={{
      minHeight: "100vh",
      background: "#050510",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Courier New', monospace",
      backgroundImage: `
        repeating-linear-gradient(0deg, transparent, transparent 29px, rgba(0,255,255,0.03) 30px),
        repeating-linear-gradient(90deg, transparent, transparent 29px, rgba(0,255,255,0.03) 30px)
      `,
    }}>
      {/* Title */}
      <div style={{
        fontSize: "2.5rem",
        fontWeight: "bold",
        letterSpacing: "0.4em",
        marginBottom: "1.5rem",
        color: "#00ffff",
        textShadow: "0 0 10px #00ffff, 0 0 30px #00ffff, 0 0 60px #00ffff",
        textTransform: "uppercase",
      }}>
        TETRIS
      </div>

      <div style={{ display: "flex", gap: "1.5rem", alignItems: "flex-start" }}>
        {/* Board */}
        <div style={{ position: "relative" }}>
          <div style={{
            border: "2px solid #00ffff",
            boxShadow: "0 0 20px #00ffff, inset 0 0 20px rgba(0,255,255,0.05)",
            display: "grid",
            gridTemplateColumns: `repeat(${COLS}, ${BLOCK}px)`,
            gridTemplateRows: `repeat(${ROWS}, ${BLOCK}px)`,
            gap: "1px",
            background: "rgba(0,255,255,0.1)",
          }}>
            {displayBoard.map((row, r) =>
              row.map((cell, c) => (
                <div key={`${r}-${c}`} style={{
                  width: BLOCK,
                  height: BLOCK,
                  background: cell === "ghost"
                    ? "rgba(255,255,255,0.08)"
                    : cell
                      ? cell
                      : "rgba(0,0,20,0.8)",
                  boxShadow: cell && cell !== "ghost"
                    ? `0 0 8px ${cell}, inset 0 0 4px rgba(255,255,255,0.3)`
                    : "none",
                  border: cell === "ghost"
                    ? "1px solid rgba(255,255,255,0.15)"
                    : cell
                      ? `1px solid rgba(255,255,255,0.4)`
                      : "1px solid rgba(0,255,255,0.05)",
                  transition: "background 0.05s",
                }} />
              ))
            )}
          </div>

          {/* Overlay: Game Over */}
          {gameOver && (
            <div style={{
              position: "absolute", inset: 0,
              background: "rgba(0,0,10,0.85)",
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              gap: "1rem",
            }}>
              <div style={{ color: "#ff0040", fontSize: "2rem", fontWeight: "bold", textShadow: "0 0 20px #ff0040", letterSpacing: "0.2em" }}>
                GAME OVER
              </div>
              <div style={{ color: "#ff00ff", fontSize: "1rem" }}>SCORE: {score}</div>
              <button onClick={restart} style={btnStyle("#ff0040")}>RESTART</button>
            </div>
          )}

          {/* Overlay: Not started */}
          {!started && (
            <div style={{
              position: "absolute", inset: 0,
              background: "rgba(0,0,10,0.9)",
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              gap: "1.2rem",
            }}>
              <div style={{ color: "#00ffff", fontSize: "1.5rem", fontWeight: "bold", textShadow: "0 0 20px #00ffff", letterSpacing: "0.15em" }}>
                CYBER TETRIS
              </div>
              <div style={{ color: "#ff00ff", fontSize: "0.75rem", textAlign: "center", lineHeight: 1.8, opacity: 0.8 }}>
                ← → MOVE &nbsp;↑ ROTATE<br/>↓ SOFT DROP &nbsp;SPACE HARD DROP<br/>P PAUSE
              </div>
              <button onClick={restart} style={btnStyle("#00ffff")}>START GAME</button>
            </div>
          )}

          {/* Overlay: Paused */}
          {paused && !gameOver && started && (
            <div style={{
              position: "absolute", inset: 0,
              background: "rgba(0,0,10,0.85)",
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              gap: "1rem",
            }}>
              <div style={{ color: "#ffff00", fontSize: "2rem", fontWeight: "bold", textShadow: "0 0 20px #ffff00", letterSpacing: "0.2em" }}>
                PAUSED
              </div>
              <button onClick={() => setPaused(false)} style={btnStyle("#ffff00")}>RESUME</button>
            </div>
          )}
        </div>

        {/* Side panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem", minWidth: "130px" }}>
          {/* Next piece */}
          <Panel label="NEXT" color="#ff00ff">
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 20px)",
              gridTemplateRows: "repeat(4, 20px)",
              gap: "1px",
            }}>
              {nextGrid.map((row, r) =>
                row.map((cell, c) => (
                  <div key={`n-${r}-${c}`} style={{
                    width: 20, height: 20,
                    background: cell ? cell : "rgba(0,0,20,0.6)",
                    boxShadow: cell ? `0 0 6px ${cell}` : "none",
                    border: cell ? "1px solid rgba(255,255,255,0.4)" : "1px solid rgba(255,255,255,0.05)",
                  }} />
                ))
              )}
            </div>
          </Panel>

          {/* Score */}
          <Panel label="SCORE" color="#00ffff">
            <div style={{ color: "#fff", fontSize: "1.2rem", fontWeight: "bold", textShadow: "0 0 10px #00ffff" }}>
              {score.toString().padStart(6, "0")}
            </div>
          </Panel>

          <Panel label="LINES" color="#00ff41">
            <div style={{ color: "#fff", fontSize: "1.2rem", fontWeight: "bold", textShadow: "0 0 10px #00ff41" }}>
              {lines.toString().padStart(4, "0")}
            </div>
          </Panel>

          <Panel label="LEVEL" color="#ff8800">
            <div style={{ color: "#fff", fontSize: "1.2rem", fontWeight: "bold", textShadow: "0 0 10px #ff8800" }}>
              {level.toString().padStart(2, "0")}
            </div>
          </Panel>

          {started && !gameOver && (
            <button onClick={() => setPaused(v => !v)} style={btnStyle(paused ? "#ffff00" : "#ff00ff")}>
              {paused ? "RESUME" : "PAUSE"}
            </button>
          )}
          {started && (
            <button onClick={restart} style={btnStyle("#ff0040")}>RESTART</button>
          )}

          {/* Controls hint */}
          <div style={{ color: "rgba(0,255,255,0.4)", fontSize: "0.6rem", lineHeight: 2, letterSpacing: "0.05em" }}>
            ← → MOVE<br/>↑ ROTATE<br/>↓ SOFT DROP<br/>SPC HARD DROP<br/>P PAUSE
          </div>
        </div>
      </div>
    </div>
  );
}

function Panel({ label, color, children }: { label: string; color: string; children: React.ReactNode }) {
  return (
    <div style={{
      border: `1px solid ${color}`,
      boxShadow: `0 0 10px ${color}40`,
      padding: "0.6rem",
      background: "rgba(0,0,20,0.7)",
    }}>
      <div style={{ color, fontSize: "0.65rem", letterSpacing: "0.15em", marginBottom: "0.4rem", textShadow: `0 0 8px ${color}` }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function btnStyle(color: string): React.CSSProperties {
  return {
    background: "transparent",
    border: `2px solid ${color}`,
    color,
    padding: "0.5rem 1rem",
    fontSize: "0.75rem",
    letterSpacing: "0.15em",
    cursor: "pointer",
    fontFamily: "'Courier New', monospace",
    fontWeight: "bold",
    textShadow: `0 0 8px ${color}`,
    boxShadow: `0 0 10px ${color}40`,
    transition: "all 0.2s",
  };
}
