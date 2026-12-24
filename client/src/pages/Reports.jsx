
import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';

export default function Reports() {
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState([]);
  const [turnaround, setTurnaround] = useState([]);
  const [caseId, setCaseId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadReports() {
    setLoading(true);
    setError('');

    try {
      const [dashboardRes, analyticsRes, turnaroundRes] =
        await Promise.all([
          api.get('/reports/dashboard'),
          api.get('/reports/cases-analytics', { params: { format: 'json' } }),
          api.get('/reports/sighting-turnaround', { params: { format: 'json' } }),
        ]);

      setDashboard(dashboardRes.data.data || {});
      setAnalytics(analyticsRes.data.data || []);
      setTurnaround(turnaroundRes.data.data || []);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, []);

  async function downloadReport(endpoint, filename) {
    try {
      const response = await api.get(endpoint, {
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(errMsg(e));
    }
  }

  async function downloadCaseSummary(e) {
    e.preventDefault();

    if (!caseId || Number(caseId) < 1) {
      setError('Enter a valid case ID.');
      return;
    }

    await downloadReport(
      `/reports/case-summary/${Number(caseId)}`,
      `case-summary-${caseId}.pdf`
    );
  }

  function renderValue(value) {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  function renderTable(data) {
    if (!Array.isArray(data) || data.length === 0) {
      return <p>No records available.</p>;
    }

    const columns = Object.keys(data[0]);

    return (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column.replaceAll('_', ' ')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((item, index) => (
              <tr key={item.id || index}>
                {columns.map((column) => (
                  <td key={column}>{renderValue(item[column])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  function renderDashboard() {
    if (!dashboard || typeof dashboard !== 'object') return null;

    const entries = Object.entries(dashboard).filter(
      ([, value]) =>
        value === null ||
        ['string', 'number', 'boolean'].includes(typeof value)
    );

    return (
      <div className="grid">
        {entries.map(([key, value]) => (
          <div className="card" key={key}>
            <p>{key.replaceAll('_', ' ')}</p>
            <h2>{renderValue(value)}</h2>
          </div>
        ))}
      </div>
    );
  }

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Analytics & Reports</h1>
          <p>Monitor missing-person cases and platform performance.</p>
        </div>
        <button className="btn" onClick={loadReports}>
          Refresh
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}

      {loading ? (
        <p>Loading analytics...</p>
      ) : (
        <>
          <section>
            <h2>Platform Overview</h2>
            {renderDashboard()}
          </section>

          <section className="card">
            <h2>Cases Analytics</h2>
            {renderTable(analytics)}
            <button
              className="btn"
              onClick={() =>
                downloadReport(
                  '/reports/cases-analytics',
                  'cases-analytics.csv'
                )
              }
            >
              Download Cases Analytics CSV
            </button>
          </section>

          <section className="card">
            <h2>Sighting Turnaround</h2>
            {renderTable(turnaround)}
            <button
              className="btn"
              onClick={() =>
                downloadReport(
                  '/reports/sighting-turnaround',
                  'sighting-turnaround.csv'
                )
              }
            >
              Download Turnaround CSV
            </button>
          </section>

          <section className="card">
            <h2>Individual Case Summary</h2>
            <form onSubmit={downloadCaseSummary}>
              <div className="form-group">
                <label>Case ID</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={caseId}
                  onChange={(e) => setCaseId(e.target.value)}
                  placeholder="Enter case ID"
                />
              </div>
              <button className="btn">Download PDF Summary</button>
            </form>
          </section>
        </>
      )}
    </main>
  );
}
