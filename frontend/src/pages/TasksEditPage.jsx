import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import './EditPage.css';

export default function TasksEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({});
  const [projects, setProjects] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [projectTags, setProjectTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchTask();
    fetchProjects();
    fetchAllTags();
  }, [id]);

  useEffect(() => {
    // Update available tags when project changes
    if (formData.projectId) {
      const project = projects.find(p => p.id === formData.projectId);
      if (project) {
        setProjectTags(project.tags || []);
      }
    }
  }, [formData.projectId, projects]);

  const fetchTask = async () => {
    try {
      setLoading(true);
      const data = await api.getTask(id);
      // Convert tags to tagIds for form
      const tagIds = data.tags?.map(t => t.tagId) || [];
      setFormData({ ...data, tagIds });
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

  const fetchAllTags = async () => {
    try {
      const data = await api.getTags();
      setAllTags(data);
    } catch (err) {
      console.error('Failed to fetch tags:', err);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.updateTask(id, formData);
      navigate('/tasks');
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
            <h1>Edit Task</h1>
            <button onClick={() => navigate('/tasks')} className="btn btn-secondary">
              ← Back
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="edit-form">
            <div className="form-group">
              <label>Task Title</label>
              <input
                type="text"
                value={formData.title || ''}
                onChange={(e) => handleInputChange('title', e.target.value)}
                placeholder="Task Title"
                required
              />
            </div>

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
              <label>Description (optional)</label>
              <input
                type="text"
                value={formData.description || ''}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Description"
              />
            </div>

            <div className="form-group">
              <label>Tags (optional)</label>
              <div className="tags-checkboxes">
                {projectTags.map((tag) => (
                  <label key={tag.id} className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={formData.tagIds?.includes(tag.id) || false}
                      onChange={(e) => {
                        const tagIds = formData.tagIds || [];
                        if (e.target.checked) {
                          handleInputChange('tagIds', [...tagIds, tag.id]);
                        } else {
                          handleInputChange('tagIds', tagIds.filter(id => id !== tag.id));
                        }
                      }}
                    />
                    {tag.name}
                  </label>
                ))}
                {projectTags.length === 0 && (
                  <p className="text-muted">No tags available for this project</p>
                )}
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-success">
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => navigate('/tasks')}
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
