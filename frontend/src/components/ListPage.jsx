import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './ListPage.css';

export default function ListPage({
  title,
  icon,
  items = [],
  columns = [],
  formColumns = [],
  onAdd,
  onRowClick,
  loading = false,
  error = null,
  entityType = null,
}) {
  const navigate = useNavigate();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({});

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Convert numeric string fields to numbers
      const dataToSend = { ...formData };
      Object.keys(dataToSend).forEach(key => {
        if (dataToSend[key] === '' || dataToSend[key] === null) {
          delete dataToSend[key];
        } else if (key === 'month' || key === 'year') {
          dataToSend[key] = parseInt(dataToSend[key], 10);
        } else if (key === 'rate') {
          dataToSend[key] = parseFloat(dataToSend[key]);
        }
      });
      await onAdd(dataToSend);
      setFormData({});
      setShowForm(false);
    } catch (err) {
      console.error('Error adding item:', err);
    }
  };

  return (
    <div className="list-page">
      <div className="list-container">
        {/* Header */}
        <div className="card">
          <div className="list-header">
            <div className="list-title">
              <span className="list-icon">{icon}</span>
              <h1>{title}</h1>
            </div>
            <button
              onClick={() => navigate('/')}
              className="btn btn-secondary"
            >
              ← Back
            </button>
          </div>

          {/* Add Button */}
          <button
            onClick={() => setShowForm(!showForm)}
            className="btn btn-primary btn-block mt-2"
          >
            {showForm ? '✕ Cancel' : '+ Add New'}
          </button>
        </div>

        {/* Add Form */}
        {showForm && (
          <div className="card">
            <form onSubmit={handleSubmit} className="add-form">
              {(formColumns.length > 0 ? formColumns : columns).map((col) => (
                <div key={col.key} className="form-group">
                  <label>{col.label}</label>
                  {col.type === 'select' ? (
                    <select
                      value={formData[col.key] || ''}
                      onChange={(e) => handleInputChange(col.key, e.target.value)}
                      required={col.required !== false}
                    >
                      <option value="">Select {col.label}</option>
                      {col.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : col.type === 'checkboxes' ? (
                    <div className="checkboxes-group">
                      {col.options?.map((opt) => (
                        <label key={opt.value} className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={formData[col.key]?.includes(opt.value) || false}
                            onChange={(e) => {
                              const arr = formData[col.key] || [];
                              if (e.target.checked) {
                                handleInputChange(col.key, [...arr, opt.value]);
                              } else {
                                handleInputChange(col.key, arr.filter(v => v !== opt.value));
                              }
                            }}
                          />
                          {opt.label}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      type={col.type || 'text'}
                      value={formData[col.key] || ''}
                      onChange={(e) => handleInputChange(col.key, e.target.value)}
                      placeholder={col.label}
                      step={col.step || undefined}
                      required={col.required !== false}
                    />
                  )}
                </div>
              ))}
              <button type="submit" className="btn btn-success btn-block">
                Save
              </button>
            </form>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="alert alert-error">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="loading">Loading...</div>
        )}

        {/* Items List */}
        {!loading && items.length === 0 ? (
          <div className="card text-center">
            <p className="text-muted">
              No {title.toLowerCase()} yet. Click "Add New" to create one.
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr
                    key={item.id || idx}
                    onClick={() => {
                      if (onRowClick) {
                        onRowClick(item);
                      } else if (entityType) {
                        navigate(`/${entityType}/${item.id}/edit`);
                      }
                    }}
                    style={{ cursor: (onRowClick || entityType) ? 'pointer' : 'default' }}
                  >
                    {columns.map((col) => (
                      <td key={col.key}>
                        {col.render ? col.render(item) : item[col.key]}
                      </td>
                    ))}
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
