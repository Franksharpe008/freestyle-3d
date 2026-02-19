const cases = [
  { name: "Auto Concept Campaign", result: "+38% booking rate", detail: "Rebuilt homepage into a cinematic 3D funnel with guided CTA pathing." },
  { name: "Luxury Product Launch", result: "+22% AOV", detail: "3D product reveal with staged lighting and interaction checkpoints." },
  { name: "Creator Portfolio 2026", result: "2.8x session duration", detail: "Immersive story layout and high-impact hero transitions." },
];

export function CaseStudiesPage() {
  return (
    <section className="stack">
      <header className="section-head">
        <p className="kicker">CASE STUDIES</p>
        <h2>Proof from premium visual execution tied to real outcomes.</h2>
      </header>
      <div className="panel-grid three">
        {cases.map((item) => (
          <article key={item.name} className="panel result">
            <p className="result-tag">{item.result}</p>
            <h3>{item.name}</h3>
            <p>{item.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
