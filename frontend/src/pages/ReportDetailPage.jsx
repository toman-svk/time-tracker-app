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
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [isEditingParams, setIsEditingParams] = useState(false);
  const [editedRate, setEditedRate] = useState('');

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

  const viewPrintPreview = () => {
    navigate(`/reports/${reportId}/print`);
  };

  const startEditingName = () => {
    setEditedName(report.project.name);
    setIsEditingName(true);
  };

  const saveName = async () => {
    if (!editedName.trim()) {
      setIsEditingName(false);
      return;
    }

    try {
      const updatedProject = await api.updateProject(report.project.id, {
        ...report.project,
        name: editedName,
      });
      setReport({
        ...report,
        project: updatedProject,
      });
      setIsEditingName(false);
    } catch (err) {
      setError('Failed to update project name');
    }
  };

  const cancelEdit = () => {
    setIsEditingName(false);
    setEditedName('');
  };

  const startEditingParams = () => {
    setEditedRate(report.rate || '');
    setIsEditingParams(true);
  };

  const saveParams = async () => {
    try {
      const updatedReport = await api.updateReport(reportId, {
        ...report,
        rate: editedRate ? parseFloat(editedRate) : null,
      });
      setReport(updatedReport);
      setIsEditingParams(false);
      setError(null);
    } catch (err) {
      setError('Failed to update report parameters');
    }
  };

  const cancelEditParams = () => {
    setIsEditingParams(false);
    setEditedRate('');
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
            <div className="report-title">
              {isEditingName ? (
                <div className="edit-name-form">
                  <input
                    type="text"
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveName();
                      if (e.key === 'Escape') cancelEdit();
                    }}
                    autoFocus
                    className="edit-name-input"
                  />
                  <button onClick={saveName} className="btn btn-sm btn-success">Save</button>
                  <button onClick={cancelEdit} className="btn btn-sm btn-secondary">Cancel</button>
                </div>
              ) : (
                <h1 onClick={startEditingName} className="editable-title">
                  {report.project.name}
                </h1>
              )}
              <p className="text-muted">
                {monthNames[report.month - 1]} {report.year}
              </p>
            </div>
            <div className="header-buttons">
              <button onClick={viewPrintPreview} className="btn btn-success">
                🖨️ Print Preview
              </button>
              <button onClick={startEditingParams} className="btn btn-primary">
                ⚙️ Edit Parameters
              </button>
              <button onClick={() => navigate('/reports')} className="btn btn-secondary">
                ← Back
              </button>
            </div>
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
            {report.rate && (
              <>
                <div className="stat">
                  <div className="stat-value">${report.rate.toFixed(2)}</div>
                  <div className="stat-label">Hourly Rate</div>
                </div>
                <div className="stat">
                  <div className="stat-value">${(totalHours * report.rate).toFixed(2)}</div>
                  <div className="stat-label">Total Value</div>
                </div>
              </>
            )}
          </div>

          {isEditingParams && (
            <div className="edit-params-form">
              <h3>Edit Report Parameters</h3>
              <div className="form-group">
                <label htmlFor="rate">Hourly Rate ($)</label>
                <input
                  id="rate"
                  type="number"
                  step="0.01"
                  min="0"
                  value={editedRate}
                  onChange={(e) => setEditedRate(e.target.value)}
                  placeholder="Enter hourly rate"
                  className="form-input"
                />
              </div>
              <div className="form-buttons">
                <button onClick={saveParams} className="btn btn-success">Save</button>
                <button onClick={cancelEditParams} className="btn btn-secondary">Cancel</button>
              </div>
            </div>
          )}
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
