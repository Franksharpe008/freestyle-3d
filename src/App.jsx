import { NavLink, Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
import { ExperiencePage } from "./pages/ExperiencePage";
import { ServicesPage } from "./pages/ServicesPage";
import { CaseStudiesPage } from "./pages/CaseStudiesPage";
import { LabsPage } from "./pages/LabsPage";
import { AboutPage } from "./pages/AboutPage";
import { ContactPage } from "./pages/ContactPage";
import { RunnerPage } from "./pages/RunnerPage";

const links = [
  ["/", "Home"],
  ["/experience", "Experience"],
  ["/services", "Services"],
  ["/case-studies", "Case Studies"],
  ["/labs", "Labs"],
  ["/runner", "Runner"],
  ["/about", "About"],
  ["/contact", "Contact"],
];

export default function App() {
  return (
    <div className="site-shell">
      <div className="bg-grid" aria-hidden="true" />
      <header className="topbar">
        <NavLink to="/" className="brand">
          FREESTYLE
          <span>3D ENGINE</span>
        </NavLink>
        <nav className="nav">
          {links.map(([href, label]) => (
            <NavLink
              key={href}
              to={href}
              end={href === "/"}
              className={({ isActive }) => (isActive ? "link active" : "link")}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/experience" element={<ExperiencePage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/case-studies" element={<CaseStudiesPage />} />
          <Route path="/labs" element={<LabsPage />} />
          <Route path="/runner" element={<RunnerPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
        </Routes>
      </main>

      <footer className="footer">2026 Freestyle Studio. Real-time web worlds built for conversion.</footer>
    </div>
  );
}
