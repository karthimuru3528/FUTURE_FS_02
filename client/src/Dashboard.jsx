
import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';
import LeadDetail from './LeadDetail.jsx';
import KanbanBoard from './KanbanBoard.jsx';
import AdminSettings from './AdminSettings.jsx';

const STATUSES = ['new', 'contacted', 'converted'];

const dateKey = date => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const monthName = date =>
  date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

export default function Dashboard({ onLogout }) {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({});
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [analytics, setAnalytics] = useState({
    daily: [],
    monthly: [],
    sources: []
  });

  const [sourceAnalysis, setSourceAnalysis] = useState([]);

  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [readNotifications, setReadNotifications] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('crm_read_notifications') || '[]'
      );
    } catch {
      return [];
    }
  });

  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    source: 'manual'
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // FOLLOW-UP CALENDAR STATE
  const [calendarMonth, setCalendarMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [selectedDate, setSelectedDate] = useState(dateKey(new Date()));
  const [calendarFilter, setCalendarFilter] = useState('all');
  const [followUps, setFollowUps] = useState([]);
  const [calendarLoading, setCalendarLoading] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => setToast(null), 3000);

    return () => clearTimeout(timer);
  }, [toast]);

  // LOAD DASHBOARD DATA
  const load = useCallback(async () => {
    setLoading(true);

    try {
      const p = new URLSearchParams({
        ...(status && { status }),
        ...(q && { q })
      });

      const [l, s, a] = await Promise.all([
        api('/leads?' + p),
        api('/leads/stats'),
        api('/leads/analytics')
      ]);

      setLeads(l);
      setStats(s);

      setAnalytics(a || {
        daily: [],
        monthly: [],
        sources: []
      });

      setError('');
    } catch (e) {
      setError(e.message);
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [status, q, showToast]);

  useEffect(() => {
    const timer = setTimeout(load, 250);

    return () => clearTimeout(timer);
  }, [load]);

  // LOAD SOURCE ANALYSIS
  const loadSourceAnalysis = useCallback(async () => {
    try {
      const result = await api('/leads/source-analysis');

      setSourceAnalysis(
        Array.isArray(result) ? result : []
      );
    } catch (e) {
      console.error('Source analysis:', e.message);
    }
  }, []);

  // LOAD NOTIFICATIONS
  const loadNotifications = useCallback(async () => {
    setNotificationsLoading(true);

    try {
      const result = await api('/leads/notifications');

      setNotifications(
        Array.isArray(result) ? result : []
      );
    } catch (e) {
      showToast(
        e.message || 'Could not load notifications',
        'error'
      );
    } finally {
      setNotificationsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSourceAnalysis();
    loadNotifications();
  }, [loadSourceAnalysis, loadNotifications]);

  // UNREAD NOTIFICATION COUNT
  const unreadCount = notifications.filter(
    item =>
      !readNotifications.includes(
        `${item.type}-${item.leadId}-${item.followUpId || item.date}`
      )
  ).length;

  // MARK ALL NOTIFICATIONS AS READ
  const markAllNotificationsRead = () => {
    const ids = notifications.map(item =>
      `${item.type}-${item.leadId}-${item.followUpId || item.date}`
    );

    const updated = [
      ...new Set([...readNotifications, ...ids])
    ];

    setReadNotifications(updated);

    localStorage.setItem(
      'crm_read_notifications',
      JSON.stringify(updated)
    );
  };

  // OPEN LEAD FROM A NOTIFICATION
  const openNotification = item => {
    if (item.leadId) {
      setOpenId(item.leadId);
      setNotificationsOpen(false);
    }
  };

  // LOAD FOLLOW-UPS FOR THE SELECTED MONTH
  const loadCalendar = useCallback(async () => {
    setCalendarLoading(true);

    try {
      const year = calendarMonth.getFullYear();
      const month = calendarMonth.getMonth();

      const from = dateKey(new Date(year, month, 1));
      const to = dateKey(new Date(year, month + 1, 0));

      const params = new URLSearchParams({
        from,
        to,
        status: calendarFilter
      });

      const result = await api(
        '/leads/followups?' + params
      );

      setFollowUps(
        Array.isArray(result) ? result : []
      );
    } catch (e) {
      showToast(
        e.message || 'Could not load follow-ups',
        'error'
      );
    } finally {
      setCalendarLoading(false);
    }
  }, [calendarMonth, calendarFilter, showToast]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const changeMonth = direction => {
    const next = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth() + direction,
      1
    );

    setCalendarMonth(next);
    setSelectedDate(dateKey(next));
  };

  // COMPLETE OR UNDO FOLLOW-UP
  const completeFollowUp = async item => {
    try {
      await api(
        `/leads/${item.lead._id}/followups/${item._id}`,
        {
          method: 'PATCH',
          body: { done: !item.done }
        }
      );

      showToast(
        item.done
          ? 'Follow-up marked as pending'
          : 'Follow-up completed!'
      );

      loadCalendar();
      load();
      loadNotifications();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  // CHANGE LEAD STATUS
  const changeStatus = async (id, newStatus) => {
    try {
      await api('/leads/' + id, {
        method: 'PATCH',
        body: { status: newStatus }
      });

      showToast('Lead status updated successfully!');

      await Promise.all([
        load(),
        loadSourceAnalysis(),
        loadNotifications()
      ]);
    } catch (e) {
      setError(e.message);
      showToast(e.message, 'error');
      throw e;
    }
  };

  // DELETE LEAD
  const remove = async id => {
    if (
      !window.confirm(
        'Are you sure you want to delete this lead permanently?'
      )
    ) {
      return;
    }

    try {
      await api('/leads/' + id, {
        method: 'DELETE'
      });

      showToast('Lead deleted successfully!');

      load();
      loadCalendar();
      loadNotifications();
      loadSourceAnalysis();
    } catch (e) {
      setError(e.message);
      showToast(e.message, 'error');
    }
  };

  // ADD LEAD
  const add = async e => {
    e.preventDefault();

    try {
      await api('/leads', {
        method: 'POST',
        body: form
      });

      setForm({
        name: '',
        email: '',
        source: 'manual'
      });

      setAdding(false);

      showToast('New lead added successfully!');

      load();
      loadNotifications();
      loadSourceAnalysis();
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    }
  };

  // EXPORT CURRENTLY FILTERED LEADS AS CSV
  
// EXPORT CURRENTLY FILTERED LEADS AS CSV

// EXPORT CURRENTLY FILTERED LEADS AS CSV
const exportLeads = async () => {
  setExporting(true);

  try {
    const params = new URLSearchParams();

    if (status) params.set('status', status);
    if (q) params.set('q', q);

    const baseURL = import.meta.env.VITE_API_URL || '';

    const response = await fetch(
      `${baseURL}/api/leads/export.csv?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('crm_token') || ''}`
        }
      }
    );

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error || 'CSV export failed.');
    }

    const blob = await response.blob();

    if (!blob.size) {
      throw new Error('The CSV file is empty.');
    }

    const csvBlob = new Blob(
      ['\uFEFF', blob],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(csvBlob);
    const link = document.createElement('a');

    const filename =
      `leadflow-leads-${new Date().toISOString().slice(0, 10)}.csv`;

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    // Release the URL after the browser has had time to process it.
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 15000);

    showToast('CSV export started. Check your browser downloads.');

  } catch (error) {
    console.error('CSV export error:', error);
    showToast(error.message, 'error');
  } finally {
    setExporting(false);
  }
};



  // DASHBOARD CALCULATIONS
  const total = stats.total || 0;
  const converted = stats.converted || 0;

  const conversionRate = total
    ? ((converted / total) * 100).toFixed(1)
    : 0;

  const pipeline = [
    {
      name: 'New Leads',
      value: stats.new || 0,
      color: '#6366f1'
    },
    {
      name: 'Contacted',
      value: stats.contacted || 0,
      color: '#f59e0b'
    },
    {
      name: 'Converted',
      value: converted,
      color: '#10b981'
    }
  ];

  // CALENDAR GRID
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(
    year,
    month + 1,
    0
  ).getDate();

  const calendarCells = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from(
      { length: daysInMonth },
      (_, i) => i + 1
    )
  ];

  const selectedFollowUps = followUps.filter(
    item => dateKey(item.dueDate) === selectedDate
  );

  const upcomingCount = followUps.filter(
    item =>
      !item.done &&
      new Date(item.dueDate) >= new Date()
  ).length;

  const overdueCount = followUps.filter(
    item =>
      !item.done &&
      new Date(item.dueDate) < new Date()
  ).length;

  const today = dateKey(new Date());

  return (
    <div className="shell">

      {toast && (
        <div
          className={`toast ${toast.type}`}
          role="status"
        >
          {toast.type === 'success' ? '✓' : '⚠'} {toast.message}
        </div>
      )}

      {/* HEADER */}
      <header className="dashboard-header">
        <div className="brand-lockup">
          <div className="brand-logo">LF</div>

          <div className="brand-info">
            <h1>
              LeadFlow <span>CRM</span>
            </h1>

            <p className="muted">
              Client Relationship Management
            </p>
          </div>
        </div>

        <div className="row">

          {/* NOTIFICATION BELL */}
          <div className="notification-wrapper">
            <button
              type="button"
              className="notification-bell"
              onClick={() => {
                setNotificationsOpen(!notificationsOpen);

                if (!notificationsOpen) {
                  loadNotifications();
                }
              }}
              aria-label="Open notifications"
            >
              🔔

              {unreadCount > 0 && (
                <span className="notification-count">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="notification-panel">

                <div className="notification-panel-header">
                  <div>
                    <h3>Notifications</h3>

                    <p className="muted">
                      {unreadCount} unread notification(s)
                    </p>
                  </div>

                  <button
                    type="button"
                    className="notification-close"
                    onClick={() =>
                      setNotificationsOpen(false)
                    }
                  >
                    ×
                  </button>
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="mark-read-button"
                    onClick={markAllNotificationsRead}
                  >
                    Mark all as read
                  </button>
                )}

                <div className="notification-list">
                  {notificationsLoading ? (
                    <p className="muted notification-empty">
                      Loading notifications...
                    </p>
                  ) : notifications.length === 0 ? (
                    <div className="notification-empty">
                      <span>🎉</span>
                      <p>No notifications right now.</p>
                    </div>
                  ) : (
                    notifications.map((item, index) => {
                      const notificationId =
                        `${item.type}-${item.leadId}-${item.followUpId || item.date}`;

                      const isRead =
                        readNotifications.includes(notificationId);

                      return (
                        <button
                          type="button"
                          key={notificationId + index}
                          className={[
                            'notification-item',
                            isRead ? 'read' : 'unread'
                          ].join(' ')}
                          onClick={() =>
                            openNotification(item)
                          }
                        >
                          <span className="notification-icon">
                            {item.type === 'new_lead'
                              ? '🆕'
                              : '⚠️'}
                          </span>

                          <span className="notification-content">
                            <strong>{item.title}</strong>
                            <span>{item.message}</span>

                            <small>
                              {item.date
                                ? new Date(
                                    item.date
                                  ).toLocaleString()
                                : ''}
                            </small>
                          </span>

                          {!isRead && (
                            <span className="notification-unread-dot" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                <button
                  type="button"
                  className="notification-refresh"
                  onClick={loadNotifications}
                >
                  ↻ Refresh notifications
                </button>
              </div>
            )}
          </div>

          {/* ADMIN SETTINGS BUTTON */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
          >
            ⚙️ Settings
          </button>

          <button
            className="primary"
            onClick={() => setAdding(!adding)}
          >
            + Add Lead
          </button>

          <button onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>

      {/* OVERVIEW */}
      <section className="analytics-heading">
        <div>
          <h2>Overview</h2>

          <p className="muted">
            Track your leads and business performance.
          </p>
        </div>
      </section>

      {/* STATISTICS */}
      <section className="stats">

        <div className="stat analytics-card">
          <span className="stat-icon">📊</span>
          <span>Total Leads</span>
          <b>{total}</b>
          <small>All received leads</small>
        </div>

        <div className="stat analytics-card">
          <span className="stat-icon">🆕</span>
          <span>New Leads</span>
          <b>{stats.new || 0}</b>
          <small>Awaiting contact</small>
        </div>

        <div className="stat analytics-card">
          <span className="stat-icon">📞</span>
          <span>Contacted</span>
          <b>{stats.contacted || 0}</b>
          <small>Leads contacted</small>
        </div>

        <div className="stat analytics-card">
          <span className="stat-icon">🎯</span>
          <span>Converted</span>
          <b>{converted}</b>
          <small>Successful conversions</small>
        </div>

        <div className="stat analytics-card">
          <span className="stat-icon">⏰</span>
          <span>Follow-ups Due</span>
          <b>{stats.followUpsDue || 0}</b>
          <small>Require attention</small>
        </div>

        <div className="stat analytics-card conversion-card">
          <span className="stat-icon">📈</span>
          <span>Conversion Rate</span>
          <b>{conversionRate}%</b>
          <small>Converted / Total Leads</small>
        </div>

      </section>

      {/* LEAD PIPELINE */}
      <section className="analytics-panel">
        <div className="analytics-panel-heading">
          <div>
            <h2>Lead Pipeline</h2>

            <p className="muted">
              Distribution of leads by current status
            </p>
          </div>

          <span className="chart-label">
            Live Statistics
          </span>
        </div>

        <div className="pipeline-chart">
          {pipeline.map(item => {
            const percentage = total
              ? (item.value / total) * 100
              : 0;

            return (
              <div
                className="pipeline-item"
                key={item.name}
              >
                <div className="pipeline-info">
                  <span>
                    <span
                      className="pipeline-dot"
                      style={{
                        backgroundColor: item.color
                      }}
                    />

                    {item.name}
                  </span>

                  <strong>
                    {item.value} ({percentage.toFixed(1)}%)
                  </strong>
                </div>

                <div className="pipeline-track">
                  <div
                    className="pipeline-fill"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: item.color
                    }}
                  />
                </div>
              </div>
            );
          })}

          {!total && (
            <p className="muted">
              Add leads to see your analytics.
            </p>
          )}
        </div>
      </section>

      {/* KANBAN LEAD PIPELINE */}
      <KanbanBoard
        leads={leads}
        onStatusChange={changeStatus}
        onOpenLead={setOpenId}
      />

      {/* ADVANCED ANALYTICS */}
      <section className="advanced-analytics">

        <div className="analytics-panel-heading advanced-heading">
          <div>
            <h2>Performance Analytics</h2>

            <p className="muted">
              Lead activity over the last 30 days and monthly results
            </p>
          </div>

          <span className="chart-label">
            Live data
          </span>
        </div>

        <div className="analytics-grid">

          {/* DAILY LEAD ACTIVITY */}
          <div className="analytics-panel trend-panel">
            <h3>Leads received · Last 30 days</h3>

            <p className="muted analytics-subtitle">
              Daily lead submissions
            </p>

            {analytics.daily?.length ? (
              <div
                className="daily-chart"
                role="img"
                aria-label="Daily leads received over the last 30 days"
              >
                {analytics.daily.map(day => {
                  const count = day.count ?? day.leads ?? 0;

                  const max = Math.max(
                    1,
                    ...analytics.daily.map(
                      x => x.count ?? x.leads ?? 0
                    )
                  );

                  return (
                    <div
                      className="daily-bar-column"
                      key={day.date}
                      title={`${day.date}: ${count} leads`}
                    >
                      <span className="daily-bar-value">
                        {count || ''}
                      </span>

                      <div className="daily-bar-track">
                        <div
                          className="daily-bar"
                          style={{
                            height: `${Math.max(
                              count ? 8 : 2,
                              count / max * 100
                            )}%`
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted">
                No lead activity available yet.
              </p>
            )}

            <div className="chart-axis-labels">
              <span>30 days ago</span>
              <span>Today</span>
            </div>
          </div>

          {/* LEAD SOURCES OVERVIEW */}
          <div className="analytics-panel source-panel">
            <h3>Lead sources</h3>

            <p className="muted analytics-subtitle">
              Where your leads come from
            </p>

            {analytics.sources?.length ? (
              analytics.sources.map(item => {
                const max = Math.max(
                  1,
                  ...analytics.sources.map(x => x.count)
                );

                return (
                  <div
                    className="source-row"
                    key={item.source}
                  >
                    <div className="source-row-label">
                      <span>
                        {item.source || 'Unknown'}
                      </span>

                      <strong>{item.count}</strong>
                    </div>

                    <div className="source-track">
                      <div
                        className="source-fill"
                        style={{
                          width: `${item.count / max * 100}%`
                        }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="muted">
                No source data available yet.
              </p>
            )}
          </div>
        </div>

        {/* MONTHLY PERFORMANCE */}
        <div className="analytics-panel monthly-panel">
          <div className="section-title-row">
            <div>
              <h3>Monthly Performance</h3>

              <p className="muted analytics-subtitle">
                New leads and successful conversions · Last 6 months
              </p>
            </div>

            <span className="monthly-period-badge">
              6 MONTHS
            </span>
          </div>

          {analytics.monthly?.length ? (
            <div className="monthly-table-wrap">
              <table className="monthly-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>New leads</th>
                    <th>Converted</th>
                    <th>Conversion rate</th>
                  </tr>
                </thead>

                <tbody>
                  {analytics.monthly.map(item => {
                    const newLeads = Number(
                      item.newLeads ?? item.leads ?? 0
                    );

                    const conversions = Number(
                      item.conversions ?? item.converted ?? 0
                    );

                    const rate = item.conversionRate != null
                      ? Number(item.conversionRate)
                      : newLeads > 0
                        ? (conversions / newLeads) * 100
                        : 0;

                    return (
                      <tr key={item.month}>
                        <td>
                          <strong>{item.month}</strong>
                        </td>

                        <td>
                          <span className="monthly-number">
                            {newLeads}
                          </span>
                        </td>

                        <td>
                          <span className="monthly-converted">
                            {conversions}
                          </span>
                        </td>

                        <td>
                          <span className="monthly-rate">
                            {rate.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="monthly-empty">
              <span>📈</span>

              <p>
                No monthly performance data available yet.
              </p>

              <small>
                Monthly results will appear when leads are received.
              </small>
            </div>
          )}
        </div>
      </section>

      {/* DETAILED LEAD SOURCE ANALYSIS */}
      <section className="analytics-panel source-analysis-section">

        <div className="source-analysis-header">
          <div className="source-analysis-title">
            <div className="source-analysis-icon">
              🎯
            </div>

            <div>
              <h2>Lead Source Analysis</h2>

              <p className="muted">
                Discover which channels bring the most valuable leads.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="source-refresh-button"
            onClick={loadSourceAnalysis}
          >
            <span>↻</span> Refresh
          </button>
        </div>

        {sourceAnalysis.length === 0 ? (
          <div className="source-analysis-empty">
            <div className="source-empty-icon">
              📊
            </div>

            <h3>No source data yet</h3>

            <p>
              Add leads with different sources to compare their performance.
            </p>
          </div>
        ) : (
          <>
            {/* SOURCE PERFORMANCE CARDS */}
            <div className="source-analysis-summary">
              <div className="source-summary-heading">
                <div>
                  <h3>Channel Performance</h3>

                  <p className="muted">
                    Compare lead quality and conversion results by source.
                  </p>
                </div>

                <span className="source-count-badge">
                  {sourceAnalysis.length}{' '}
                  {sourceAnalysis.length === 1
                    ? 'source'
                    : 'sources'}
                </span>
              </div>

              <div className="source-analysis-cards">
                {sourceAnalysis.map((item, index) => {
                  const total = Number(item.total || 0);
                  const newLeads = Number(item.newLeads || 0);
                  const contacted = Number(item.contacted || 0);
                  const convertedLeads = Number(item.converted || 0);

                  const rate = total > 0
                    ? Number(item.conversionRate || 0)
                    : 0;

                  const safeRate = Math.min(
                    100,
                    Math.max(0, rate)
                  );

                  const sourceName = item.source || 'Unknown';

                  const sourceInitial = sourceName
                    .trim()
                    .charAt(0)
                    .toUpperCase() || '?';

                  return (
                    <article
                      className="source-performance-card"
                      key={sourceName}
                      style={{
                        '--source-index': index
                      }}
                    >
                      <div className="source-card-top">
                        <div className="source-card-identity">
                          <div className="source-avatar">
                            {sourceInitial}
                          </div>

                          <div className="source-card-name">
                            <span className="source-label">
                              LEAD SOURCE
                            </span>

                            <h3>{sourceName}</h3>
                          </div>
                        </div>

                        <span
                          className={[
                            'source-conversion-badge',
                            safeRate >= 50
                              ? 'high'
                              : safeRate > 0
                                ? 'medium'
                                : 'low'
                          ].join(' ')}
                        >
                          {rate.toFixed(1)}% conversion
                        </span>
                      </div>

                      <div className="source-total-area">
                        <div>
                          <strong className="source-total-number">
                            {total}
                          </strong>

                          <span className="source-total-label">
                            Total leads generated
                          </span>
                        </div>

                        <div className="source-converted-highlight">
                          <span>🎯</span>

                          <div>
                            <strong>{convertedLeads}</strong>
                            <small>Converted</small>
                          </div>
                        </div>
                      </div>

                      <div className="source-progress-area">
                        <div className="source-progress-heading">
                          <span>Conversion performance</span>
                          <strong>{rate.toFixed(1)}%</strong>
                        </div>

                        <div
                          className="source-progress-track"
                          role="progressbar"
                          aria-valuenow={safeRate}
                          aria-valuemin="0"
                          aria-valuemax="100"
                          aria-label={`${sourceName} conversion rate`}
                        >
                          <div
                            className="source-progress-fill"
                            style={{
                              width: `${safeRate}%`
                            }}
                          />
                        </div>
                      </div>

                      <div className="source-status-breakdown">
                        <div className="source-status-item">
                          <span className="source-status-dot new-dot" />
                          <span>New</span>
                          <strong>{newLeads}</strong>
                        </div>

                        <div className="source-status-item">
                          <span className="source-status-dot contacted-dot" />
                          <span>Contacted</span>
                          <strong>{contacted}</strong>
                        </div>

                        <div className="source-status-item">
                          <span className="source-status-dot converted-dot" />
                          <span>Converted</span>
                          <strong>{convertedLeads}</strong>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            {/* DETAILED SOURCE COMPARISON */}
            <div className="source-comparison">
              <div className="source-comparison-heading">
                <div>
                  <h3>Detailed Source Breakdown</h3>

                  <p className="muted">
                    Complete comparison of all lead acquisition channels.
                  </p>
                </div>
              </div>

              <div className="monthly-table-wrap source-analysis-table">
                <table className="monthly-table source-detail-table">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>Total leads</th>
                      <th>New</th>
                      <th>Contacted</th>
                      <th>Converted</th>
                      <th>Conversion rate</th>
                    </tr>
                  </thead>

                  <tbody>
                    {sourceAnalysis.map(item => {
                      const rate = Number(
                        item.conversionRate || 0
                      );

                      return (
                        <tr key={item.source}>
                          <td>
                            <div className="source-table-name">
                              <span className="source-table-dot" />

                              <strong>
                                {item.source || 'Unknown'}
                              </strong>
                            </div>
                          </td>

                          <td>
                            <strong>
                              {Number(item.total || 0)}
                            </strong>
                          </td>

                          <td>
                            {Number(item.newLeads || 0)}
                          </td>

                          <td>
                            {Number(item.contacted || 0)}
                          </td>

                          <td>
                            <span className="source-table-converted">
                              {Number(item.converted || 0)}
                            </span>
                          </td>

                          <td>
                            <span
                              className={[
                                'source-rate-badge',
                                rate >= 50
                                  ? 'high'
                                  : rate > 0
                                    ? 'medium'
                                    : 'low'
                              ].join(' ')}
                            >
                              {rate.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>

      {/* FOLLOW-UP CALENDAR */}
      <section className="analytics-panel followup-section">

        <div className="analytics-panel-heading">
          <div>
            <h2>📅 Follow-up Planner</h2>

            <p className="muted">
              Schedule, track and manage your client follow-ups.
            </p>
          </div>

          <span className="chart-label">
            Reminders
          </span>
        </div>

        <div className="followup-summary">

          <div className="followup-summary-card">
            <span>📌 Total this month</span>
            <strong>{followUps.length}</strong>
          </div>

          <div className="followup-summary-card">
            <span>🔔 Upcoming</span>
            <strong>{upcomingCount}</strong>
          </div>

          <div className="followup-summary-card overdue">
            <span>⚠️ Overdue</span>
            <strong>{overdueCount}</strong>
          </div>

        </div>

        <div className="followup-toolbar">

          <div className="calendar-month-controls">

            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Previous month"
            >
              ←
            </button>

            <h3>{monthName(calendarMonth)}</h3>

            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Next month"
            >
              →
            </button>

            <button
              type="button"
              onClick={() => {
                const now = new Date();

                setCalendarMonth(
                  new Date(
                    now.getFullYear(),
                    now.getMonth(),
                    1
                  )
                );

                setSelectedDate(dateKey(now));
              }}
            >
              Today
            </button>

          </div>

          <select
            value={calendarFilter}
            onChange={e =>
              setCalendarFilter(e.target.value)
            }
            aria-label="Filter follow-ups"
          >
            <option value="all">All follow-ups</option>
            <option value="upcoming">Upcoming</option>
            <option value="overdue">Overdue</option>
            <option value="completed">Completed</option>
          </select>

        </div>

        <div className="followup-calendar">

          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div
              className="calendar-weekday"
              key={day}
            >
              {day}
            </div>
          ))}

          {calendarCells.map((day, index) => {
            if (!day) {
              return (
                <div
                  className="calendar-empty"
                  key={`empty-${index}`}
                />
              );
            }

            const cellDate = dateKey(
              new Date(year, month, day)
            );

            const dayItems = followUps.filter(
              item => dateKey(item.dueDate) === cellDate
            );

            const hasOverdue = dayItems.some(
              item =>
                !item.done &&
                new Date(item.dueDate) < new Date()
            );

            const hasUpcoming = dayItems.some(
              item =>
                !item.done &&
                new Date(item.dueDate) >= new Date()
            );

            return (
              <button
                type="button"
                key={cellDate}
                className={[
                  'calendar-day',
                  selectedDate === cellDate ? 'selected' : '',
                  today === cellDate ? 'today' : ''
                ].join(' ')}
                onClick={() =>
                  setSelectedDate(cellDate)
                }
              >
                <span>{day}</span>

                {dayItems.length > 0 && (
                  <span className="calendar-day-count">
                    {dayItems.length}
                  </span>
                )}

                <span className="calendar-day-indicators">
                  {hasUpcoming && (
                    <i className="calendar-dot upcoming-dot" />
                  )}

                  {hasOverdue && (
                    <i className="calendar-dot overdue-dot" />
                  )}

                  {dayItems.some(item => item.done) && (
                    <i className="calendar-dot completed-dot" />
                  )}
                </span>
              </button>
            );
          })}

        </div>

        <div className="calendar-legend">
          <span>
            <i className="calendar-dot upcoming-dot" />
            Upcoming
          </span>

          <span>
            <i className="calendar-dot overdue-dot" />
            Overdue
          </span>

          <span>
            <i className="calendar-dot completed-dot" />
            Completed
          </span>
        </div>

        <div className="followup-list">

          <div className="followup-list-heading">
            <div>
              <h3>
                Follow-ups for{' '}
                {new Date(
                  selectedDate + 'T12:00:00'
                ).toLocaleDateString(
                  'en-US',
                  {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  }
                )}
              </h3>

              <p className="muted">
                {selectedFollowUps.length} reminder(s)
              </p>
            </div>
          </div>

          {calendarLoading ? (
            <p className="muted">
              Loading reminders...
            </p>
          ) : selectedFollowUps.length === 0 ? (
            <div className="followup-empty">
              <span>📭</span>
              <p>
                No follow-ups scheduled for this date.
              </p>
            </div>
          ) : (
            selectedFollowUps.map(item => {
              const isOverdue =
                !item.done &&
                new Date(item.dueDate) < new Date();

              return (
                <div
                  className={[
                    'followup-item',
                    item.done ? 'followup-completed' : '',
                    isOverdue ? 'followup-overdue' : ''
                  ].join(' ')}
                  key={item._id}
                >
                  <div className="followup-item-main">

                    <div className="followup-item-title">
                      <strong>{item.text}</strong>

                      <span
                        className={[
                          'followup-status',
                          item.done
                            ? 'completed'
                            : isOverdue
                              ? 'overdue'
                              : 'upcoming'
                        ].join(' ')}
                      >
                        {item.done
                          ? 'Completed'
                          : isOverdue
                            ? 'Overdue'
                            : 'Upcoming'}
                      </span>
                    </div>

                    <p className="followup-lead">
                      Lead:{' '}

                      <button
                        type="button"
                        className="followup-lead-link"
                        onClick={() =>
                          setOpenId(item.lead._id)
                        }
                      >
                        {item.lead.name}
                      </button>
                    </p>

                    <small>
                      {new Date(
                        item.dueDate
                      ).toLocaleString()}
                    </small>
                  </div>

                  <button
                    type="button"
                    className={
                      item.done
                        ? 'followup-undo-button'
                        : 'followup-complete-button'
                    }
                    onClick={() =>
                      completeFollowUp(item)
                    }
                  >
                    {item.done ? 'Undo' : '✓ Complete'}
                  </button>
                </div>
              );
            })
          )}

        </div>
      </section>

      {/* ADD LEAD FORM */}
     {/* ADD LEAD MODAL */}
{adding && (
  <div
    className="add-lead-backdrop"
    onClick={e => {
      if (e.target === e.currentTarget) {
        setAdding(false);
      }
    }}
  >
    <form
      className="add-lead-modal"
      onSubmit={add}
    >
      <div className="add-lead-modal-header">
        <div>
          <h2>Add New Lead</h2>
          <p>Enter the client's information below.</p>
        </div>

        <button
          type="button"
          className="add-lead-close"
          onClick={() => setAdding(false)}
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <div className="add-lead-fields">
        <label>
          Client Name
          <input
            placeholder="Enter client name"
            value={form.name}
            onChange={e =>
              setForm({ ...form, name: e.target.value })
            }
            required
          />
        </label>

        <label>
          Email Address
          <input
            type="email"
            placeholder="Enter email address"
            value={form.email}
            onChange={e =>
              setForm({ ...form, email: e.target.value })
            }
            required
          />
        </label>

        <label>
          Lead Source
          <input
            placeholder="e.g. Website, LinkedIn, Referral"
            value={form.source}
            onChange={e =>
              setForm({ ...form, source: e.target.value })
            }
          />
        </label>
      </div>

      <div className="add-lead-modal-actions">
        <button
          type="button"
          onClick={() => setAdding(false)}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="primary"
        >
          + Save Lead
        </button>
      </div>
    </form>
  </div>
)}

      {/* LEAD MANAGEMENT */}
      <section className="lead-section">

        <div className="lead-section-heading">
          <div>
            <h2>Manage Leads</h2>

            <p className="muted">
              View, search and manage your clients.
            </p>
          </div>

          <div className="lead-heading-actions">
            <button
              className="export-button"
              onClick={exportLeads}
              disabled={exporting || loading}
            >
              {exporting
                ? 'Preparing...'
                : '↓ Export CSV'}
            </button>

            <span className="chart-label">
              {leads.length} displayed
            </span>
          </div>
        </div>

        <div className="row wrap filters">
          <input
            placeholder="Search name, email or source"
            value={q}
            onChange={e => setQ(e.target.value)}
          />

          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>

            {STATUSES.map(s => (
              <option
                key={s}
                value={s}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p className="error">{error}</p>
        )}

        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Source</th>
                <th>Status</th>
                <th>Received</th>
                <th />
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td
                    colSpan="6"
                    className="muted empty"
                  >
                    <span className="loader" />
                    Loading leads...
                  </td>
                </tr>
              )}

              {!loading && leads.map(l => (
                <tr key={l._id}>
                  <td>
                    <a
                      href="#"
                      onClick={e => {
                        e.preventDefault();
                        setOpenId(l._id);
                      }}
                    >
                      {l.name}
                    </a>
                  </td>

                  <td>{l.email}</td>
                  <td>{l.source}</td>

                  <td>
                    <select
                      className={'badge ' + l.status}
                      value={l.status}
                      onChange={e =>
                        changeStatus(
                          l._id,
                          e.target.value
                        )
                      }
                    >
                      {STATUSES.map(s => (
                        <option
                          key={s}
                          value={s}
                        >
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td>
                    {new Date(
                      l.createdAt
                    ).toLocaleDateString()}
                  </td>

                  <td>
                    <button
                      className="link danger"
                      onClick={() => remove(l._id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}

              {!loading && !leads.length && (
                <tr>
                  <td
                    colSpan="6"
                    className="muted empty"
                  >
                    No leads found. Add a lead or submit your website contact form.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* LEAD DETAILS */}
      {openId && (
        <LeadDetail
          id={openId}
          onClose={() => {
            setOpenId(null);
            load();
            loadCalendar();
            loadNotifications();
            loadSourceAnalysis();
          }}
        />
      )}

      {/* ADMIN PROFILE & SETTINGS MODAL */}
      {settingsOpen && (
        <div
          className="settings-modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) {
              setSettingsOpen(false);
            }
          }}
        >
          <div
            className="settings-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Admin profile and settings"
          >
            <button
              type="button"
              className="settings-modal-close"
              onClick={() => setSettingsOpen(false)}
              aria-label="Close settings"
            >
              ×
            </button>

            <AdminSettings
              onLogout={onLogout}
            />
          </div>
        </div>
      )}

    </div>
  );
}
