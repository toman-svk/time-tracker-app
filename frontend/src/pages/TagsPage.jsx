import { useState, useEffect } from 'react';
import ListPage from '../components/ListPage';
import api from '../api/client';

export default function TagsPage() {
  const [tags, setTags] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const data = await api.getProjects();
      setProjects(data);
      // Collect all tags from projects
      const allTags = data.flatMap((p) => p.tags || []);
      setTags(allTags);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (formData) => {
    try {
      // TODO: Create tag via API (need to implement in backend)
      console.log('Adding tag:', formData);
      // For now, just refresh
      await fetchProjects();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  return (
    <ListPage
      title="Tags"
      icon="🏷️"
      items={tags}
      columns={[
        { key: 'name', label: 'Tag Name' },
        {
          key: 'projectId',
          label: 'Project',
          render: (tag) => {
            const project = projects.find((p) => p.id === tag.projectId);
            return project?.name || 'Unknown';
          },
        },
      ]}
      onAdd={handleAdd}
      loading={loading}
      error={error}
    />
  );
}
