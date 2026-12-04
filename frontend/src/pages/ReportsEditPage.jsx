import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import './EditPage.css';

export default function ReportsEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({});
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  useEffect(() => {
    fetchReport();
    fetchProjects();
  }, [id]);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const data = await api.getReport(id);
      setFormData(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const data = await api.getProjects();
      setProjects(data);
    } catch (err) {
      console.error('Failed to fetch projects:', err);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const dataToSend = { ...formData };
      dataToSend.month = parseInt(dataToSend.month, 10);
      dataToSend.year = parseInt(dataToSend.year, 10);
      if (dataToSend.rate) {
        dataToSend.rate = parseFloat(dataToSend.rate);
      }
      await api.updateReport(id, dataToSend);
      navigate('/reports');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <div className="edit-page">
      <div className="edit-container">
        <div className="card">
          <div className="edit-header">
            <h1>Edit Report</h1>
            <button onClick={() => navigate('/reports')} className="btn btn-secondary">
              ← Back
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="edit-form">
            <div className="form-group">
              <label>Project</label>
              <select
                value={formData.projectId || ''}
                onChange={(e) => handleInputChange('projectId', e.target.value)}
                required
              >
                <option value="">Select Project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Month</label>
              <select
                value={formData.month || ''}
                onChange={(e) => handleInputChange('month', e.target.value)}
                required
              >
                <option value="">Select Month</option>
                {monthNames.map((name, idx) => (
                  <option key={idx} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Year</label>
              <input
                type="number"
                value={formData.year || ''}
                onChange={(e) => handleInputChange('year', e.target.value)}
                placeholder="Year"
                required
              />
            </div>

            <div className="form-group">
              <label>Hourly Rate (optional)</label>
              <input
                type="number"
                value={formData.rate || ''}
                onChange={(e) => handleInputChange('rate', e.target.value)}
                placeholder="Hourly Rate"
                step="0.01"
              />
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-success">
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => navigate('/reports')}
                className="btn btn-secondary"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
