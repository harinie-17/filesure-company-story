import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', href: '#overview', label: 'Overview' },
  { id: 'financials', href: '#financials', label: 'Financials' },
  { id: 'timeline', href: '#timeline', label: 'Timeline' },
  { id: 'data-quality', href: '#data-quality', label: 'Data Quality' },
  { id: 'filings', href: '#filings', label: 'Filings' },
];

export function AppShell({ showNavigation = true, children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');

  useEffect(() => {
    if (!showNavigation || typeof IntersectionObserver === 'undefined') return undefined;

    const elements = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(Boolean);
    if (elements.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: '-96px 0px -55% 0px',
        threshold: 0.05,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [showNavigation]);

  function handleNavClick(sectionId) {
    if (sectionId) setActiveSection(sectionId);
    setMobileMenuOpen(false);
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header__inner">
          <a
            href="#overview"
            className="brand-lockup"
            onClick={() => handleNavClick('overview')}
          >
            <span className="brand-mark" aria-hidden="true">
              FS
            </span>
            <span className="brand-text">
              <span className="brand-text__name">FileSure</span>
              <span className="brand-text__tag">Company Story</span>
            </span>
          </a>

          {showNavigation ? (
            <>
              <nav className="nav-desktop" aria-label="Primary navigation">
                {NAV_ITEMS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className={`nav-link ${
                      activeSection === item.id ? 'nav-link--active' : ''
                    }`}
                    aria-current={activeSection === item.id ? 'location' : undefined}
                    onClick={() => handleNavClick(item.id)}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <button
                type="button"
                className="nav-toggle"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-menu"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </>
          ) : null}
        </div>

        {showNavigation && mobileMenuOpen ? (
          <nav
            id="mobile-nav-menu"
            className="nav-mobile"
            aria-label="Mobile navigation"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`nav-link ${
                  activeSection === item.id ? 'nav-link--active' : ''
                }`}
                aria-current={activeSection === item.id ? 'location' : undefined}
                onClick={() => handleNavClick(item.id)}
              >
                {item.label}
              </a>
            ))}
          </nav>
        ) : null}
      </header>

      <main className="app-main">{children}</main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <span>FileSure Company Story &middot; Verified Corporate Filing Intelligence</span>
          <span>Source dataset: public/data/filings.json (unmodified literal figures)</span>
        </div>
      </footer>
    </div>
  );
}
