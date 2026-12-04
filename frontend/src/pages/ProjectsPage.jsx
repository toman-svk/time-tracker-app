import { useState, useEffect } from 'react';
import ListPage from '../components/ListPage';
import api from '../api/client';

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchProjects();
    fetchClients();
  }, []);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const data = await api.getProjects();
      setProjects(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchClients = async () => {
    try {
      const data = await api.getClients();
      setClients(data);
    } catch (err) {
      console.error('Failed to fetch clients:', err);
    }
  };

  const handleAdd = async (formData) => {
    try {
      await api.createProject(formData);
      await fetchProjects();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  return (
    <ListPage
      title="Projects"
      icon="📁"
      items={projects}
      columns={[
        { key: 'name', label: 'Project Name' },
        {
          key: 'clientId',
          label: 'Client',
          render: (project) => {
            const client = clients.find((c) => c.id === project.clientId);
            return client?.name || 'Unknown';
          },
        },
      ]}
      formColumns={[
        { key: 'name', label: 'Project Name', type: 'text' },
        {
          key: 'clientId',
          label: 'Client',
          type: 'select',
          options: clients.map((c) => ({ value: c.id, label: c.name })),
        },
      ]}
      onAdd={handleAdd}
      loading={loading}
      error={error}
      entityType="projects"
    />
  );
}
