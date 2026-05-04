import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import './DayDetailPage.css';

export default function DayDetailPage() {
  const { reportId, dayOfMonth } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projectTasks, setProjectTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ taskId: '', hours: 0.5 });

  useEffect(() => {
    fetchData();
  }, [reportId, dayOfMonth]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const reportData = await api.getReport(reportId);
      setReport(reportData);

      const tasksData = await api.getReportTasksByDay(reportId, parseInt(dayOfMonth));
      setTasks(tasksData);

      // Get tasks for the project
      const projectTasks = await api.getTasks();
      const filtered = projectTasks.filter(t => t.projectId === reportData.projectId);
      setProjectTasks(filtered);

      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    try {
      await api.createReportTask({
        reportId,
        taskId: formData.taskId,
        dayOfMonth: parseInt(dayOfMonth),
        hours: parseFloat(formData.hours),
      });
      setFormData({ taskId: '', hours: 0.5 });
      setShowForm(false);
      await fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (!report) return <div className="alert alert-error">Report not found</div>;

  const date = new Date(report.year, report.month - 1, parseInt(dayOfMonth));
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = dayNames[date.getDay()];
  const totalHours = tasks.reduce((sum, t) => sum + t.hours, 0);

  // Hour options: 0.5 to 12 in 0.5 steps
  const hourOptions = Array.from({ length: 24 }, (_, i) => {
    const hours = (i + 1) * 0.5;
    return { value: hours, label: `${hours} h` };
  });

  return (
    <div className="day-detail-page">
      <div className="day-container">
        {/* Header */}
        <div className="card">
          <div className="day-header">
            <div>
              <h1>{date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</h1>
              <p className="text-muted">{dayName} • {report.project.name}</p>
            </div>
            <button onClick={() => navigate(`/reports/${reportId}`)} className="btn btn-secondary">
              ← Back
            </button>
          </div>

          <div className="day-stats">
            <div className="stat">
              <div className="stat-value">{totalHours.toFixed(1)}</div>
              <div className="stat-label">Hours Today</div>
            </div>
            <div className="stat">
              <div className="stat-value">{tasks.length}</div>
              <div className="stat-label">Tasks</div>
            </div>
          </div>

          {/* Add Task Button */}
          <button
            onClick={() => setShowForm(!showForm)}
            className="btn btn-primary btn-block mt-2"
          >
            {showForm ? '✕ Cancel' : '+ Add Task'}
          </button>
        </div>

        {/* Add Task Form */}
        {showForm && (
          <div className="card">
            <form onSubmit={handleAddTask} className="add-form">
              <div className="form-group">
                <label>Task</label>
                <select
                  value={formData.taskId}
                  onChange={(e) => setFormData({ ...formData, taskId: e.target.value })}
                  required
                >
                  <option value="">Select a task</option>
                  {projectTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Hours</label>
                <select
                  value={formData.hours}
                  onChange={(e) => setFormData({ ...formData, hours: e.target.value })}
                >
                  {hourOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button type="submit" className="btn btn-success btn-block">
                Save
              </button>
            </form>
          </div>
        )}

        {/* Error */}
        {error && <div className="alert alert-error">{error}</div>}

        {/* Tasks List */}
        {tasks.length === 0 ? (
          <div className="card text-center">
            <p className="text-muted">No tasks for this day. Click "Add Task" to add one.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Hours</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((reportTask) => (
                  <tr key={reportTask.id}>
                    <td>{reportTask.task.title}</td>
                    <td>{reportTask.hours.toFixed(1)} h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
