const services = [
  ["3D Brand Website", "High-end multipage websites with custom GLB scenes and premium UI systems."],
  ["Product Story Engine", "Interactive product showcases with annotations, scroll choreography, and CTA sequencing."],
  ["Launch Funnel Build", "Offer pages, lead capture stacks, and post-click journeys optimized for revenue."],
  ["Performance Hardening", "Asset optimization, code splitting, and runtime profiling for stable frame pacing."],
];

export function ServicesPage() {
  return (
    <section className="stack">
      <header className="section-head">
        <p className="kicker">SERVICES</p>
        <h2>Execution packages designed to make your website unfair.</h2>
      </header>
      <div className="panel-grid two">
        {services.map(([name, detail]) => (
          <article key={name} className="panel"><h3>{name}</h3><p>{detail}</p></article>
        ))}
      </div>
    </section>
  );
}
