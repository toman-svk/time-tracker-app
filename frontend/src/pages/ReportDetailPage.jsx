import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import './ReportDetailPage.css';

export default function ReportDetailPage() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchReport();
  }, [reportId]);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const data = await api.getReport(reportId);
      setReport(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (!report) return <div className="alert alert-error">Report not found</div>;

  const daysInMonth = new Date(report.year, report.month, 0).getDate();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Calculate total hours
  const totalHours = report.tasks?.reduce((sum, rt) => sum + rt.hours, 0) || 0;

  // Create array of days with task info
  const daysWithTasks = Array.from({ length: daysInMonth }, (_, i) => {
    const dayOfMonth = i + 1;
    const date = new Date(report.year, report.month - 1, dayOfMonth);
    const dayName = dayNames[date.getDay()];
    const hours = report.tasks
      ?.filter(rt => rt.dayOfMonth === dayOfMonth)
      .reduce((sum, rt) => sum + rt.hours, 0) || 0;
    return { dayOfMonth, dayName, date, hours };
  });

  return (
    <div className="report-detail-page">
      <div className="report-container">
        {/* Header */}
        <div className="card">
          <div className="report-header">
            <div>
              <h1>{report.project.name}</h1>
              <p className="text-muted">
                {monthNames[report.month - 1]} {report.year}
              </p>
            </div>
            <button onClick={() => navigate('/reports')} className="btn btn-secondary">
              ← Back
            </button>
          </div>

          <div className="report-stats">
            <div className="stat">
              <div className="stat-value">{totalHours.toFixed(1)}</div>
              <div className="stat-label">Total Hours</div>
            </div>
            <div className="stat">
              <div className="stat-value">{report.tasks?.length || 0}</div>
              <div className="stat-label">Tasks</div>
            </div>
          </div>
        </div>

        {/* Days Table */}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Day</th>
                <th>Hours</th>
              </tr>
            </thead>
            <tbody>
              {daysWithTasks.map((day) => (
                <tr
                  key={day.dayOfMonth}
                  onClick={() => navigate(`/reports/${reportId}/days/${day.dayOfMonth}`)}
                  className="clickable-row"
                >
                  <td>{day.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                  <td>{day.dayName}</td>
                  <td className={day.hours > 0 ? 'has-tasks' : ''}>
                    {day.hours > 0 ? day.hours.toFixed(1) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
