import { SceneHero } from "../components/SceneHero";

export function HomePage() {
  return (
    <>
      <SceneHero
        kicker="PREMIUM 3D WEB SYSTEMS"
        title="Websites that feel like game intros and sell like landing machines."
        copy="We combine cinematic 3D, conversion architecture, and elite performance engineering so your brand opens with impact and closes with authority."
      />
      <section className="panel-grid three">
        <article className="panel"><h3>Ultra Hero Systems</h3><p>Hero sections with GLB worlds, layered motion, and dynamic camera staging.</p></article>
        <article className="panel"><h3>Performance First</h3><p>Responsive and smooth across desktop/mobile with asset-aware rendering.</p></article>
        <article className="panel"><h3>Revenue Focus</h3><p>Every page designed to guide intent into booked calls and conversions.</p></article>
      </section>
    </>
  );
}
