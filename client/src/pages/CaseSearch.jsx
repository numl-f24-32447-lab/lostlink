
import { useState } from 'react';
import api, { errMsg } from '../api/client';
import { Link } from 'react-router-dom';

export default function CaseSearch() {
  const [filters, setFilters] = useState({
    name: '',
    age: '',
    city: '',
    status: '',
    date_from: '',
    date_to: '',
  });

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  function updateFilter(e) {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  }

  async function searchCases(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSearched(true);

    try {
      const { name, age, city, status, date_from, date_to } = filters;
      const params = Object.fromEntries(
        Object.entries({
          search: name,
          age_min: age,
          age_max: age,
          city,
          status,
          from: date_from,
          to: date_to && `${date_to}T23:59:59`,
          limit: 50,
        }).filter(([, value]) => value !== '')
      );

      const response = await api.get('/cases', { params });
      const data = response.data.data;

      setResults(Array.isArray(data) ? data : data?.rows || []);
    } catch (e) {
      setError(errMsg(e));
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  function clearFilters() {
    setFilters({
      name: '',
      age: '',
      city: '',
      status: '',
      date_from: '',
      date_to: '',
    });
    setResults([]);
    setSearched(false);
    setError('');
  }

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Advanced Case Search</h1>
          <p>Find missing-person cases using multiple search criteria.</p>
        </div>
      </div>

      <section className="card">
        <h2>Search Filters</h2>

        <form onSubmit={searchCases}>
          <div className="grid">
            <div className="form-group">
              <label>Person's Name</label>
              <input
                name="name"
                value={filters.name}
                onChange={updateFilter}
                placeholder="Enter person's name"
              />
            </div>

            <div className="form-group">
              <label>Age</label>
              <input
                type="number"
                name="age"
                min="0"
                max="120"
                value={filters.age}
                onChange={updateFilter}
                placeholder="Enter age"
              />
            </div>

            <div className="form-group">
              <label>City</label>
              <input
                name="city"
                value={filters.city}
                onChange={updateFilter}
                placeholder="Enter city"
              />
            </div>

            <div className="form-group">
              <label>Case Status</label>
              <select
                name="status"
                value={filters.status}
                onChange={updateFilter}
              >
                <option value="">All statuses</option>
                <option value="draft">Draft</option>
                <option value="verified">Verified</option>
                <option value="active">Active</option>
                <option value="located">Located</option>
                <option value="reunification_pending">Reunification Pending</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            <div className="form-group">
              <label>Last Seen From</label>
              <input
                type="date"
                name="date_from"
                value={filters.date_from}
                onChange={updateFilter}
              />
            </div>

            <div className="form-group">
              <label>Last Seen To</label>
              <input
                type="date"
                name="date_to"
                value={filters.date_to}
                onChange={updateFilter}
              />
            </div>
          </div>

          <div className="actions">
            <button className="btn" disabled={loading}>
              {loading ? 'Searching...' : 'Search Cases'}
            </button>

            <button
              type="button"
              className="btn secondary"
              onClick={clearFilters}
            >
              Clear Filters
            </button>
          </div>
        </form>
      </section>

      {error && <div className="alert error">{error}</div>}

      <section className="card">
        <h2>Search Results</h2>

        {loading ? (
          <p>Searching cases...</p>
        ) : !searched ? (
          <p>Enter search criteria to find missing-person cases.</p>
        ) : results.length === 0 ? (
          <p>No matching cases found.</p>
        ) : (
          <>
            <p>{results.length} result(s) found.</p>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Name</th>
                    <th>Age</th>
                    <th>City</th>
                    <th>Status</th>
                    <th>Details</th>
                  </tr>
                </thead>

                <tbody>
                  {results.map((item) => (
                    <tr key={item.id}>
                      <td>{item.reference_no || item.ref || item.id}</td>
                      <td>{item.full_name || item.person_name || item.name || '-'}</td>
                      <td>{item.age ?? '-'}</td>
                      <td>{item.city || item.last_seen_city || '-'}</td>
                      <td>{item.status || '-'}</td>
                      <td>
                        <Link to={`/cases/${item.id}`}>View Case</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
