import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import './HomePage.css';

export default function HomePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const menuItems = [
    { label: 'Clients', path: '/clients', icon: '👥' },
    { label: 'Projects', path: '/projects', icon: '📁' },
    { label: 'Tags', path: '/tags', icon: '🏷️' },
    { label: 'Tasks', path: '/tasks', icon: '✓' },
    { label: 'Reports', path: '/reports', icon: '📊' },
  ];

  return (
    <div className="full-screen">
      <div className="home-container">
        <div className="card home-card">
          <div className="home-header">
            <h1>⏱️ Time Tracker</h1>
            <p className="text-muted">Welcome, <strong>{user?.username}</strong>!</p>
          </div>

          <div className="menu-grid">
            {menuItems.map((item) => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className="menu-button"
              >
                <span className="menu-icon">{item.icon}</span>
                <span className="menu-label">{item.label}</span>
              </button>
            ))}
          </div>

          <button
            onClick={handleLogout}
            className="btn btn-secondary btn-block mt-2"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
