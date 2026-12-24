
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';

export default function DuplicateCases() {
  const [caseId, setCaseId] = useState('');
  const [duplicates, setDuplicates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  async function findDuplicates(e) {
    e.preventDefault();

    if (!caseId || Number(caseId) < 1) {
      setError('Please enter a valid case ID.');
      return;
    }

    setLoading(true);
    setError('');
    setSearched(false);
    setDuplicates([]);

    try {
      const response = await api.get(
        `/cases/${Number(caseId)}/duplicates`
      );

      const data = response.data.data;

      const items = Array.isArray(data)
        ? data
        : data?.duplicates || data?.matches || data?.rows || [];

      setDuplicates(items);
      setSearched(true);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }

  function getName(item) {
    return item.full_name ||
      item.person_name ||
      item.missing_person_name ||
      item.name ||
      'Name unavailable';
  }

  function getReference(item) {
    return item.reference_no ||
      item.reference ||
      item.ref ||
      item.id ||
      '-';
  }

  function getSimilarity(item) {
    const raw = item.name_similarity;
    const value = (raw === undefined || raw === null ? null : Number(raw)) ??
      item.similarity_score ??
      item.match_score ??
      item.similarity;

    if (value === undefined || value === null) return '-';

    return typeof value === 'number'
      ? `${Math.round(value * (value <= 1 ? 100 : 1))}%`
      : String(value);
  }

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Duplicate Case Detection</h1>
          <p>
            Identify possible duplicate missing-person cases
            for officer review.
          </p>
        </div>
      </div>

      <section className="card">
        <h2>Find Possible Duplicates</h2>

        <form onSubmit={findDuplicates}>
          <div className="form-group">
            <label>Original Case ID</label>
            <input
              type="number"
              min="1"
              required
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              placeholder="Enter the case ID"
            />
          </div>

          <button className="btn" disabled={loading}>
            {loading ? 'Checking...' : 'Find Duplicates'}
          </button>
        </form>
      </section>

      {error && <div className="alert error">{error}</div>}

      {searched && (
        <section className="card">
          <h2>Possible Matching Cases</h2>

          {duplicates.length === 0 ? (
            <p>No possible duplicate cases were returned.</p>
          ) : (
            <>
              <p>
                {duplicates.length} possible matching case(s) found.
                Please review them before making a decision.
              </p>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Case ID</th>
                      <th>Person Name</th>
                      <th>Age</th>
                      <th>City</th>
                      <th>Status</th>
                      <th>Similarity</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {duplicates.map((item, index) => {
                      const id = item.id || item.case_id;

                      return (
                        <tr key={id || index}>
                          <td>{getReference(item)}</td>
                          <td>{getName(item)}</td>
                          <td>{item.age ?? '-'}</td>
                          <td>
                            {item.city ||
                              item.last_seen_city ||
                              '-'}
                          </td>
                          <td>{item.status || '-'}</td>
                          <td>{getSimilarity(item)}</td>
                          <td>
                            {id ? (
                              <Link to={`/cases/${id}`}>
                                Review Case
                              </Link>
                            ) : (
                              '-'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </main>
  );
}
