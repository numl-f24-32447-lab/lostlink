
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import Pagination from '../components/Pagination';

const API_ROOT = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api')
  .replace(/\/api\/?$/, '');

export default function Home() {
  const [filters, setFilters] = useState({
    name: '',
    city: '',
    age_min: '',
    age_max: '',
    gender: '',
    sort: 'newest'
  });

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load(page = 1, searchFilters = filters) {
    setError('');
    setLoading(true);

    const params = { page, limit: 6 };

    Object.entries(searchFilters).forEach(([key, value]) => {
      if (value) params[key] = value;
    });

    try {
      const response = await api.get('/public/cases', { params });
      setRows(response.data.data || []);
      setMeta(response.data.meta || null);
    } catch (err) {
      setError(errMsg(err));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1);
    // Initial public case loading
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateFilter(key, value) {
    setFilters(previous => ({ ...previous, [key]: value }));
  }

  function handleSearch(event) {
    event.preventDefault();
    load(1, filters);
  }

  function clearFilters() {
    const emptyFilters = {
      name: '',
      city: '',
      age_min: '',
      age_max: '',
      gender: '',
      sort: 'newest'
    };

    setFilters(emptyFilters);
    load(1, emptyFilters);
  }

  return (
    <main className="home-page">

      {/* HERO SECTION */}
      <section className="home-hero">
        <div className="hero-overlay" />

        <div className="home-container hero-content">
          <div className="hero-copy">
            <span className="hero-eyebrow">
              <span className="eyebrow-dot" />
              MISSING PERSONS • SIGHTING VERIFICATION • FAMILY REUNIFICATION
            </span>

            <h1>
              Every Missing Person
              <span> Deserves to Be Found.</span>
            </h1>

            <p>
              Bringing families closer to the answers they need.
              Search public cases, share verified sightings, and help
              reconnect loved ones with the people waiting for them.
            </p>

            <div className="hero-actions">
              <a href="#find-person" className="primary-action">
                <span>⌕</span> Find a Missing Person
              </a>

              <Link to="/login" className="secondary-action">
                Report a Missing Person <span>→</span>
              </Link>
            </div>

            <div className="hero-note">
              <span className="hero-note-icon">✓</span>
              A community-powered platform built around care, safety, and hope.
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="hero-image-frame">
              <img
                src="https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=1000&q=85"
                alt=""
              />
              <div className="image-caption">
                <span className="caption-mark">♥</span>
                <div>
                  <strong>Hope starts with helping.</strong>
                  <small>Every action can make a difference.</small>
                </div>
              </div>
            </div>
            <div className="hero-decoration hero-decoration-one" />
            <div className="hero-decoration hero-decoration-two" />
          </div>
        </div>

        <div className="hero-bottom-shape" />
      </section>

      {/* TRUST STRIP */}
      <section className="trust-strip">
        <div className="home-container trust-items">
          <div className="trust-item">
            <span className="trust-icon">⌕</span>
            <div>
              <strong>Public Case Search</strong>
              <small>Find published missing-person cases</small>
            </div>
          </div>

          <div className="trust-item">
            <span className="trust-icon">✓</span>
            <div>
              <strong>Verification Process</strong>
              <small>Structured review of submitted information</small>
            </div>
          </div>

          <div className="trust-item">
            <span className="trust-icon">♡</span>
            <div>
              <strong>Community Support</strong>
              <small>Families and authorized helpers working together</small>
            </div>
          </div>
        </div>
      </section>

      {/* SEARCH SECTION */}
      <section className="search-section" id="find-person">
        <div className="home-container">
          <div className="section-heading">
            <span className="section-kicker">HELP BRING SOMEONE HOME</span>
            <h2>Find a Missing Person</h2>
            <p>
              Search public cases using a name, location, age, or other details.
            </p>
          </div>

          <form className="search-panel" onSubmit={handleSearch}>
            <div className="search-panel-top">
              <div>
                <h3>Search Missing Person Cases</h3>
                <p>Enter any details you know to narrow down your search.</p>
              </div>
              <span className="search-panel-icon">⌕</span>
            </div>

            <div className="search-fields">
              <div className="field-group">
                <label htmlFor="person-name">Person's name</label>
                <input
                  id="person-name"
                  className="home-input"
                  placeholder="Enter person's name"
                  value={filters.name}
                  onChange={e => updateFilter('name', e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="person-city">Last seen city</label>
                <input
                  id="person-city"
                  className="home-input"
                  placeholder="Enter city"
                  value={filters.city}
                  onChange={e => updateFilter('city', e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="age-min">Minimum age</label>
                <input
                  id="age-min"
                  className="home-input"
                  type="number"
                  min="0"
                  placeholder="Min age"
                  value={filters.age_min}
                  onChange={e => updateFilter('age_min', e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="age-max">Maximum age</label>
                <input
                  id="age-max"
                  className="home-input"
                  type="number"
                  min="0"
                  placeholder="Max age"
                  value={filters.age_max}
                  onChange={e => updateFilter('age_max', e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="person-gender">Gender</label>
                <select
                  id="person-gender"
                  className="home-input"
                  value={filters.gender}
                  onChange={e => updateFilter('gender', e.target.value)}
                >
                  <option value="">Any gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="case-sort">Sort results</label>
                <select
                  id="case-sort"
                  className="home-input"
                  value={filters.sort}
                  onChange={e => updateFilter('sort', e.target.value)}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="last_seen">Last seen</option>
                  <option value="age">By age</option>
                </select>
              </div>
            </div>

            <div className="search-actions">
              <button type="button" className="clear-search" onClick={clearFilters}>
                Clear filters
              </button>
              <button type="submit" className="search-submit" disabled={loading}>
                {loading ? 'Searching...' : 'Search Cases →'}
              </button>
            </div>
          </form>

          {/* CASE RESULTS */}
          <div className="cases-heading">
            <div>
              <span className="section-kicker">PUBLIC CASES</span>
              <h2>People Who Need Our Help</h2>
            </div>
            <span className="cases-count">
              {meta?.total != null ? `${meta.total} cases found` : 'Case listings'}
            </span>
          </div>

          {error && (
            <div className="home-error" role="alert">
              <strong>Unable to load cases</strong>
              <p>{error}</p>
              <button onClick={() => load(1)}>Try again</button>
            </div>
          )}

          {loading && (
            <div className="home-loading">Loading public cases...</div>
          )}

          {!loading && !error && rows.length === 0 && (
            <div className="empty-cases">
              <span>⌕</span>
              <h3>No matching cases found</h3>
              <p>Try changing your search filters or clearing them.</p>
              <button onClick={clearFilters}>Clear search filters</button>
            </div>
          )}

          {!loading && !error && rows.length > 0 && (
            <div className="case-cards">
              {rows.map((person, index) => (
                <Link
                  key={person.reference_no || person.id || index}
                  to={`/case/${person.reference_no}`}
                  className="person-card"
                >
                  <div className="person-photo">
                    {person.photo_url ? (
                      <img
                        src={API_ROOT + person.photo_url}
                        alt={`Photo of ${person.name || 'missing person'}`}
                        loading="lazy"
                      />
                    ) : (
                      <div className="photo-placeholder">
                        <span>♡</span>
                        <small>Photo unavailable</small>
                      </div>
                    )}
                    <span className="person-reference">
                      {person.reference_no}
                    </span>
                  </div>

                  <div className="person-info">
                    <h3>{person.name || 'Name not available'}</h3>

                    <div className="person-detail">
                      <span>⌖</span>
                      {person.last_seen_city || 'Location not specified'}
                    </div>

                    <div className="person-detail">
                      <span>◷</span>
                      Age: {person.age_range || 'Not specified'}
                    </div>

                    <div className="person-card-footer">
                      <span>View case details</span>
                      <span className="card-arrow">→</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {!loading && !error && rows.length > 0 && (
            <Pagination meta={meta} onPage={page => load(page)} />
          )}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-section">
        <div className="home-container">
          <div className="section-heading">
            <span className="section-kicker">A COMMUNITY THAT CARES</span>
            <h2>How Lost Link Works</h2>
            <p>
              A coordinated process that helps information reach the right people.
            </p>
          </div>

          <div className="how-grid">
            <article className="how-card">
              <span className="how-number">01</span>
              <div className="how-icon">♧</div>
              <h3>Report a Case</h3>
              <p>
                Families can submit missing-person information for review
                through the platform.
              </p>
            </article>

            <article className="how-card">
              <span className="how-number">02</span>
              <div className="how-icon">✓</div>
              <h3>Review & Verify</h3>
              <p>
                Authorized case officers review reports and assess submitted
                sighting information.
              </p>
            </article>

            <article className="how-card">
              <span className="how-number">03</span>
              <div className="how-icon">♡</div>
              <h3>Support Reunification</h3>
              <p>
                Relevant updates and coordinated support can help families
                move toward answers.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* PRIVACY / CTA */}
      <section className="home-cta-section">
        <div className="home-container home-cta">
          <div>
            <span className="section-kicker">EVERY DETAIL MATTERS</span>
            <h2>Be a part of someone's journey home.</h2>
            <p>
              Explore public cases, share helpful information, and support
              a safer, more coordinated search.
            </p>
          </div>

          <div className="cta-actions">
            <a href="#find-person" className="primary-action">
              Search Public Cases →
            </a>
            <Link to="/login" className="cta-login">
              Sign in to Lost Link
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="home-footer">
        <div className="home-container footer-content">
          <div>
            <div className="footer-brand">LOST<span>LINK</span></div>
            <p>
              Connecting information, people, and communities
              in the search for missing loved ones.
            </p>
          </div>

          <div className="footer-links">
            <a href="#find-person">Find a Person</a>
            <Link to="/login">Report a Case</Link>
            <Link to="/register">Create an Account</Link>
            <Link to="/login">Sign In</Link>
          </div>
        </div>

        <div className="home-container footer-bottom">
          <span>© {new Date().getFullYear()} Lost Link. All rights reserved.</span>
          <span>Built to support families and communities.</span>
        </div>
      </footer>

    </main>
  );
}
