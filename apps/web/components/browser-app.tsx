'use client';

import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
const HOME = 'tidepool.zz';

type Person = { name: string };
type Site = { address: string; title: string; html: string; author: string };
type SearchResult = { address: string; title: string; author: string; snippet: string };
type Visit = {
  _id: string;
  address: string;
  via: string;
  outcome: string;
  createdAt: string;
};
type Entry = {
  id: string;
  kind: 'site' | 'search' | 'history' | 'publish' | 'not-found';
  address: string;
  title?: string;
  html?: string;
  author?: string;
  query?: string;
  results?: SearchResult[];
  scrollY?: number;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof body.message === 'string' ? body.message : 'The request could not be completed.';
    throw new Error(message);
  }
  return body as T;
}

function cleanAddress(value: string) {
  return value.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();
}

function BrowserApp() {
  const [people, setPeople] = useState<Person[]>([]);
  const [person, setPerson] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [cursor, setCursor] = useState(-1);
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<Visit[]>([]);
  const [searchText, setSearchText] = useState('');
  const [publishStatus, setPublishStatus] = useState('');
  const addressInput = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);
  const initialized = useRef(false);
  const entrySequence = useRef(0);
  const scrollPositions = useRef(new Map<string, number>());
  const profileSessions = useRef(new Map<string, { entries: Entry[]; cursor: number }>());

  const current = entries[cursor];
  const canGoBack = cursor > 0;
  const canGoForward = cursor >= 0 && cursor < entries.length - 1;

  const recordVisit = useCallback(async (nextAddress: string, via: string, outcome: string, who: string) => {
    try {
      await request('/visits', {
        method: 'POST',
        body: JSON.stringify({ person: who, address: nextAddress, via, outcome }),
      });
    } catch {
      setError('Page loaded, but this visit could not be saved to history.');
    }
  }, []);

  const navigate = useCallback(async (rawAddress: string, via = 'typed', who = person, reset = false) => {
    const nextAddress = cleanAddress(rawAddress);
    if (!nextAddress || !who) return;
    const id = ++requestId.current;
    setAddress(nextAddress);
    setLoading(true);
    setError('');
    try {
      const { site } = await request<{ site: Site | null }>(`/sites?address=${encodeURIComponent(nextAddress)}`);
      if (id !== requestId.current) return;
      const entry: Entry = {
        id: String(++entrySequence.current),
        ...(site
        ? { kind: 'site', address: site.address, title: site.title, html: site.html, author: site.author }
        : { kind: 'not-found', address: nextAddress }),
      };
      setEntries((previous) => {
        const base = reset ? [] : previous.slice(0, cursor + 1);
        return [...base, entry];
      });
      setCursor((previous) => (reset ? 0 : previous + 1));
      await recordVisit(nextAddress, via, site ? 'shown' : 'nowhere', who);
    } catch (cause) {
      if (id === requestId.current) {
        setError(cause instanceof Error ? cause.message : 'Unable to load this address.');
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [cursor, person, recordVisit]);

  const switchProfile = async (nextPerson: string) => {
    if (!nextPerson || nextPerson === person) return;

    if (person && entries.length) {
      profileSessions.current.set(person, { entries, cursor });
    }

    const requestVersion = ++requestId.current;
    setPerson(nextPerson);
    setHistory([]);
    setError('');

    const savedSession = profileSessions.current.get(nextPerson);
    if (savedSession) {
      setEntries(savedSession.entries);
      setCursor(savedSession.cursor);
      setAddress(savedSession.entries[savedSession.cursor]?.address ?? '');
      setLoading(false);
      return;
    }

    setEntries([]);
    setCursor(-1);
    setAddress('');
    setLoading(true);
    try {
      const { visits } = await request<{ visits: Visit[] }>(
        `/history?person=${encodeURIComponent(nextPerson)}`,
      );
      if (requestVersion !== requestId.current) return;

      const latestVisit = visits[0];
      if (!latestVisit) return;

      const { site } = await request<{ site: Site | null }>(
        `/sites?address=${encodeURIComponent(latestVisit.address)}`,
      );
      if (requestVersion !== requestId.current) return;

      const entry: Entry = {
        id: String(++entrySequence.current),
        ...(site
          ? {
              kind: 'site' as const,
              address: site.address,
              title: site.title,
              html: site.html,
              author: site.author,
            }
          : { kind: 'not-found' as const, address: latestVisit.address }),
      };
      setEntries([entry]);
      setCursor(0);
      setAddress(entry.address);
    } catch (cause) {
      if (requestVersion === requestId.current) {
        setError(cause instanceof Error ? cause.message : 'Could not restore this profile.');
      }
    } finally {
      if (requestVersion === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    let active = true;
    request<{ name: string }[]>('/people')
      .then((list) => {
        if (!active) return;
        setPeople(list);
        if (list.length) {
          setPerson(list[0].name);
          void navigate(HOME, 'typed', list[0].name);
        }
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not connect to the web service.'));
    return () => { active = false; };
  }, [navigate]);

  useEffect(() => {
    if (current) setAddress(current.address);
  }, [current]);

  const loadHistory = useCallback(async () => {
    if (!person) return;
    try {
      const result = await request<{ visits: Visit[] }>(`/history?person=${encodeURIComponent(person)}`);
      setHistory(result.visits);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load history.');
    }
  }, [person]);

  useEffect(() => {
    if (current?.kind === 'history') void loadHistory();
  }, [current?.kind, loadHistory]);

  const goBack = () => {
    if (!canGoBack) return;
    setCursor((value) => value - 1);
    setError('');
  };
  const goForward = () => {
    if (!canGoForward) return;
    setCursor((value) => value + 1);
    setError('');
  };
  const goSubmit = (event: FormEvent) => {
    event.preventDefault();
    void navigate(address);
  };

  const openSearch = async (event?: FormEvent) => {
    event?.preventDefault();
    const query = searchText.trim();
    if (!query) return;
    setLoading(true);
    setError('');
    try {
      const { results } = await request<{ results: SearchResult[] }>(`/search?q=${encodeURIComponent(query)}`);
      const entry: Entry = {
        id: String(++entrySequence.current),
        kind: 'search',
        address: `search: ${query}`,
        query,
        results,
      };
      setEntries((previous) => [...previous.slice(0, cursor + 1), entry]);
      setCursor((previous) => previous + 1);
      setAddress(entry.address);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  const openPanel = (kind: 'history' | 'publish') => {
    const entry: Entry = {
      id: String(++entrySequence.current),
      kind,
      address: kind === 'history' ? 'browser:history' : 'browser:publish',
    };
    setEntries((previous) => [...previous.slice(0, cursor + 1), entry]);
    setCursor((previous) => previous + 1);
    setAddress(entry.address);
    setError('');
  };

  const openFromHistory = (item: Visit) => {
    void navigate(item.address, 'history');
  };

  const submitPublish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPublishStatus('');
    setError('');
    try {
      const { site } = await request<{ site: Site }>('/sites', {
        method: 'POST',
        body: JSON.stringify({
          address: String(data.get('address') ?? ''),
          title: String(data.get('title') ?? ''),
          html: String(data.get('html') ?? ''),
          author: person,
        }),
      });
      setPublishStatus(`Published ${site.address}.`);
      form.reset();
      void navigate(site.address, 'typed');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not publish this page.');
    }
  };

  const handlePageClick = (event: globalThis.MouseEvent) => {
    const target = event.target as {
      closest?: (selector: string) => Element | null;
      parentElement?: Element | null;
    } | null;
    const anchor = target?.closest?.('a') ?? target?.parentElement?.closest('a');
    if (!anchor) return;
    event.preventDefault();
    const href = anchor.getAttribute('href') ?? '';
    const destination = cleanAddress(href);
    if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.zz$/i.test(destination)) {
      void navigate(destination, 'link');
    } else {
      setError('Only links to .zz addresses are available in this small web.');
    }
  };

  const frameDocument = useMemo(() => {
    if (!current?.html) return '';
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; form-action 'none'; base-uri 'none'"><style>body{font:16px/1.7 Georgia,serif;color:#27342f;max-width:680px;margin:48px auto;padding:0 28px}a{color:#176b58}h1,h2,h3{line-height:1.2}blockquote{border-left:3px solid #b9c9b9;padding-left:1rem;color:#59685f}</style></head><body>${current.html}</body></html>`;
  }, [current?.html]);

  const onAddressKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') addressInput.current?.blur();
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); void navigate(HOME); }}>
          <span className="brand-mark">w</span><span>small web</span>
        </a>
        <div className="profile-picker">
          <span className="profile-label">Browsing as</span>
          <select
            aria-label="Browsing profile"
            value={person}
            onChange={(event) => void switchProfile(event.target.value)}
          >
            {people.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </select>
        </div>
      </header>

      <section className="browser-window" aria-label="Small web browser">
        <div className="browser-toolbar">
          <div className="nav-controls">
            <button type="button" aria-label="Go back" title="Back" onClick={goBack} disabled={!canGoBack}>←</button>
            <button type="button" aria-label="Go forward" title="Forward" onClick={goForward} disabled={!canGoForward}>→</button>
            <button type="button" aria-label="Go home" title="Home" onClick={() => void navigate(HOME)}>⌂</button>
          </div>
          <form className="address-form" onSubmit={goSubmit}>
            <span className="secure-dot" aria-hidden="true" />
            <input
              ref={addressInput}
              aria-label="Address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              onKeyDown={onAddressKeyDown}
              placeholder="Type a .zz address"
            />
            <button type="submit" disabled={loading}>{loading ? '…' : 'Go'}</button>
          </form>
          <button className="toolbar-action" type="button" onClick={() => openPanel('history')}>◷ <span>History</span></button>
          <button className="toolbar-action publish-action" type="button" onClick={() => openPanel('publish')}>＋ <span>Publish</span></button>
        </div>

        <div className="quickbar">
          <form className="search-form" onSubmit={(event) => void openSearch(event)}>
            <span aria-hidden="true">⌕</span>
            <input
              aria-label="Search the small web"
              placeholder="Search pages by what's written…"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
            <button type="submit" disabled={loading}>Search</button>
          </form>
          <div className="web-note"><span className="pulse" /> A little web, made by everyone</div>
        </div>

        {error && <div className="notice error-notice" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
        {loading && <div className="loading-line" />}

        <div className="page-area">
          {current?.kind === 'site' && (
            <div className="site-view">
              <div className="site-meta"><span className="site-address">{current.address}</span><span>Written by {current.author}</span></div>
              <iframe
                key={current.id}
                className="site-frame"
                title={current.title ?? current.address}
                sandbox="allow-same-origin"
                srcDoc={frameDocument}
                onLoad={(event) => {
                  const document = event.currentTarget.contentDocument;
                  const view = document?.defaultView;
                  if (!document || !view) return;
                  view.scrollTo(0, scrollPositions.current.get(current.id) ?? 0);
                  document.addEventListener('click', handlePageClick);
                  view.addEventListener('scroll', () => {
                    scrollPositions.current.set(current.id, view.scrollY);
                  }, { passive: true });
                }}
              />
            </div>
          )}

          {current?.kind === 'not-found' && (
            <section className="empty-state not-found">
              <div className="empty-icon">?</div>
              <p className="eyebrow">NO SUCH ADDRESS</p>
              <h1>We couldn’t find <em>{current.address}</em></h1>
              <p>This address isn’t part of the small web yet. Check for a typo, or publish a page there.</p>
              <button className="primary-button" onClick={() => openPanel('publish')}>Publish a page</button>
            </section>
          )}

          {current?.kind === 'search' && (
            <section className="results-view">
              <p className="eyebrow">SEARCHING THE SMALL WEB</p>
              <h1>Results for <em>{current.query}</em></h1>
              <p className="result-count">{current.results?.length ?? 0} pages found</p>
              <div className="result-list">
                {current.results?.map((result) => (
                  <button className="result-card" key={result.address} onClick={() => void navigate(result.address, 'search')}>
                    <span className="result-address">{result.address} · by {result.author}</span>
                    <strong>{result.title}</strong>
                    <span className="result-snippet">{result.snippet}</span>
                  </button>
                ))}
                {!current.results?.length && <p className="quiet">No pages matched that search. Try another word.</p>}
              </div>
            </section>
          )}

          {current?.kind === 'history' && (
            <section className="results-view">
              <p className="eyebrow">YOUR TRAIL · {person}</p>
              <h1>Places you’ve been</h1>
              <p className="result-count">The last 200 visits, newest first. Choose one to return.</p>
              <div className="history-list">
                {history.map((item) => (
                  <button className="history-row" key={item._id} onClick={() => openFromHistory(item)}>
                    <span className={`visit-dot ${item.outcome === 'nowhere' ? 'visit-broken' : ''}`} />
                    <span className="history-address">{item.address}</span>
                    <span className="history-via">{item.via}{item.outcome === 'nowhere' ? ' · not found' : ''}</span>
                    <time>{new Date(item.createdAt).toLocaleString()}</time>
                  </button>
                ))}
                {!history.length && <p className="quiet">No visits yet. Start exploring.</p>}
              </div>
            </section>
          )}

          {current?.kind === 'publish' && (
            <section className="publish-view">
              <div className="publish-intro">
                <p className="eyebrow">ADD TO THE SMALL WEB</p>
                <h1>Make a little place<br />of your own.</h1>
                <p>Write a page, give it an address, and let someone find their way there.</p>
              </div>
              <form className="publish-form" onSubmit={(event) => void submitPublish(event)}>
                <label>Address <span>· ends in .zz</span>
                  <input name="address" placeholder="your-place.zz" required pattern="(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+zz" maxLength={253} />
                </label>
                <label>Page title
                  <input name="title" placeholder="A short, lovely title" required maxLength={120} />
                </label>
                <label>Your HTML
                  <textarea name="html" placeholder={'<h1>Hello, small web</h1>\n<p>Write something worth finding.</p>'} required maxLength={30000} rows={9} />
                </label>
                <p className="safety-note">Scripts, images, forms, and outside resources are removed to keep browsing safe.</p>
                <button className="primary-button" type="submit">Publish page <span>→</span></button>
                {publishStatus && <p className="success-message" role="status">{publishStatus}</p>}
              </form>
            </section>
          )}

          {!current && (
            <section className="empty-state welcome">
              <div className="welcome-orbit"><span>✳</span></div>
              <p className="eyebrow">A SMALL WEB, WITH ROOM TO WANDER</p>
              <h1>Somewhere new<br />is <em>just a link away.</em></h1>
              <p>Ten little places, made by people with something to say.<br />Pick an address or follow a thread.</p>
              <button className="primary-button" onClick={() => void navigate(HOME)}>Explore the small web <span>→</span></button>
              <div className="suggestions">
                {['tidepool.zz', 'driftwood.zz', 'bluehour.zz'].map((item) => (
                  <button key={item} onClick={() => void navigate(item)}>{item}</button>
                ))}
              </div>
            </section>
          )}
        </div>

        <footer className="statusbar">
          <span><span className="status-dot" /> {loading ? 'Loading address…' : current?.kind === 'not-found' ? 'Address not found' : 'Ready'}</span>
          <span>{current?.title ?? current?.query ?? current?.kind ?? 'Small Web Browser'}</span>
        </footer>
      </section>
      <p className="footer-note">A browser for pages written by people, not algorithms. <span>✳</span></p>
    </main>
  );
}

export default BrowserApp;
