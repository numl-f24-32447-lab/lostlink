
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';

const COLORS = {
  navy: '#172f50',
  blue: '#2864c8',
  blueLight: '#edf4ff',
  teal: '#159d91',
  tealLight: '#e9f8f5',
  orange: '#d88a28',
  orangeLight: '#fff5e8',
  red: '#d94b59',
  redLight: '#fff0f1',
  purple: '#8061c8',
  purpleLight: '#f3efff',
  text: '#26364b',
  muted: '#718096',
  border: '#e7edf4',
  background: '#f5f7fb',
  white: '#ffffff',
};

const styles = {
  page: {
    minHeight: '100vh',
    padding: '32px 24px 55px',
    background: COLORS.background,
    color: COLORS.text,
    boxSizing: 'border-box',
  },
  wrapper: {
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '18px',
    marginBottom: '28px',
  },
  eyebrow: {
    color: COLORS.blue,
    fontSize: '11px',
    fontWeight: 800,
    letterSpacing: '1.6px',
    textTransform: 'uppercase',
    marginBottom: '9px',
  },
  heading: {
    color: COLORS.navy,
    fontSize: 'clamp(25px, 3vw, 32px)',
    fontWeight: 850,
    letterSpacing: '-0.8px',
    margin: '0 0 7px',
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: '14px',
    margin: 0,
    lineHeight: 1.6,
  },
  headerDate: {
    padding: '11px 16px',
    border: `1px solid ${COLORS.border}`,
    borderRadius: '10px',
    background: COLORS.white,
    color: COLORS.muted,
    fontSize: '12px',
    fontWeight: 650,
  },
  sectionHeading: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    margin: '30px 0 15px',
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: '17px',
    fontWeight: 800,
    margin: 0,
  },
  sectionDescription: {
    color: COLORS.muted,
    fontSize: '12px',
    margin: '5px 0 0',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
    gap: '16px',
  },
  card: {
    background: COLORS.white,
    border: `1px solid ${COLORS.border}`,
    borderRadius: '13px',
    padding: '20px',
    boxShadow: '0 3px 12px rgba(24, 48, 79, 0.035)',
    minWidth: 0,
    boxSizing: 'border-box',
  },
  chartGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 430px), 1fr))',
    gap: '18px',
    marginTop: '18px',
  },
  chartCard: {
    background: COLORS.white,
    border: `1px solid ${COLORS.border}`,
    borderRadius: '13px',
    padding: '21px',
    minWidth: 0,
    boxShadow: '0 3px 12px rgba(24, 48, 79, 0.035)',
  },
  tableCard: {
    background: COLORS.white,
    border: `1px solid ${COLORS.border}`,
    borderRadius: '13px',
    padding: '21px',
    marginTop: '18px',
    boxShadow: '0 3px 12px rgba(24, 48, 79, 0.035)',
  },
  link: {
    color: COLORS.blue,
    fontSize: '12px',
    fontWeight: 750,
    textDecoration: 'none',
  },
  button: {
    display: 'inline-flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '8px',
    padding: '11px 15px',
    borderRadius: '8px',
    border: '1px solid #dce5f1',
    background: COLORS.white,
    color: COLORS.navy,
    fontSize: '12px',
    fontWeight: 750,
    cursor: 'pointer',
    textDecoration: 'none',
  },
  primaryButton: {
    background: COLORS.blue,
    borderColor: COLORS.blue,
    color: COLORS.white,
  },
  muted: {
    color: COLORS.muted,
    fontSize: '13px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
    fontSize: '12px',
  },
  th: {
    padding: '12px 10px',
    color: COLORS.muted,
    background: '#f7f9fc',
    fontSize: '10px',
    letterSpacing: '0.7px',
    textTransform: 'uppercase',
    borderBottom: `1px solid ${COLORS.border}`,
    whiteSpace: 'nowrap',
  },
  td: {
    padding: '14px 10px',
    borderBottom: `1px solid ${COLORS.border}`,
    color: COLORS.text,
    verticalAlign: 'middle',
  },
};

function SectionHeading({ title, description, action }) {
  return (
    <div style={styles.sectionHeading}>
      <div>
        <h3 style={styles.sectionTitle}>{title}</h3>
        {description && <p style={styles.sectionDescription}>{description}</p>}
      </div>
      {action}
    </div>
  );
}

function Kpi({ label, value, to, color = COLORS.blue, background = COLORS.blueLight, note }) {
  return (
    <div style={styles.card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
        <span style={{
          color: COLORS.muted,
          fontSize: '12px',
          fontWeight: 650,
          lineHeight: 1.5,
        }}>
          {label}
        </span>
        <span style={{
          width: 34,
          height: 34,
          borderRadius: 9,
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          background,
          color,
          fontSize: 17,
          fontWeight: 900,
        }}>
          {label.toLowerCase().includes('user') ? 'U'
            : label.toLowerCase().includes('sighting') ? 'S'
              : label.toLowerCase().includes('resolve') ? 'T'
                : label.toLowerCase().includes('notification') ? 'N'
                  : label.toLowerCase().includes('info') ? 'I' : 'C'}
        </span>
      </div>

      <div style={{
        color: COLORS.navy,
        fontSize: '31px',
        fontWeight: 850,
        letterSpacing: '-1px',
        margin: '13px 0 8px',
      }}>
        {value ?? 0}
      </div>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
      }}>
        <span style={{ color: COLORS.muted, fontSize: '11px' }}>
          {note || 'Current overview'}
        </span>
        {to && <Link to={to} style={styles.link}>View details →</Link>}
      </div>
    </div>
  );
}

function Chart({ title, description, rows = [] }) {
  const safeRows = Array.isArray(rows) ? rows : [];

  return (
    <div style={styles.chartCard}>
      <h3 style={{ color: COLORS.navy, fontSize: '15px', margin: '0 0 5px' }}>
        {title}
      </h3>
      <p style={{ ...styles.muted, margin: '0 0 18px', fontSize: '11px' }}>
        {description}
      </p>

      {safeRows.length === 0 ? (
        <div style={{
          height: 220,
          display: 'grid',
          placeItems: 'center',
          color: COLORS.muted,
          fontSize: '13px',
        }}>
          No chart data available yet.
        </div>
      ) : (
        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={safeRows}
              margin={{ top: 8, right: 8, left: -18, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf1f6" />
              <XAxis
                dataKey="status"
                tick={{ fontSize: 10, fill: COLORS.muted }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 10, fill: COLORS.muted }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#f3f6fb' }}
                contentStyle={{
                  borderRadius: 9,
                  border: `1px solid ${COLORS.border}`,
                  fontSize: 12,
                  boxShadow: '0 4px 15px rgba(0,0,0,0.07)',
                }}
              />
              <Bar
                dataKey="count"
                name="Cases"
                fill={COLORS.blue}
                radius={[5, 5, 0, 0]}
                maxBarSize={48}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div style={{
      padding: '25px 12px',
      textAlign: 'center',
      color: COLORS.muted,
      fontSize: '13px',
    }}>
      {children}
    </div>
  );
}

async function download(path, name) {
  const response = await api.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

function formatRole(role = '') {
  return role.replaceAll('_', ' ');
}

export default function Dashboard() {
  const { user } = useAuth();

  const [d, setD] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState('');

  const isStaff = ['case_officer', 'admin'].includes(user?.role);
  const isAdmin = user?.role === 'admin';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get('/reports/dashboard');
      setD(response.data?.data ?? null);

      if (isStaff) {
        try {
          const statsResponse = await api.get('/stats/resolution');
          setStats(statsResponse.data?.data ?? null);
        } catch {
          setStats(null);
        }
      }
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleDownload(path, name) {
    setDownloadError('');
    setDownloading(name);

    try {
      await download(path, name);
    } catch (err) {
      setDownloadError(errMsg(err));
    } finally {
      setDownloading('');
    }
  }

  const oldestCases = Array.isArray(d?.oldest_open_cases)
    ? d.oldest_open_cases
    : [];

  const casesByStatus = Array.isArray(d?.cases_by_status)
    ? d.cases_by_status
    : [];

  const myCases = Array.isArray(d?.my_cases_by_status)
    ? d.my_cases_by_status
    : [];

  const mySightings = Array.isArray(d?.my_sightings_by_status)
    ? d.my_sightings_by_status
    : [];

  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  if (loading) {
    return (
      <main style={styles.page}>
        <div style={styles.wrapper}>
          <div style={styles.card}>
            <p style={styles.muted}>Loading your dashboard...</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <div style={styles.wrapper}>

        {/* PAGE HEADER */}
        <div style={styles.header}>
          <div>
            <div style={styles.eyebrow}>LOST LINK · MANAGEMENT PORTAL</div>
            <h1 style={styles.heading}>
              Welcome back, {user?.name || 'User'}
            </h1>
            <p style={styles.subtitle}>
              Here's an overview of your platform activity and important updates.
            </p>
          </div>

          <div style={styles.headerDate}>
            {dateLabel}
          </div>
        </div>

        {error && (
          <div style={{
            ...styles.card,
            marginBottom: 20,
            borderColor: '#f0c3c7',
            background: COLORS.redLight,
            color: '#a72e3c',
            fontSize: 13,
          }}>
            <strong>Unable to load dashboard data.</strong>
            <p style={{ margin: '7px 0 12px' }}>{error}</p>
            <button
              type="button"
              style={{ ...styles.button, ...styles.primaryButton }}
              onClick={loadDashboard}
            >
              Try again
            </button>
          </div>
        )}

        {!error && d && isStaff && (
          <>
            {/* STAFF OVERVIEW */}
            <SectionHeading
              title="Platform overview"
              description="A summary of cases, sightings and user activity."
            />

            <div style={styles.kpiGrid}>
              <Kpi
                label="Pending case verification"
                value={d.pending_verification}
                to="/cases"
                color={COLORS.orange}
                background={COLORS.orangeLight}
                note="Cases waiting for review"
              />

              <Kpi
                label="Sightings to review"
                value={d.pending_sightings}
                to="/sightings"
                color={COLORS.blue}
                background={COLORS.blueLight}
                note="Require verification"
              />

              <Kpi
                label="Overdue reviews"
                value={d.overdue_reviews}
                color={COLORS.red}
                background={COLORS.redLight}
                note="Reviews older than 2 days"
              />

              {d.users && (
                <Kpi
                  label="Users awaiting approval"
                  value={d.users.pending_verifications}
                  to="/admin"
                  color={COLORS.purple}
                  background={COLORS.purpleLight}
                  note="Account verification queue"
                />
              )}

              {d.users && (
                <Kpi
                  label="Total registered users"
                  value={d.users.total}
                  color={COLORS.teal}
                  background={COLORS.tealLight}
                  note="Platform users"
                />
              )}

              {stats && (
                <Kpi
                  label="Average days to resolve"
                  value={stats.avg_days_to_resolve ?? '—'}
                  color={COLORS.teal}
                  background={COLORS.tealLight}
                  note="Resolution performance"
                />
              )}
            </div>

            {/* CHART */}
            <SectionHeading
              title="Case analytics"
              description="Understand the current distribution of missing-person cases."
            />

            <Chart
              title="Cases by status"
              description="Number of cases in each reported status."
              rows={casesByStatus}
            />

            {/* OLD OPEN CASES */}
            <div style={styles.tableCard}>
              <SectionHeading
                title="Oldest open cases"
                description="Cases that may need additional attention."
                action={
                  <Link to="/cases" style={styles.link}>
                    View all cases →
                  </Link>
                }
              />

              {oldestCases.length === 0 ? (
                <EmptyState>No open cases requiring attention.</EmptyState>
              ) : (
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Reference</th>
                        <th style={styles.th}>Status</th>
                        <th style={styles.th}>Days open</th>
                        <th style={styles.th}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {oldestCases.map((c) => (
                        <tr key={c.reference_no}>
                          <td style={{ ...styles.td, fontWeight: 750 }}>
                            {c.reference_no}
                          </td>
                          <td style={styles.td}>
                            <span style={{
                              display: 'inline-block',
                              padding: '5px 9px',
                              borderRadius: 20,
                              background: COLORS.blueLight,
                              color: COLORS.blue,
                              fontSize: 10,
                              fontWeight: 750,
                            }}>
                              {c.status}
                            </span>
                          </td>
                          <td style={styles.td}>
                            {c.days_open} days
                          </td>
                          <td style={styles.td}>
                            <Link
                              to={`/cases/${c.id || c.case_id}`}
                              style={styles.link}
                            >
                              Review →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* REPORT DOWNLOADS */}
            <div style={styles.tableCard}>
              <SectionHeading
                title="Reports and exports"
                description="Download operational reports for analysis and record keeping."
              />

              {downloadError && (
                <p style={{ color: COLORS.red, fontSize: 12 }}>
                  {downloadError}
                </p>
              )}

              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
              }}>
                <button
                  type="button"
                  style={styles.button}
                  disabled={!!downloading}
                  onClick={() => handleDownload(
                    '/reports/sighting-turnaround',
                    'sighting-turnaround.csv'
                  )}
                >
                  {downloading === 'sighting-turnaround.csv'
                    ? 'Downloading...'
                    : '↓ Sighting turnaround CSV'}
                </button>

                <button
                  type="button"
                  style={styles.button}
                  disabled={!!downloading}
                  onClick={() => handleDownload(
                    '/reports/cases-analytics',
                    'cases-analytics.csv'
                  )}
                >
                  {downloading === 'cases-analytics.csv'
                    ? 'Downloading...'
                    : '↓ Cases analytics CSV'}
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    style={styles.button}
                    disabled={!!downloading}
                    onClick={() => handleDownload(
                      '/reports/org-workload',
                      'org-workload.csv'
                    )}
                  >
                    {downloading === 'org-workload.csv'
                      ? 'Downloading...'
                      : '↓ Organization workload CSV'}
                  </button>
                )}
              </div>
            </div>

            {/* QUICK ACTIONS */}
            <SectionHeading
              title="Quick actions"
              description="Jump directly to important management areas."
            />

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
            }}>
              <Link to="/cases" style={{ ...styles.button, ...styles.primaryButton }}>
                Review cases →
              </Link>

              <Link to="/sightings" style={styles.button}>
                Review sightings →
              </Link>

              {isAdmin && (
                <Link to="/admin" style={styles.button}>
                  Manage users →
                </Link>
              )}

              <Link to="/reports" style={styles.button}>
                Open reports →
              </Link>

              <Link to="/flags" style={styles.button}>
                Manage flags →
              </Link>

              <Link to="/audit-logs" style={styles.button}>
                Audit activity →
              </Link>
            </div>
          </>
        )}

        {!error && d && !isStaff && (
          <>
            {/* MEMBER OVERVIEW */}
            <SectionHeading
              title="Your activity"
              description="Stay updated on your cases, sightings and notifications."
            />

            <div style={styles.kpiGrid}>
              <Kpi
                label="Pending information requests"
                value={d.pending_info_requests}
                to="/notifications"
                color={COLORS.orange}
                background={COLORS.orangeLight}
                note="Require your attention"
              />

              <Kpi
                label="Unread notifications"
                value={d.unread_notifications}
                to="/notifications"
                color={COLORS.blue}
                background={COLORS.blueLight}
                note="Platform updates"
              />
            </div>

            <div style={styles.chartGrid}>
              <Chart
                title="My cases by status"
                description="Your case progress."
                rows={myCases}
              />

              <Chart
                title="My sightings by status"
                description="Your submitted sighting activity."
                rows={mySightings}
              />
            </div>

            <SectionHeading
              title="Quick actions"
              description="Continue with your activities."
            />

            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
            }}>
              <Link to="/cases" style={{ ...styles.button, ...styles.primaryButton }}>
                View my cases →
              </Link>

              <Link to="/notifications" style={styles.button}>
                Notifications →
              </Link>

              <Link to="/map" style={styles.button}>
                Open map →
              </Link>

              {user?.role === 'family_reporter' && (
                <Link to="/cases/new" style={styles.button}>
                  Report missing person →
                </Link>
              )}

              {user?.role === 'volunteer' && (
                <Link to="/tasks" style={styles.button}>
                  View tasks →
                </Link>
              )}

              {user?.role === 'org_partner' && (
                <Link to="/referrals" style={styles.button}>
                  Manage referrals →
                </Link>
              )}
            </div>
          </>
        )}

        {!error && !d && (
          <div style={styles.card}>
            <h3 style={{ color: COLORS.navy }}>Dashboard data unavailable</h3>
            <p style={styles.muted}>
              The server did not return dashboard data. Please try again.
            </p>
            <button
              type="button"
              style={{ ...styles.button, ...styles.primaryButton }}
              onClick={loadDashboard}
            >
              Reload dashboard
            </button>
          </div>
        )}

        <footer style={{
          borderTop: `1px solid ${COLORS.border}`,
          marginTop: 35,
          paddingTop: 18,
          color: COLORS.muted,
          fontSize: 11,
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}>
          <span>Lost Link · Missing Persons & Family Reunification Platform</span>
          <span>Secure management portal</span>
        </footer>
      </div>
    </main>
  );
}
