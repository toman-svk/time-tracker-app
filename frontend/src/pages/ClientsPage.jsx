import { useState, useEffect } from 'react';
import ListPage from '../components/ListPage';
import api from '../api/client';

export default function ClientsPage() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    try {
      setLoading(true);
      const data = await api.getClients();
      setClients(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (formData) => {
    try {
      await api.createClient(formData);
      await fetchClients();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  return (
    <ListPage
      title="Clients"
      icon="👥"
      items={clients}
      columns={[
        { key: 'name', label: 'Client Name' },
        { key: 'id', label: 'ID' },
      ]}
      formColumns={[
        { key: 'name', label: 'Client Name', type: 'text' },
      ]}
      onAdd={handleAdd}
      loading={loading}
      error={error}
      entityType="clients"
    />
  );
}
