import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ListPage from '../components/ListPage';
import api from '../api/client';

export default function ReportsPage() {
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchReports();
    fetchProjects();
  }, []);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const data = await api.getReports();
      setReports(data);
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
      await api.createReport(formData);
      await fetchReports();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <ListPage
      title="Reports"
      icon="📊"
      items={reports}
      columns={[
        {
          key: 'projectId',
          label: 'Project',
          render: (report) => {
            const project = projects.find((p) => p.id === report.projectId);
            return project?.name || 'Unknown';
          },
        },
        {
          key: 'month',
          label: 'Period',
          render: (report) => `${monthNames[report.month - 1]} ${report.year}`,
        },
        {
          key: 'tasks',
          label: 'Tasks',
          render: (report) => report.tasks?.length || 0,
        },
      ]}
      formColumns={[
        {
          key: 'projectId',
          label: 'Project',
          type: 'select',
          options: projects.map((p) => ({ value: p.id, label: p.name })),
        },
        {
          key: 'month',
          label: 'Month',
          type: 'select',
          options: monthNames.map((name, idx) => ({ value: idx + 1, label: name })),
        },
        { key: 'year', label: 'Year', type: 'number' },
        { key: 'rate', label: 'Hourly Rate (optional)', type: 'number', step: '0.01', required: false },
      ]}
      onAdd={handleAdd}
      onRowClick={(report) => navigate(`/reports/${report.id}`)}
      loading={loading}
      error={error}
      entityType="reports"
    />
  );
}
