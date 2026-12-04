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
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editingHours, setEditingHours] = useState('');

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

  const startEditingTask = (taskId, currentHours) => {
    setEditingTaskId(taskId);
    setEditingHours(currentHours.toString());
  };

  const saveEditTask = async (taskId) => {
    try {
      // Find the task to get its ID for API call
      const taskToUpdate = tasks.find(t => t.id === taskId);
      if (!taskToUpdate) return;

      // Since we don't have a direct update API for reportTask, we need to delete and recreate
      // Or update the task hours - let's check if there's an API for this
      // For now, we'll use a workaround by deleting and recreating

      // Actually, we need to add an update endpoint. For now, let's just update the local state
      // and make an API call. But first, let me check what we can do.

      // Delete the old record and create a new one
      await api.deleteReportTask(taskId);
      await api.createReportTask({
        reportId,
        taskId: taskToUpdate.task.id,
        dayOfMonth: parseInt(dayOfMonth),
        hours: parseFloat(editingHours),
      });

      setEditingTaskId(null);
      setEditingHours('');
      await fetchData();
    } catch (err) {
      setError('Failed to update task');
    }
  };

  const cancelEditTask = () => {
    setEditingTaskId(null);
    setEditingHours('');
  };

  const handleDeleteTask = async (taskId) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        await api.deleteReportTask(taskId);
        await fetchData();
      } catch (err) {
        setError('Failed to delete task');
      }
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
          <div className="tasks-list">
            {tasks.map((reportTask) => (
              <div key={reportTask.id} className="task-item card">
                {editingTaskId === reportTask.id ? (
                  // Edit mode
                  <div className="task-edit-form">
                    <div className="task-info">
                      <h4>{reportTask.task.title}</h4>
                    </div>
                    <div className="task-edit-inputs">
                      <div className="form-group">
                        <label>Hours</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          value={editingHours}
                          onChange={(e) => setEditingHours(e.target.value)}
                          className="form-input"
                        />
                      </div>
                      <div className="task-buttons">
                        <button
                          onClick={() => saveEditTask(reportTask.id)}
                          className="btn btn-sm btn-success"
                        >
                          Save
                        </button>
                        <button
                          onClick={cancelEditTask}
                          className="btn btn-sm btn-secondary"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleDeleteTask(reportTask.id)}
                          className="btn btn-sm btn-danger"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  // Display mode - clickable
                  <div
                    className="task-display"
                    onClick={() => startEditingTask(reportTask.id, reportTask.hours)}
                  >
                    <div className="task-info">
                      <h4>{reportTask.task.title}</h4>
                      <p className="text-muted">{reportTask.hours.toFixed(1)} h</p>
                    </div>
                    <div className="task-hint">Click to edit</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
