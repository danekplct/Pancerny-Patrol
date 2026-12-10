import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Tv, Volume2, VolumeX } from 'lucide-react';
import { retroAudio } from './audio/retroAudio';
import { GameCanvas, TouchInputState } from './game/GameCanvas';
import { GameState, HudSnapshot, PowerUpKind } from './game/types';

const HIGH_SCORE_STORAGE_KEY = 'pancerny_patrol_high_score_v1';

function readStoredHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredHighScore(score: number): void {
  try {
    localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function formatPowerUpLabel(kind: PowerUpKind | null): string {
  if (kind === 'rapid') return 'Szybki ogień';
  if (kind === 'triple') return 'Potrójne działo';
  if (kind === 'repair') return 'Naprawa';
  return '';
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [resetToken, setResetToken] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [scanlines, setScanlines] = useState<boolean>(true);
  const [highScore, setHighScore] = useState<number>(() => readStoredHighScore());
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    score: 0,
    highScore: readStoredHighScore(),
    hp: 3,
    maxHp: 3,
    wave: 1,
    planesDestroyed: 0,
    shotsFired: 0,
    shotsHit: 0,
    combo: 0,
    activePowerUp: null,
    powerUpTimeLeft: 0,
    barrelAngleDeg: 78,
  }));

  const touchInputRef = useRef<TouchInputState>({
    left: false,
    right: false,
    aimUp: false,
    aimDown: false,
    fire: false,
  });

  const handleStartGame = useCallback(() => {
    retroAudio.unlock();
    retroAudio.playMenuClick();
    setIsNewRecord(false);
    setResetToken((prev) => prev + 1);
    setGameState('PLAYING');
  }, []);

  const handleTogglePause = useCallback(() => {
    retroAudio.unlock();
    retroAudio.playMenuClick();
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      retroAudio.setMuted(next);
      if (!next) {
        retroAudio.unlock();
        retroAudio.playMenuClick();
      }
      return next;
    });
  }, []);

  const handleToggleScanlines = useCallback(() => {
    retroAudio.unlock();
    retroAudio.playMenuClick();
    setScanlines((prev) => !prev);
  }, []);

  const handleHudUpdate = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
    setHighScore((prev) => {
      if (snapshot.highScore > prev) {
        writeStoredHighScore(snapshot.highScore);
        return snapshot.highScore;
      }
      return prev;
    });
  }, []);

  const handleGameOver = useCallback(
    (finalStats: HudSnapshot) => {
      setHud(finalStats);
      setHighScore((prev) => {
        if (finalStats.score > prev) {
          setIsNewRecord(true);
          writeStoredHighScore(finalStats.score);
          return finalStats.score;
        }
        return prev;
      });
      setGameState('GAME_OVER');
    },
    []
  );

  // Allow starting from Title / Game Over via Enter or Space
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState === 'TITLE_MENU' || gameState === 'GAME_OVER') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handleStartGame]);

  const setTouchFlag = (key: keyof TouchInputState, active: boolean) => {
    if (active) retroAudio.unlock();
    touchInputRef.current[key] = active;
  };

  const accuracyPct =
    hud.shotsFired > 0
      ? Math.min(100, Math.round((hud.shotsHit / hud.shotsFired) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-[#0d1321] text-slate-100 flex flex-col items-center justify-between px-4 py-4 md:px-8 md:py-5">
      {/* Top Bar: Clean 3-zone arcade header */}
      <header className="w-full max-w-[1040px] flex items-center justify-between gap-6 pb-3 border-b border-slate-800">
        <span className="font-pixel text-xl md:text-2xl font-bold tracking-tight text-amber-400 whitespace-nowrap shrink-0">
          Pancerny Patrol
        </span>

        <div className="hidden sm:flex items-center gap-5 text-xs md:text-sm text-slate-300 font-mono-tabular">
          <span>
            Wynik: <strong className="text-white">{hud.score}</strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>
            Rekord: <strong className="text-amber-300">{highScore}</strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>
            Fala: <strong className="text-emerald-400">{hud.wave}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleScanlines}
            aria-pressed={scanlines}
            title="Przełącz efekt linii CRT"
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              scanlines
                ? 'bg-slate-800 border-slate-600 text-slate-100'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Tv className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CRT</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-pressed={muted}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-slate-900 border border-slate-800 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            )}
            <span>{muted ? 'Wyciszono' : 'Dźwięk'}</span>
          </button>

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              {gameState === 'PAUSED' ? (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{gameState === 'PAUSED' ? 'Wznów' : 'Pauza'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Arcade Cabinet Viewport */}
      <main className="w-full max-w-[min(1040px,calc((100vh-190px)*360/216))] flex-1 flex flex-col justify-center py-3 gap-3">
        {/* Compact Status Strip (non-overlapping HUD) */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-900/90 border border-slate-800 rounded-md text-xs md:text-sm">
          <div className="flex items-center gap-3">
            <span className="text-slate-400 font-medium">Pancerz:</span>
            <div className="flex items-center gap-1.5" aria-label={`Pancerz ${hud.hp} z ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }).map((_, idx) => {
                const filled = idx < hud.hp;
                return (
                  <span
                    key={idx}
                    className={`w-4 h-3 border ${
                      filled
                        ? 'bg-emerald-500 border-emerald-300'
                        : 'bg-slate-800 border-slate-700'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-mono-tabular text-slate-200">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          <div className="flex sm:hidden items-center gap-3 font-mono-tabular text-slate-200">
            <span>Wynik: <strong>{hud.score}</strong></span>
            <span className="text-slate-600">/</span>
            <span>Fala: <strong className="text-emerald-400">{hud.wave}</strong></span>
          </div>

          <div className="flex items-center gap-4 text-slate-300 font-mono-tabular">
            <span>
              Kąt lufy: <strong className="text-slate-100">{hud.barrelAngleDeg}°</strong>
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>
              Zestrzelenia: <strong className="text-slate-100">{hud.planesDestroyed}</strong>
            </span>
            {hud.activePowerUp && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold">
                  {formatPowerUpLabel(hud.activePowerUp)} ({Math.ceil(hud.powerUpTimeLeft)}s)
                </span>
              </>
            )}
          </div>
        </div>

        {/* Pixel-Art Game Stage */}
        <div className="relative w-full">
          <GameCanvas
            gameState={gameState}
            resetToken={resetToken}
            scanlines={scanlines}
            highScore={highScore}
            touchInputRef={touchInputRef}
            onHudUpdate={handleHudUpdate}
            onGameOver={handleGameOver}
            onTogglePause={handleTogglePause}
          />

          {/* TITLE MENU OVERLAY */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#090d16]/82 p-4">
              <div className="w-full max-w-md bg-slate-900/95 border border-slate-700 rounded-md p-6 text-center shadow-2xl">
                <h1 className="font-pixel text-3xl md:text-4xl font-bold text-amber-400 tracking-tight text-balance">
                  Pancerny Patrol
                </h1>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Steruj czołgiem na linii frontu, unikaj bomb i zestrzeliwuj kolejne fale wrogich samolotów.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-left text-xs md:text-sm border-y border-slate-800 py-4">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Jazda czołgiem</span>
                    <kbd className="font-mono-tabular px-2 py-0.5 bg-slate-800 border border-slate-700 rounded text-amber-300">
                      ← →
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Kąt działa</span>
                    <kbd className="font-mono-tabular px-2 py-0.5 bg-slate-800 border border-slate-700 rounded text-amber-300">
                      ↑ ↓
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Wystrzał</span>
                    <kbd className="font-mono-tabular px-2 py-0.5 bg-slate-800 border border-slate-700 rounded text-amber-300">
                      Spacja
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Pauza</span>
                    <kbd className="font-mono-tabular px-2 py-0.5 bg-slate-800 border border-slate-700 rounded text-amber-300">
                      P
                    </kbd>
                  </div>
                </div>

                <div className="mt-5 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={handleStartGame}
                    className="w-full sm:w-auto px-8 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel text-lg font-bold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    Rozpocznij grę
                  </button>
                  <span className="text-xs text-slate-400">
                    Naciśnij Spację lub Enter, aby wystartować
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* PAUSE OVERLAY */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#090d16]/75 p-4">
              <div className="w-full max-w-sm bg-slate-900/95 border border-slate-700 rounded-md p-6 text-center shadow-2xl">
                <h2 className="font-pixel text-2xl md:text-3xl font-bold text-amber-400">
                  Gra wstrzymana
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Fala {hud.wave} · Wynik {hud.score} pkt
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Wznów grę</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStartGame}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded-md border border-slate-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Od nowa</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME OVER OVERLAY */}
          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#090d16]/85 p-4">
              <div className="w-full max-w-md bg-slate-900/95 border border-slate-700 rounded-md p-6 text-center shadow-2xl">
                <h2 className="font-pixel text-3xl font-bold text-rose-400">
                  Koniec gry
                </h2>
                {isNewRecord && (
                  <p className="mt-1 text-sm font-semibold text-amber-300">
                    Nowy rekord punktowy!
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3 text-left text-sm border-y border-slate-800 py-4 font-mono-tabular">
                  <div>
                    <div className="text-xs text-slate-400 font-sans">Wynik końcowy</div>
                    <div className="text-xl font-bold text-white">{hud.score}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 font-sans">Najlepszy wynik</div>
                    <div className="text-xl font-bold text-amber-300">{highScore}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 font-sans">Zestrzelone samoloty</div>
                    <div className="text-base font-semibold text-slate-200">{hud.planesDestroyed}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 font-sans">Fala / Celność</div>
                    <div className="text-base font-semibold text-slate-200">
                      {hud.wave} / {accuracyPct}%
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={handleStartGame}
                    className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel text-lg font-bold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Zagraj ponownie</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Mobile / Touch Arcade Controls */}
        <div className="flex md:hidden items-center justify-between gap-2 pt-1 select-none">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => setTouchFlag('left', true)}
              onPointerUp={() => setTouchFlag('left', false)}
              onPointerLeave={() => setTouchFlag('left', false)}
              onPointerCancel={() => setTouchFlag('left', false)}
              className="min-w-[52px] min-h-[48px] px-4 py-3 bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-slate-700 rounded-md font-pixel text-lg font-bold"
              aria-label="Jedź w lewo"
            >
              ←
            </button>
            <button
              type="button"
              onPointerDown={() => setTouchFlag('right', true)}
              onPointerUp={() => setTouchFlag('right', false)}
              onPointerLeave={() => setTouchFlag('right', false)}
              onPointerCancel={() => setTouchFlag('right', false)}
              className="min-w-[52px] min-h-[48px] px-4 py-3 bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-slate-700 rounded-md font-pixel text-lg font-bold"
              aria-label="Jedź w prawo"
            >
              →
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => setTouchFlag('aimUp', true)}
              onPointerUp={() => setTouchFlag('aimUp', false)}
              onPointerLeave={() => setTouchFlag('aimUp', false)}
              onPointerCancel={() => setTouchFlag('aimUp', false)}
              className="min-w-[48px] min-h-[48px] px-3 py-3 bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-slate-700 rounded-md font-pixel text-base font-bold"
              aria-label="Podnieś lufę"
            >
              ↑
            </button>
            <button
              type="button"
              onPointerDown={() => setTouchFlag('aimDown', true)}
              onPointerUp={() => setTouchFlag('aimDown', false)}
              onPointerLeave={() => setTouchFlag('aimDown', false)}
              onPointerCancel={() => setTouchFlag('aimDown', false)}
              className="min-w-[48px] min-h-[48px] px-3 py-3 bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-slate-700 rounded-md font-pixel text-base font-bold"
              aria-label="Opuść lufę"
            >
              ↓
            </button>
            <button
              type="button"
              onPointerDown={() => setTouchFlag('fire', true)}
              onPointerUp={() => setTouchFlag('fire', false)}
              onPointerLeave={() => setTouchFlag('fire', false)}
              onPointerCancel={() => setTouchFlag('fire', false)}
              className="min-w-[84px] min-h-[48px] px-4 py-3 bg-amber-500 active:bg-amber-400 text-slate-950 rounded-md font-pixel text-base font-bold"
            >
              OGIEŃ
            </button>
          </div>
        </div>
      </main>

      {/* Clean Footer Reference Bar */}
      <footer className="w-full max-w-[1040px] pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>Strzałki ← →: Ruch czołgu</span>
          <span aria-hidden="true">·</span>
          <span>Strzałki ↑ ↓: Kąt działa</span>
          <span aria-hidden="true">·</span>
          <span>Spacja: Strzał</span>
          <span aria-hidden="true">·</span>
          <span>P: Pauza</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono-tabular">
          <span>Zwiadowca: 100 pkt</span>
          <span aria-hidden="true">·</span>
          <span>Myśliwiec: 180 pkt</span>
          <span aria-hidden="true">·</span>
          <span>Bombowiec: 300 pkt</span>
        </div>
      </footer>
    </div>
  );
}
