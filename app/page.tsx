"use client";

import { useEffect, useRef, useState, useCallback } from "react";

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// Mughal jewel palette
const TETROMINOES = {
  I: { shape: [[1,1,1,1]], color: "#1CBEE0" },   // Turquoise
  O: { shape: [[1,1],[1,1]], color: "#D4AF37" },   // Gold
  T: { shape: [[0,1,0],[1,1,1]], color: "#9B59B6" }, // Amethyst
  S: { shape: [[0,1,1],[1,1,0]], color: "#27AE60" }, // Emerald
  Z: { shape: [[1,1,0],[0,1,1]], color: "#C0392B" }, // Ruby
  J: { shape: [[1,0,0],[1,1,1]], color: "#2980B9" }, // Sapphire
  L: { shape: [[0,0,1],[1,1,1]], color: "#E07B39" }, // Saffron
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

// Line clear scores (multiplied by level+1)
const LINE_SCORES = [0, 100, 300, 500, 800];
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
  const [scoreFlash, setScoreFlash] = useState(false);

  const boardRef = useRef(board);
  const currentRef = useRef(current);
  const posRef = useRef(pos);
  const pausedRef = useRef(paused);
  const gameOverRef = useRef(gameOver);
  const levelRef = useRef(level);

  boardRef.current = board;
  currentRef.current = current;
  posRef.current = pos;
  pausedRef.current = paused;
  gameOverRef.current = gameOver;
  levelRef.current = level;

  const tetro = TETROMINOES[current];

  const addScore = useCallback((pts: number) => {
    setScore(s => s + pts);
    setScoreFlash(true);
    setTimeout(() => setScoreFlash(false), 400);
  }, []);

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
      const pts = LINE_SCORES[count] * (levelRef.current + 1);
      setScore(s => s + pts);
      setScoreFlash(true);
      setTimeout(() => setScoreFlash(false), 400);
      setLines(l => {
        const newLines = l + count;
        setLevel(Math.floor(newLines / 10));
        return newLines;
      });
    }
    spawnNext(cleared, next as TetrominoKey);
  }, [next, spawnNext]);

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
      // 1 pt per soft drop row
      setScore(s => s + 1);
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
      setPos({ ...p });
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
    let dropped = 0;
    while (isValid(boardRef.current, shape, { x: p.x, y: p.y + 1 })) {
      p = { x: p.x, y: p.y + 1 };
      dropped++;
    }
    setPos(p);
    // 2 pts per hard drop row
    if (dropped > 0) setScore(s => s + dropped * 2);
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
    Object.assign(TETROMINOES, {
      I: { shape: [[1,1,1,1]], color: "#1CBEE0" },
      O: { shape: [[1,1],[1,1]], color: "#D4AF37" },
      T: { shape: [[0,1,0],[1,1,1]], color: "#9B59B6" },
      S: { shape: [[0,1,1],[1,1,0]], color: "#27AE60" },
      Z: { shape: [[1,1,0],[0,1,1]], color: "#C0392B" },
      J: { shape: [[1,0,0],[1,1,1]], color: "#2980B9" },
      L: { shape: [[0,0,1],[1,1,1]], color: "#E07B39" },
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

  const ghostPos = (() => {
    let p = pos;
    const shape = tetro.shape;
    while (isValid(board, shape, { x: p.x, y: p.y + 1 })) {
      p = { x: p.x, y: p.y + 1 };
    }
    return p;
  })();

  const renderBoard = () => {
    const display: (string | null)[][] = board.map(row => [...row]);
    const shape = tetro.shape;

    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c]) {
          const ny = ghostPos.y + r;
          const nx = ghostPos.x + c;
          if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS && !display[ny][nx])
            display[ny][nx] = "ghost";
        }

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

  // Mughal color constants
  const GOLD = "#D4AF37";
  const GOLD_DIM = "#8B6914";
  const MAROON = "#6B1A2A";
  const IVORY = "#F5E6B0";
  const BG = "#07050F";

  return (
    <div style={{
      minHeight: "100vh",
      background: BG,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif",
      backgroundImage: `
        radial-gradient(ellipse at 50% 0%, rgba(139,105,20,0.12) 0%, transparent 60%),
        repeating-linear-gradient(45deg, transparent, transparent 34px, rgba(139,105,20,0.04) 35px, rgba(139,105,20,0.04) 36px),
        repeating-linear-gradient(-45deg, transparent, transparent 34px, rgba(139,105,20,0.04) 35px, rgba(139,105,20,0.04) 36px)
      `,
    }}>
      {/* Ornamental Header */}
      <div style={{ textAlign: "center", marginBottom: "1.2rem" }}>
        <div style={{ color: GOLD, fontSize: "0.7rem", letterSpacing: "0.5em", opacity: 0.7, marginBottom: "0.3rem" }}>
          ◆ ◇ ◆ ◇ ◆ ◇ ◆ ◇ ◆ ◇ ◆
        </div>
        <div style={{
          fontSize: "2.4rem",
          fontWeight: "bold",
          letterSpacing: "0.35em",
          color: GOLD,
          textShadow: `0 0 15px rgba(212,175,55,0.6), 0 0 40px rgba(212,175,55,0.3), 0 2px 4px rgba(0,0,0,0.8)`,
          textTransform: "uppercase",
        }}>
          ✦ Tetris ✦
        </div>
        <div style={{ color: GOLD, fontSize: "0.65rem", letterSpacing: "0.4em", opacity: 0.6, marginTop: "0.3rem" }}>
          ◆ ◇ ◆ ◇ ◆ ◇ ◆ ◇ ◆ ◇ ◆
        </div>
      </div>

      <div style={{ display: "flex", gap: "1.5rem", alignItems: "flex-start" }}>
        {/* Board */}
        <div style={{ position: "relative" }}>
          {/* Arch decoration above board */}
          <div style={{
            width: COLS * (BLOCK + 1) + 2,
            height: "18px",
            background: `linear-gradient(to bottom, rgba(139,105,20,0.4), transparent)`,
            border: `1px solid ${GOLD_DIM}`,
            borderBottom: "none",
            borderRadius: "50% 50% 0 0 / 100% 100% 0 0",
            marginBottom: "-1px",
          }} />

          <div style={{
            border: `2px solid ${GOLD_DIM}`,
            boxShadow: `0 0 25px rgba(212,175,55,0.2), inset 0 0 30px rgba(139,105,20,0.08)`,
            display: "grid",
            gridTemplateColumns: `repeat(${COLS}, ${BLOCK}px)`,
            gridTemplateRows: `repeat(${ROWS}, ${BLOCK}px)`,
            gap: "1px",
            background: `rgba(139,105,20,0.15)`,
          }}>
            {displayBoard.map((row, r) =>
              row.map((cell, c) => (
                <div key={`${r}-${c}`} style={{
                  width: BLOCK,
                  height: BLOCK,
                  background: cell === "ghost"
                    ? "rgba(212,175,55,0.08)"
                    : cell
                      ? `${cell}`
                      : "rgba(5,3,15,0.85)",
                  boxShadow: cell && cell !== "ghost"
                    ? `0 0 6px ${cell}88, inset 0 1px 2px rgba(255,255,255,0.25), inset 0 -1px 2px rgba(0,0,0,0.4)`
                    : "none",
                  border: cell === "ghost"
                    ? `1px solid rgba(212,175,55,0.2)`
                    : cell
                      ? `1px solid rgba(255,255,255,0.25)`
                      : `1px solid rgba(139,105,20,0.06)`,
                  transition: "background 0.05s",
                  position: "relative",
                }}>
                  {cell && cell !== "ghost" && (
                    <div style={{
                      position: "absolute",
                      top: "2px", left: "2px", right: "2px", height: "35%",
                      background: "rgba(255,255,255,0.15)",
                      borderRadius: "1px",
                    }} />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Bottom arch decoration */}
          <div style={{
            width: COLS * (BLOCK + 1) + 2,
            height: "12px",
            background: `linear-gradient(to top, rgba(139,105,20,0.4), transparent)`,
            border: `1px solid ${GOLD_DIM}`,
            borderTop: "none",
            marginTop: "-1px",
          }} />

          {/* Game Over overlay */}
          {gameOver && (
            <div style={{
              position: "absolute", inset: 0,
              background: "rgba(7,5,15,0.92)",
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              gap: "1rem",
            }}>
              <div style={{ color: "#C0392B", fontSize: "0.6rem", letterSpacing: "0.5em", opacity: 0.8 }}>◆ ◇ ◆ ◇ ◆</div>
              <div style={{ color: "#C0392B", fontSize: "2rem", fontWeight: "bold", textShadow: "0 0 20px #C0392B80", letterSpacing: "0.2em" }}>
                GAME OVER
              </div>
              <div style={{ color: IVORY, fontSize: "0.85rem", opacity: 0.8 }}>Final Score</div>
              <div style={{ color: GOLD, fontSize: "1.8rem", fontWeight: "bold", textShadow: `0 0 15px ${GOLD}80` }}>
                {score.toLocaleString()}
              </div>
              <div style={{ color: "#C0392B", fontSize: "0.6rem", letterSpacing: "0.5em", opacity: 0.8 }}>◆ ◇ ◆ ◇ ◆</div>
              <button onClick={restart} style={btnStyle("#C0392B")}>⟳ PLAY AGAIN</button>
            </div>
          )}

          {/* Start overlay */}
          {!started && (
            <div style={{
              position: "absolute", inset: 0,
              background: "rgba(7,5,15,0.95)",
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              gap: "1rem",
            }}>
              <div style={{ color: GOLD, fontSize: "0.65rem", letterSpacing: "0.4em", opacity: 0.7 }}>◆ ◇ ◆ ◇ ◆ ◇ ◆</div>
              <div style={{ color: GOLD, fontSize: "1.5rem", fontWeight: "bold", textShadow: `0 0 20px ${GOLD}80`, letterSpacing: "0.1em" }}>
                MUGHAL TETRIS
              </div>
              <div style={{ color: IVORY, fontSize: "0.65rem", textAlign: "center", lineHeight: 2.2, opacity: 0.7, letterSpacing: "0.1em" }}>
                ← → MOVE &nbsp;&nbsp; ↑ ROTATE<br/>
                ↓ SOFT DROP &nbsp;&nbsp; SPACE HARD DROP<br/>
                P PAUSE
              </div>
              <div style={{ color: GOLD, fontSize: "0.65rem", letterSpacing: "0.4em", opacity: 0.7 }}>◆ ◇ ◆ ◇ ◆ ◇ ◆</div>
              <button onClick={restart} style={btnStyle(GOLD)}>✦ BEGIN ✦</button>
            </div>
          )}

          {/* Paused overlay */}
          {paused && !gameOver && started && (
            <div style={{
              position: "absolute", inset: 0,
              background: "rgba(7,5,15,0.9)",
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              gap: "1rem",
            }}>
              <div style={{ color: GOLD, fontSize: "0.6rem", letterSpacing: "0.5em", opacity: 0.7 }}>◆ ◇ ◆ ◇ ◆</div>
              <div style={{ color: GOLD, fontSize: "2rem", fontWeight: "bold", textShadow: `0 0 20px ${GOLD}80`, letterSpacing: "0.25em" }}>
                PAUSED
              </div>
              <div style={{ color: GOLD, fontSize: "0.6rem", letterSpacing: "0.5em", opacity: 0.7 }}>◆ ◇ ◆ ◇ ◆</div>
              <button onClick={() => setPaused(false)} style={btnStyle(GOLD)}>✦ RESUME ✦</button>
            </div>
          )}
        </div>

        {/* Side panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem", minWidth: "140px" }}>
          {/* Next piece */}
          <MughalPanel label="NEXT" gold={GOLD} goldDim={GOLD_DIM}>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 22px)",
              gridTemplateRows: "repeat(4, 22px)",
              gap: "1px",
            }}>
              {nextGrid.map((row, r) =>
                row.map((cell, c) => (
                  <div key={`n-${r}-${c}`} style={{
                    width: 22, height: 22,
                    background: cell ? cell : "rgba(5,3,15,0.7)",
                    boxShadow: cell ? `0 0 5px ${cell}88, inset 0 1px 1px rgba(255,255,255,0.2)` : "none",
                    border: cell ? "1px solid rgba(255,255,255,0.2)" : `1px solid rgba(139,105,20,0.08)`,
                  }} />
                ))
              )}
            </div>
          </MughalPanel>

          {/* Score */}
          <MughalPanel label="SCORE" gold={GOLD} goldDim={GOLD_DIM}>
            <div style={{
              color: scoreFlash ? "#FFFFFF" : IVORY,
              fontSize: "1.3rem",
              fontWeight: "bold",
              textShadow: scoreFlash
                ? `0 0 20px ${GOLD}, 0 0 40px ${GOLD}`
                : `0 0 8px ${GOLD}80`,
              transition: "all 0.15s",
              letterSpacing: "0.05em",
            }}>
              {score.toLocaleString()}
            </div>
          </MughalPanel>

          {/* Lines */}
          <MughalPanel label="LINES" gold={GOLD} goldDim={GOLD_DIM}>
            <div style={{ color: IVORY, fontSize: "1.2rem", fontWeight: "bold", textShadow: `0 0 8px ${GOLD}60` }}>
              {lines.toString().padStart(4, "0")}
            </div>
          </MughalPanel>

          {/* Level */}
          <MughalPanel label="LEVEL" gold={GOLD} goldDim={GOLD_DIM}>
            <div style={{ color: IVORY, fontSize: "1.2rem", fontWeight: "bold", textShadow: `0 0 8px ${GOLD}60` }}>
              {level.toString().padStart(2, "0")}
            </div>
          </MughalPanel>

          {/* Divider */}
          <div style={{ color: GOLD_DIM, fontSize: "0.55rem", textAlign: "center", letterSpacing: "0.3em", opacity: 0.6 }}>
            ◆ ◇ ◆ ◇ ◆
          </div>

          {started && !gameOver && (
            <button onClick={() => setPaused(v => !v)} style={btnStyle(GOLD)}>
              {paused ? "▶ RESUME" : "⏸ PAUSE"}
            </button>
          )}
          {started && (
            <button onClick={restart} style={btnStyle(MAROON)}>⟳ RESTART</button>
          )}

          {/* Controls */}
          <div style={{
            color: `${GOLD}55`,
            fontSize: "0.58rem",
            lineHeight: 2,
            letterSpacing: "0.08em",
            marginTop: "0.5rem",
            borderTop: `1px solid ${GOLD_DIM}40`,
            paddingTop: "0.6rem",
          }}>
            ← → &nbsp;MOVE<br/>
            ↑ &nbsp;&nbsp;&nbsp;&nbsp;ROTATE<br/>
            ↓ &nbsp;&nbsp;&nbsp;&nbsp;SOFT DROP<br/>
            SPC &nbsp;HARD DROP<br/>
            P &nbsp;&nbsp;&nbsp;&nbsp;PAUSE
          </div>
        </div>
      </div>

      {/* Footer ornament */}
      <div style={{ color: GOLD, fontSize: "0.6rem", letterSpacing: "0.5em", opacity: 0.4, marginTop: "1.2rem" }}>
        ◆ ◇ ◆ ◇ ◆ ◇ ◆ ◇ ◆ ◇ ◆
      </div>
    </div>
  );
}

function MughalPanel({ label, gold, goldDim, children }: {
  label: string;
  gold: string;
  goldDim: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{
      border: `1px solid ${goldDim}`,
      boxShadow: `0 0 12px rgba(139,105,20,0.15), inset 0 0 8px rgba(139,105,20,0.05)`,
      padding: "0.6rem 0.7rem",
      background: "rgba(10,7,25,0.85)",
      position: "relative",
    }}>
      {/* Corner accents */}
      <div style={{ position: "absolute", top: -1, left: -1, width: 6, height: 6, borderTop: `2px solid ${gold}`, borderLeft: `2px solid ${gold}` }} />
      <div style={{ position: "absolute", top: -1, right: -1, width: 6, height: 6, borderTop: `2px solid ${gold}`, borderRight: `2px solid ${gold}` }} />
      <div style={{ position: "absolute", bottom: -1, left: -1, width: 6, height: 6, borderBottom: `2px solid ${gold}`, borderLeft: `2px solid ${gold}` }} />
      <div style={{ position: "absolute", bottom: -1, right: -1, width: 6, height: 6, borderBottom: `2px solid ${gold}`, borderRight: `2px solid ${gold}` }} />

      <div style={{
        color: gold,
        fontSize: "0.6rem",
        letterSpacing: "0.25em",
        marginBottom: "0.4rem",
        textShadow: `0 0 6px ${gold}80`,
        opacity: 0.9,
      }}>
        ✦ {label}
      </div>
      {children}
    </div>
  );
}

function btnStyle(color: string): React.CSSProperties {
  return {
    background: `rgba(0,0,0,0.5)`,
    border: `1px solid ${color}`,
    color,
    padding: "0.5rem 1rem",
    fontSize: "0.72rem",
    letterSpacing: "0.15em",
    cursor: "pointer",
    fontFamily: "'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif",
    fontWeight: "bold",
    textShadow: `0 0 8px ${color}80`,
    boxShadow: `0 0 10px ${color}30`,
    transition: "all 0.2s",
    width: "100%",
  };
}
