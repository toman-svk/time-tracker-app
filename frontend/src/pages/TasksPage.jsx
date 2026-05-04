import { useState, useEffect } from 'react';
import ListPage from '../components/ListPage';
import api from '../api/client';

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchTasks();
    fetchProjects();
  }, []);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      const data = await api.getTasks();
      setTasks(data);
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

  const handleAdd = async (formData) => {
    try {
      await api.createTask(formData);
      await fetchTasks();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  return (
    <ListPage
      title="Tasks"
      icon="✓"
      items={tasks}
      columns={[
        { key: 'title', label: 'Task Title' },
        {
          key: 'projectId',
          label: 'Project',
          render: (task) => {
            const project = projects.find((p) => p.id === task.projectId);
            return project?.name || 'Unknown';
          },
        },
        {
          key: 'tags',
          label: 'Tags',
          render: (task) => {
            return task.tags?.map(t => t.tag.name).join(', ') || '-';
          },
        },
      ]}
      formColumns={[
        { key: 'title', label: 'Task Title', type: 'text' },
        {
          key: 'projectId',
          label: 'Project',
          type: 'select',
          options: projects.map((p) => ({ value: p.id, label: p.name })),
        },
        { key: 'description', label: 'Description (optional)', type: 'text' },
      ]}
      onAdd={handleAdd}
      loading={loading}
      error={error}
    />
  );
}
