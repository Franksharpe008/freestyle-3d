export function ContactPage() {
  return (
    <section className="stack">
      <header className="section-head">
        <p className="kicker">CONTACT</p>
        <h2>Start your 2026-grade site build.</h2>
      </header>
      <form className="contact-form" onSubmit={(e) => e.preventDefault()}>
        <label>
          <span>Name</span>
          <input type="text" placeholder="Your name" />
        </label>
        <label>
          <span>Email</span>
          <input type="email" placeholder="you@brand.com" />
        </label>
        <label>
          <span>Project Goal</span>
          <textarea rows="5" placeholder="Describe the world you want to launch." />
        </label>
        <button type="submit" className="btn primary">Book Build Sprint</button>
      </form>
    </section>
  );
}
