import { Canvas, useFrame } from "@react-three/fiber";
import { Clone, Environment, PerspectiveCamera, Stars, useGLTF } from "@react-three/drei";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

const DEPTH_LANES = [-1.7, 0, 1.7];
const PLAYER_X = -11.5;
const GROUND_Y = 1.2;
const PLAYER_W = 1.2;
const PLAYER_H = 2.25;
const JUMP_VELOCITY = 13.2;
const GRAVITY = 34;

function useRunnerAudio() {
  const ctxRef = useRef(null);
  const gainRef = useRef(null);
  const beatRef = useRef(null);
  const stepRef = useRef(0);
  const [enabled, setEnabled] = useState(false);

  const ensure = useCallback(() => {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.value = 0.22;
      gain.connect(ctx.destination);
      ctxRef.current = ctx;
      gainRef.current = gain;
    }
    if (ctxRef.current.state === "suspended") ctxRef.current.resume();
  }, []);

  const pulse = useCallback((freq, duration, type, volume) => {
    if (!ctxRef.current || !gainRef.current) return;
    const t = ctxRef.current.currentTime;
    const osc = ctxRef.current.createOscillator();
    const env = ctxRef.current.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(volume, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env);
    env.connect(gainRef.current);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }, []);

  const start = useCallback(() => {
    ensure();
    if (beatRef.current) return;
    const notes = [130.81, 155.56, 174.61, 196.0, 233.08];
    beatRef.current = window.setInterval(() => {
      const step = stepRef.current % 16;
      const note = notes[step % notes.length];
      pulse(note, 0.11, "sawtooth", step % 4 === 0 ? 0.12 : 0.065);
      if (step % 8 === 4) pulse(note * 2, 0.07, "square", 0.038);
      stepRef.current += 1;
    }, 140);
    setEnabled(true);
  }, [ensure, pulse]);

  const stop = useCallback(() => {
    if (beatRef.current) {
      clearInterval(beatRef.current);
      beatRef.current = null;
    }
    setEnabled(false);
  }, []);

  const playSfx = useCallback(
    (kind) => {
      ensure();
      if (!enabled) return;
      if (kind === "jump") pulse(420, 0.09, "triangle", 0.085);
      if (kind === "slide") pulse(170, 0.11, "square", 0.075);
      if (kind === "pickup") pulse(660, 0.08, "sine", 0.11);
      if (kind === "hit") pulse(110, 0.24, "sawtooth", 0.12);
      if (kind === "lane") pulse(250, 0.04, "triangle", 0.06);
    },
    [enabled, ensure, pulse],
  );

  useEffect(() => () => stop(), [stop]);

  return { enabled, start, stop, playSfx };
}

function RunnerWorld({ command, restartSeed, onHudUpdate, onGameOver, onSfx }) {
  const PATTERNS = [
    { obstacle: "low", lane: 1, pickup: "high", pickupLane: 1 },
    { obstacle: "high", lane: 1, pickup: "ground", pickupLane: 2 },
    { obstacle: "low", lane: 2, pickup: "high", pickupLane: 2 },
    { obstacle: "high", lane: 0, pickup: "ground", pickupLane: 0 },
    { obstacle: "low", lane: 0, pickup: "high", pickupLane: 0 },
    { obstacle: "low", lane: 1, pickup: "ground", pickupLane: 2 },
    { obstacle: "high", lane: 2, pickup: "high", pickupLane: 1 },
    { obstacle: "low", lane: 2, pickup: "ground", pickupLane: 0 },
  ];

  const playerModel = useGLTF("/assets/runner/runner_player.glb");
  const blockModel = useGLTF("/assets/runner/runner_obstacle_block.glb");
  const droneModel = useGLTF("/assets/runner/runner_obstacle_drone.glb");
  const pickupModel = useGLTF("/assets/runner/runner_pickup.glb");

  const worldRef = useRef({
    laneIndex: 1,
    playerY: GROUND_Y,
    yVelocity: 0,
    slideClock: 0,
    speed: 24,
    score: 0,
    streak: 0,
    bestStreak: 0,
    distance: 0,
    flow: 0,
    spawnClock: 0,
    id: 0,
    beatIndex: 0,
    obstacles: [],
    pickups: [],
    skylineOffset: 0,
    gameOver: false,
  });

  const cmdRef = useRef(0);
  const syncRef = useRef(0);
  const [viewState, setViewState] = useState({
    playerY: GROUND_Y,
    playerZ: DEPTH_LANES[1],
    sliding: false,
    speed: 24,
    skylineOffset: 0,
    obstacles: [],
    pickups: [],
    runPhase: 0,
  });

  const resetWorld = useCallback(() => {
    worldRef.current = {
      laneIndex: 1,
      playerY: GROUND_Y,
      yVelocity: 0,
      slideClock: 0,
      speed: 24,
      score: 0,
      streak: 0,
      bestStreak: 0,
      distance: 0,
      flow: 0,
      spawnClock: 0,
      id: 0,
      beatIndex: 0,
      obstacles: [],
      pickups: [],
      skylineOffset: 0,
      gameOver: false,
    };
    onHudUpdate({
      score: 0,
      distance: 0,
      speed: 24,
      streak: 0,
      bestStreak: 0,
      flow: 0,
      gameOver: false,
    });
  }, [onHudUpdate]);

  useEffect(() => {
    resetWorld();
  }, [resetWorld, restartSeed]);

  useFrame((state, delta) => {
    const world = worldRef.current;

    if (command?.seq && command.seq !== cmdRef.current && !world.gameOver) {
      cmdRef.current = command.seq;
      if (command.type === "left") {
        world.laneIndex = Math.max(0, world.laneIndex - 1);
        onSfx("lane");
      }
      if (command.type === "right") {
        world.laneIndex = Math.min(DEPTH_LANES.length - 1, world.laneIndex + 1);
        onSfx("lane");
      }
      if (command.type === "jump" && world.playerY <= GROUND_Y + 0.04) {
        world.yVelocity = JUMP_VELOCITY;
        onSfx("jump");
      }
      if (command.type === "slide" && world.playerY <= GROUND_Y + 0.04) {
        world.slideClock = 0.6;
        onSfx("slide");
      }
    }

    if (world.gameOver) return;

    world.speed = Math.min(56, world.speed + delta * 0.52);
    world.distance += world.speed * delta;
    world.skylineOffset += world.speed * delta;
    world.flow = Math.max(0, Math.min(100, world.flow - delta * 6));

    world.yVelocity -= GRAVITY * delta;
    world.playerY = Math.max(GROUND_Y, world.playerY + world.yVelocity * delta);
    if (world.playerY === GROUND_Y) world.yVelocity = 0;
    world.slideClock = Math.max(0, world.slideClock - delta);

    world.spawnClock += delta;
    const obstacleInterval = Math.max(0.42, 0.94 - world.speed * 0.008);
    if (world.spawnClock >= obstacleInterval) {
      world.spawnClock = 0;
      const pattern = PATTERNS[world.beatIndex % PATTERNS.length];
      world.beatIndex += 1;

      world.id += 1;
      world.obstacles.push({
        id: world.id,
        x: 58,
        y: pattern.obstacle === "high" ? 3.8 : 1.7,
        z: DEPTH_LANES[pattern.lane],
        w: pattern.obstacle === "high" ? 1.6 : 1.8,
        h: pattern.obstacle === "high" ? 1.5 : 2.8,
        d: 1.6,
        type: pattern.obstacle === "high" ? "drone" : "block",
      });

      world.id += 1;
      world.pickups.push({
        id: world.id,
        x: 63,
        y: pattern.pickup === "high" ? 4.2 : 2.2,
        z: DEPTH_LANES[pattern.pickupLane],
        r: 0.36,
      });
    }

    const playerZ = DEPTH_LANES[world.laneIndex];
    const playerH = world.slideClock > 0 ? 1.2 : PLAYER_H;
    const playerYCenter = world.slideClock > 0 ? GROUND_Y + 0.45 : world.playerY + playerH / 2;

    world.obstacles = world.obstacles.filter((obs) => {
      obs.x -= world.speed * delta;

      const xHit = Math.abs(obs.x - PLAYER_X) < obs.w / 2 + PLAYER_W / 2;
      const yHit = Math.abs(obs.y - playerYCenter) < obs.h / 2 + playerH / 2;
      const zHit = Math.abs(obs.z - playerZ) < obs.d / 2 + 0.72;

      if (xHit && yHit && zHit) {
        world.gameOver = true;
        onSfx("hit");
        onGameOver({
          score: world.score,
          distance: Math.floor(world.distance),
          bestStreak: world.bestStreak,
          speed: world.speed,
        });
        return false;
      }
      return obs.x > PLAYER_X - 10;
    });

    world.pickups = world.pickups.filter((token) => {
      token.x -= world.speed * delta;
      const xHit = Math.abs(token.x - PLAYER_X) < token.r + PLAYER_W / 2;
      const yHit = Math.abs(token.y - playerYCenter) < token.r + playerH / 2;
      const zHit = Math.abs(token.z - playerZ) < token.r + 0.72;
      if (xHit && yHit && zHit) {
        world.streak += 1;
        world.bestStreak = Math.max(world.bestStreak, world.streak);
        world.flow = Math.min(100, world.flow + 9.5);
        world.score += 12 + Math.floor(world.streak * 1.7);
        onSfx("pickup");
        return false;
      }
      if (token.x < PLAYER_X - 2.4) {
        world.streak = 0;
        world.flow = Math.max(0, world.flow - 10);
        return false;
      }
      return true;
    });

    const cam = state.camera;
    cam.position.x += (2 - cam.position.x) * 0.08;
    cam.position.y += (7.4 + Math.sin(world.distance * 0.07) * 0.18 - cam.position.y) * 0.08;
    cam.position.z += (18 + playerZ * 0.65 - cam.position.z) * 0.12;
    cam.lookAt(PLAYER_X + 5, 2.6, playerZ * 0.7);

    syncRef.current += delta;
    if (syncRef.current >= 0.08) {
      syncRef.current = 0;
      onHudUpdate({
        score: world.score,
        distance: Math.floor(world.distance),
        speed: world.speed,
        streak: world.streak,
        bestStreak: world.bestStreak,
        flow: world.flow,
        gameOver: false,
      });
      setViewState({
        playerY: world.playerY,
        playerZ,
        sliding: world.slideClock > 0,
        speed: world.speed,
        skylineOffset: world.skylineOffset,
        obstacles: world.obstacles.map((o) => ({ ...o })),
        pickups: world.pickups.map((p) => ({ ...p })),
        runPhase: world.distance * 0.45,
      });
    }
  });

  const skylineShiftNear = (viewState.skylineOffset * 0.45) % 16;
  const skylineShiftFar = (viewState.skylineOffset * 0.22) % 18;

  return (
    <>
      <PerspectiveCamera makeDefault fov={46} position={[2, 7.4, 18]} />
      <color attach="background" args={["#07122a"]} />
      <fog attach="fog" args={["#07122a", 28, 130]} />
      <ambientLight intensity={0.86} />
      <directionalLight position={[12, 16, 10]} intensity={2.2} color="#7fe9ff" />
      <directionalLight position={[-8, 8, -4]} intensity={1.2} color="#ff7ea2" />
      <Environment preset="sunset" />
      <Stars radius={180} depth={70} count={2500} factor={3.8} fade speed={0.85} />

      <mesh position={[32, 19, -20]}>
        <circleGeometry args={[9.8, 64]} />
        <meshBasicMaterial color="#ff5da5" transparent opacity={0.42} />
      </mesh>

      <mesh position={[6, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[170, 24]} />
        <meshStandardMaterial color="#112449" metalness={0.45} roughness={0.3} emissive="#081b34" emissiveIntensity={0.7} />
      </mesh>

      {[-3.4, -1.7, 0, 1.7, 3.4].map((z) => (
        <mesh key={`roadline-${z}`} position={[6, 0.24, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[168, 0.08]} />
          <meshBasicMaterial color="#60f0ff" transparent opacity={0.45} />
        </mesh>
      ))}

      {Array.from({ length: 22 }).map((_, i) => {
        const x = -34 + i * 8 - skylineShiftFar;
        const h = 6 + ((i * 17) % 9);
        return (
          <mesh key={`far-tower-${i}`} position={[x, h / 2 + 1.6, -10]}>
            <boxGeometry args={[2.8, h, 2.2]} />
            <meshStandardMaterial color="#1f2e58" emissive="#101c3d" emissiveIntensity={0.5} />
          </mesh>
        );
      })}

      {Array.from({ length: 18 }).map((_, i) => {
        const x = -28 + i * 10 - skylineShiftNear;
        const h = 8 + ((i * 13) % 12);
        return (
          <mesh key={`near-tower-${i}`} position={[x, h / 2 + 1.8, 9.8]}>
            <boxGeometry args={[3.4, h, 2.4]} />
            <meshStandardMaterial color="#314274" emissive="#18274a" emissiveIntensity={0.6} />
          </mesh>
        );
      })}

      <group position={[PLAYER_X, 0, viewState.playerZ]}>
        <group
          position={[0, viewState.sliding ? 1.1 : viewState.playerY + 1.28 + Math.sin(viewState.runPhase) * 0.08, 0]}
          scale={viewState.sliding ? [1.12, 0.66, 1] : [1, 1, 1]}
        >
          <Clone object={playerModel.scene} />
        </group>
      </group>

      {viewState.obstacles.map((obs) => (
        <group key={obs.id} position={[obs.x, obs.y, obs.z]} scale={obs.type === "drone" ? [1.2, 1.2, 1.2] : [1.05, 1.05, 1.05]}>
          <Clone object={obs.type === "drone" ? droneModel.scene : blockModel.scene} />
        </group>
      ))}

      {viewState.pickups.map((token) => (
        <group key={token.id} position={[token.x, token.y, token.z]} rotation={[0, viewState.runPhase * 0.9 + token.id, 0]}>
          <Clone object={pickupModel.scene} />
        </group>
      ))}
    </>
  );
}

export function RunnerPage() {
  const audio = useRunnerAudio();
  const [hud, setHud] = useState({
    score: 0,
    distance: 0,
    speed: 24,
    streak: 0,
    bestStreak: 0,
    flow: 0,
    gameOver: false,
  });
  const [bestScore, setBestScore] = useState(0);
  const [result, setResult] = useState(null);
  const [restartSeed, setRestartSeed] = useState(0);
  const [command, setCommand] = useState({ type: null, seq: 0 });

  const ensureAudioOnPlay = useCallback(() => {
    if (!audio.enabled) audio.start();
  }, [audio]);

  const issueCommand = useCallback(
    (type) => {
      ensureAudioOnPlay();
      setCommand((prev) => ({ type, seq: prev.seq + 1 }));
    },
    [ensureAudioOnPlay],
  );

  const restartRun = useCallback(() => {
    setHud({
      score: 0,
      distance: 0,
      speed: 24,
      streak: 0,
      bestStreak: 0,
      flow: 0,
      gameOver: false,
    });
    setResult(null);
    setRestartSeed((v) => v + 1);
  }, []);

  const handleGameOver = useCallback((stats) => {
    setHud((prev) => ({ ...prev, gameOver: true }));
    setResult(stats);
    setBestScore((prev) => Math.max(prev, stats.score));
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.code === "ArrowLeft" || event.code === "KeyA") issueCommand("left");
      if (event.code === "ArrowRight" || event.code === "KeyD") issueCommand("right");
      if (event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW") issueCommand("jump");
      if (event.code === "ArrowDown" || event.code === "KeyS") issueCommand("slide");
      if (event.code === "KeyR") restartRun();
      if (event.code === "KeyM") {
        if (audio.enabled) audio.stop();
        else audio.start();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [audio, issueCommand, restartRun]);

  return (
    <section className="stack">
      <header className="section-head">
        <p className="kicker">NEON RHYTHM RUNNER</p>
        <h2>Blender GLB character + obstacles + pickup, side-runner camera, and live synth music with event SFX.</h2>
      </header>

      <article className="runner-shell">
        <div className="runner-stage">
          <Canvas shadows dpr={[1, 2]}>
            <Suspense fallback={null}>
              <RunnerWorld
                command={command}
                restartSeed={restartSeed}
                onHudUpdate={setHud}
                onGameOver={handleGameOver}
                onSfx={audio.playSfx}
              />
            </Suspense>
          </Canvas>
          <div className="runner-hud">
            <div className="hud-pill">Score: {hud.score}</div>
            <div className="hud-pill">Best: {bestScore}</div>
            <div className="hud-pill">Streak: {hud.streak}</div>
            <div className="hud-pill">Distance: {hud.distance}m</div>
            <div className="hud-pill">Flow: {Math.round(hud.flow)}%</div>
            <div className="hud-pill">Speed: {hud.speed.toFixed(1)}</div>
            <button type="button" className="hud-pill hud-toggle" onClick={audio.enabled ? audio.stop : audio.start}>
              {audio.enabled ? "Music: ON" : "Music: OFF"}
            </button>
          </div>
          {hud.gameOver && result ? (
            <div className="runner-overlay">
              <h3>Run Complete</h3>
              <p>
                Score {result.score} | Distance {result.distance}m | Best Streak {result.bestStreak}
              </p>
              <button type="button" className="btn primary" onClick={restartRun}>
                Restart Run
              </button>
            </div>
          ) : null}
        </div>

        <div className="panel runner-controls">
          <h3>Controls</h3>
          <p>A/D lanes, W or Space jump, S slide, R restart, M audio toggle. Touch buttons work on mobile.</p>
          <div className="tap-controls">
            <button type="button" className="btn ghost" onClick={() => issueCommand("left")}>
              Lane Left
            </button>
            <button type="button" className="btn ghost" onClick={() => issueCommand("jump")}>
              Jump
            </button>
            <button type="button" className="btn ghost" onClick={() => issueCommand("slide")}>
              Slide
            </button>
            <button type="button" className="btn ghost" onClick={() => issueCommand("right")}>
              Lane Right
            </button>
          </div>
          <div className="runner-cta">
            <button type="button" className="btn primary" onClick={restartRun}>
              Fresh Run
            </button>
          </div>
        </div>
      </article>
    </section>
  );
}

useGLTF.preload("/assets/runner/runner_player.glb");
useGLTF.preload("/assets/runner/runner_obstacle_block.glb");
useGLTF.preload("/assets/runner/runner_obstacle_drone.glb");
useGLTF.preload("/assets/runner/runner_pickup.glb");
