
import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [accessLogs, setAccessLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('activity');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadLogs() {
    setLoading(true);
    setError('');

    try {
      const [activity, access] = await Promise.all([
        api.get('/audit/logs'),
        api.get('/audit/data-access'),
      ]);

      setLogs(activity.data.data || []);
      setAccessLogs(access.data.data || []);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, []);

  const currentLogs = activeTab === 'activity' ? logs : accessLogs;

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Audit Logs</h1>
          <p>Monitor system activity and sensitive-data access.</p>
        </div>
        <button className="btn" onClick={loadLogs}>Refresh</button>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="actions">
        <button
          className={`btn ${activeTab === 'activity' ? '' : 'secondary'}`}
          onClick={() => setActiveTab('activity')}
        >
          Activity Logs ({logs.length})
        </button>

        <button
          className={`btn ${activeTab === 'access' ? '' : 'secondary'}`}
          onClick={() => setActiveTab('access')}
        >
          Data Access ({accessLogs.length})
        </button>
      </div>

      <section className="card">
        {loading ? (
          <p>Loading audit records...</p>
        ) : currentLogs.length === 0 ? (
          <p>No audit records found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {activeTab === 'activity' ? (
                    <>
                      <th>ID</th>
                      <th>User</th>
                      <th>Action</th>
                      <th>Entity</th>
                      <th>IP Address</th>
                      <th>Date</th>
                    </>
                  ) : (
                    <>
                      <th>ID</th>
                      <th>User</th>
                      <th>Case / Record</th>
                      <th>Access Type</th>
                      <th>Data</th>
                      <th>Date</th>
                    </>
                  )}
                </tr>
              </thead>

              <tbody>
                {currentLogs.map((log, index) => (
                  <tr key={log.id || index}>
                    <td>{log.id || '-'}</td>
                    <td>{log.user_name || log.user_email || log.user_id || '-'}</td>
                    {activeTab === 'activity' ? (
                      <>
                        <td>{log.action || log.event || '-'}</td>
                        <td>{log.entity_type || log.entity || '-'}</td>
                      </>
                    ) : (
                      <>
                        <td>{log.reference_no || log.case_id || '-'}</td>
                        <td>{log.access_type || log.action || '-'}</td>
                      </>
                    )}
                    {activeTab === 'activity' ? <td>{log.ip || '-'}</td> : <td>{log.field_group || '-'}</td>}
                    <td>
                      {log.created_at
                        ? new Date(log.created_at).toLocaleString()
                        : '-'}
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
