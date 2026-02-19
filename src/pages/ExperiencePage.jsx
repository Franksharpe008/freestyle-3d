import { SceneHero } from "../components/SceneHero";

export function ExperiencePage() {
  return (
    <>
      <SceneHero
        kicker="INTERACTIVE EXPERIENCE"
        title="A full-screen 3D journey engineered for immersion and speed."
        copy="Color-accurate GLB rendering, controlled orbit choreography, cinematic lighting, and smooth glide transitions create a memorable first 8 seconds."
        cta="Launch Demo"
        secondary="See Pipeline"
      />
      <section className="panel-grid two">
        <article className="panel"><h3>Visual Pipeline</h3><p>ACES filmic tone mapping, HDRI environment, and tuned materials for premium color response.</p></article>
        <article className="panel"><h3>Interaction Layer</h3><p>Orbit bounds, camera depth controls, and micro-animation states for tactile UX quality.</p></article>
      </section>
    </>
  );
}
