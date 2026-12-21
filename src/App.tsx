import { useEffect, useState } from 'react';
import { StoreProvider } from './store';
import { Icon, I } from './components/ui';
import Landing from './pages/Landing';
import Library from './pages/Library';
import Dashboard from './pages/Dashboard';
import Wizard from './pages/Wizard';
import Editor from './pages/Editor';
import Assets from './pages/Assets';
import BrandKit from './pages/BrandKit';
import Bulk from './pages/Bulk';
import Exports from './pages/Exports';
import Help from './pages/Help';
import Settings from './pages/Settings';
import Privacy from './pages/Privacy';

const NAV = [
  { path: '/', label: 'Home', icon: I.home },
  { path: '/templates', label: 'Templates', icon: I.grid },
  { path: '/dashboard', label: 'Dashboard', icon: I.folder },
  { path: '/assets', label: 'Assets', icon: I.image },
  { path: '/brand', label: 'Brand kit', icon: I.palette },
  { path: '/bulk', label: 'Bulk create', icon: I.upload },
  { path: '/exports', label: 'Exports', icon: I.download },
  { path: '/help', label: 'Help', icon: I.help },
  { path: '/settings', label: 'Settings', icon: I.settings },
];

function route() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [path] = hash.split('?');
  return path;
}

function Shell() {
  const [path, setPath] = useState(route());
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const h = () => { setPath(route()); setMenuOpen(false); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  const isEditor = path.startsWith('/editor/');
  const editorId = isEditor ? path.split('/')[2] : null;

  const active = (p: string) => (p === '/' ? path === '/' : path.startsWith(p));

  return (
    <div className="app">
      {!isEditor && (
        <header className="topnav">
          <a className="brand" href="#/">
            <span className="brand-mark">D</span>
            <span>Document Studio</span>
          </a>
          <nav className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="Primary">
            {NAV.map((n) => (
              <a key={n.path} href={`#${n.path}`} className={active(n.path) ? 'active' : ''}>
                <Icon d={n.icon} size={16} /> {n.label}
              </a>
            ))}
            <a href="#/privacy" className={active('/privacy') ? 'active' : ''}><Icon d={I.shield} size={16} /> Privacy</a>
          </nav>
          <div className="topnav-actions">
            <a className="btn btn-primary" href="#/new"><Icon d={I.plus} size={15} /> New design</a>
            <button className="icon-btn menu-btn" aria-label="Toggle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
              <Icon d={menuOpen ? I.x : 'M4 7h16M4 12h16M4 17h16'} size={20} />
            </button>
          </div>
        </header>
      )}

      <main className={isEditor ? 'main-editor' : 'main'}>
        {path === '/' && <Landing />}
        {path === '/templates' && <Library />}
        {path === '/dashboard' && <Dashboard />}
        {path === '/new' && <Wizard />}
        {isEditor && editorId && <Editor projectId={editorId} />}
        {path === '/assets' && <Assets />}
        {path === '/brand' && <BrandKit />}
        {path === '/bulk' && <Bulk />}
        {path === '/exports' && <Exports />}
        {path === '/help' && <Help />}
        {path === '/settings' && <Settings />}
        {path === '/privacy' && <Privacy />}
        {!['/', '/templates', '/dashboard', '/new', '/assets', '/brand', '/bulk', '/exports', '/help', '/settings', '/privacy'].includes(path) && !isEditor && (
          <div className="page"><h1>Page not found</h1><p className="lead">That page does not exist.</p><a className="btn btn-primary" href="#/">Go home</a></div>
        )}
      </main>

      {!isEditor && (
        <footer className="footer">
          <span>Document Studio · Organisation document design · Local-only, no account needed</span>
          <span><a href="#/privacy">Privacy &amp; responsible use</a> · <a href="#/help">Help</a></span>
        </footer>
      )}

      {/* mobile bottom navigation */}
      {!isEditor && (
        <nav className="bottom-nav" aria-label="Primary mobile">
          {NAV.slice(0, 5).map((n) => (
            <a key={n.path} href={`#${n.path}`} className={active(n.path) ? 'active' : ''}>
              <Icon d={n.icon} size={20} /><span>{n.label.split(' ')[0]}</span>
            </a>
          ))}
          <a href="#/new" className="fab" aria-label="Create new design"><Icon d={I.plus} size={22} /></a>
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
