import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, Html, OrbitControls, useAnimations, useGLTF } from "@react-three/drei";
import { ACESFilmicToneMapping, LoopRepeat, MeshStandardMaterial, SRGBColorSpace } from "three";

function Loader() {
  return <Html center className="loader">Loading world...</Html>;
}

function Model({ wireframe = false, colorBoost = 1.08 }) {
  const { scene, animations } = useGLTF("/assets/freestyle-scene.glb");
  const root = useRef();
  const animRoot = useRef();

  const cloned = useMemo(() => {
    const next = scene.clone(true);
    next.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.material) {
        const base = node.material;
        const material = base.isMeshStandardMaterial
          ? base.clone()
          : new MeshStandardMaterial({ color: "#a1a1aa" });
        material.wireframe = wireframe;
        material.metalness = Math.min(1, (material.metalness ?? 0.2) + 0.08);
        material.roughness = Math.max(0.12, (material.roughness ?? 0.6) - 0.12);
        material.envMapIntensity = 1.35;
        if (material.map) {
          material.map.colorSpace = SRGBColorSpace;
          material.map.needsUpdate = true;
        }
        if (material.color) {
          material.color.multiplyScalar(colorBoost);
        }
        node.material = material;
      }
    });
    return next;
  }, [scene, wireframe, colorBoost]);

  const { actions } = useAnimations(animations, animRoot);

  useEffect(() => {
    Object.values(actions).forEach((action) => {
      if (!action) return;
      action.reset();
      action.setLoop(LoopRepeat, Infinity);
      action.play();
    });
    return () => {
      Object.values(actions).forEach((action) => action?.stop());
    };
  }, [actions]);

  useFrame((state) => {
    if (root.current) root.current.rotation.y = state.clock.elapsedTime * 0.1;
  });

  return (
    <Float speed={1.2} rotationIntensity={0.18} floatIntensity={0.2}>
      <group ref={root} position={[0, -0.75, 0]}>
        <group ref={animRoot}>
          <primitive object={cloned} scale={1.2} />
        </group>
      </group>
    </Float>
  );
}

export function SceneHero({ title, kicker, copy, cta = "Start Build", secondary = "Book Call" }) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <p className="kicker">{kicker}</p>
        <h1>{title}</h1>
        <p className="copy">{copy}</p>
        <div className="hero-actions">
          <button type="button" className="btn primary">{cta}</button>
          <button type="button" className="btn ghost">{secondary}</button>
        </div>
      </div>
      <div className="hero-canvas">
        <Canvas
          shadows
          camera={{ position: [0, 1.8, 5], fov: 38 }}
          dpr={[1, 2]}
          gl={{ antialias: true }}
          onCreated={({ gl }) => {
            gl.toneMapping = ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.15;
            gl.outputColorSpace = SRGBColorSpace;
          }}
        >
          <color attach="background" args={["#090d18"]} />
          <fog attach="fog" args={["#090d18", 9, 22]} />
          <ambientLight intensity={0.55} />
          <directionalLight position={[3.5, 6, 4]} intensity={1.5} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
          <pointLight position={[-4, 2, -1]} intensity={18} color="#37d6ff" />
          <pointLight position={[2, 1, -2]} intensity={11} color="#ff8c42" />
          <Suspense fallback={<Loader />}>
            <Model />
            <Environment preset="city" />
          </Suspense>
          <OrbitControls enablePan={false} minDistance={2.5} maxDistance={8} autoRotate autoRotateSpeed={0.65} />
        </Canvas>
      </div>
    </section>
  );
}

useGLTF.preload("/assets/freestyle-scene.glb");
