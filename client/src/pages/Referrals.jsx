
import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';

export default function Referrals() {
  const [referrals, setReferrals] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    case_id: '',
    to_org_id: '',
    message: '',
  });

  const [myOrgId, setMyOrgId] = useState(null);

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      const [referralRes, orgRes, mineRes] = await Promise.all([
        api.get('/referrals'),
        api.get('/organizations'),
        api.get('/organizations/mine'),
      ]);
      const mine = mineRes.data.data?.id ?? null;
      setMyOrgId(mine);

      setReferrals(referralRes.data.data || []);
      setOrganizations((orgRes.data.data || []).filter((o) => o.id !== mine));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function sendReferral(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setMessage('');

    try {
      await api.post('/referrals', {
        case_id: Number(form.case_id),
        to_org_id: Number(form.to_org_id),
        reason: form.message,
      });

      setMessage('Referral sent successfully.');
      setForm({ case_id: '', to_org_id: '', message: '' });
      await loadData();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function respond(id, status) {
    setError('');
    setMessage('');

    try {
      await api.patch(`/referrals/${id}`, { decision: status });
      setMessage(`Referral ${status.toLowerCase()} successfully.`);
      await loadData();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  const statusClass = (status) => {
    const value = String(status || '').toLowerCase();
    if (value === 'accepted') return 'badge success';
    if (value === 'declined') return 'badge danger';
    return 'badge warning';
  };

  if (loading) return <main className="container"><p>Loading referrals...</p></main>;

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Organization Referrals</h1>
          <p>Send cases to partner organizations and manage incoming referrals.</p>
        </div>
        <button className="btn" onClick={loadData}>Refresh</button>
      </div>

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}

      <section className="card">
        <h2>Send a New Referral</h2>

        <form onSubmit={sendReferral}>
          <div className="form-group">
            <label>Case ID</label>
            <input
              type="number"
              min="1"
              required
              value={form.case_id}
              onChange={(e) => setForm({ ...form, case_id: e.target.value })}
              placeholder="Enter case ID"
            />
          </div>

          <div className="form-group">
            <label>Receiving Organization</label>
            <select
              required
              value={form.to_org_id}
              onChange={(e) => setForm({ ...form, to_org_id: e.target.value })}
            >
              <option value="">Select organization</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Referral Message</label>
            <textarea
              rows="3"
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Explain why this case is being referred..."
            />
          </div>

          <button className="btn" disabled={submitting}>
            {submitting ? 'Sending...' : 'Send Referral'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>All Referrals</h2>

        {referrals.length === 0 ? (
          <p>No referrals found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Case</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Message</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {referrals.map((ref) => (
                  <tr key={ref.id}>
                    <td>{ref.id}</td>
                    <td>{ref.reference_no}</td>
                    <td>{ref.from_org || ref.from_org_name || '-'}</td>
                    <td>{ref.to_org || ref.to_org_name || '-'}</td>
                    <td>{ref.reason || '-'}</td>
                    <td>
                      <span className={statusClass(ref.status)}>
                        {ref.status || 'Pending'}
                      </span>
                    </td>
                    <td>
                      {ref.status === 'pending' && ref.to_org_id === myOrgId && (
                        <div className="actions">
                          <button
                            className="btn small"
                            onClick={() => respond(ref.id, 'accepted')}
                          >
                            Accept
                          </button>
                          <button
                            className="btn small danger"
                            onClick={() => respond(ref.id, 'declined')}
                          >
                            Decline
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
