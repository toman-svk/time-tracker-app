import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Label,
} from 'recharts';
import './PrintableReport.css';

export default function PrintableReport({ report, forwardedRef }) {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const COLORS = ['#7D2E2E', '#FFC947', '#8B4513', '#9D5B4E', '#D4A574', '#E8C8A0', '#C9714D'];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const daysInMonth = new Date(report.year, report.month, 0).getDate();
  const totalHours = report.tasks?.reduce((sum, rt) => sum + rt.hours, 0) || 0;
  const totalValue = report.rate ? totalHours * report.rate : null;

  // Group tasks by day for chart
  const tasksByDay = {};
  report.tasks?.forEach(rt => {
    if (!tasksByDay[rt.dayOfMonth]) {
      tasksByDay[rt.dayOfMonth] = 0;
    }
    tasksByDay[rt.dayOfMonth] += rt.hours;
  });

  const daysWorked = Object.keys(tasksByDay).length;
  const avgHoursPerDay = totalHours > 0 ? (totalHours / daysWorked).toFixed(1) : 0;

  // Chart data - daily hours (bar chart)
  const chartData = Array.from({ length: daysInMonth }, (_, i) => {
    const dayOfMonth = i + 1;
    const date = new Date(report.year, report.month - 1, dayOfMonth);
    const dayName = dayNames[date.getDay()];
    const formattedDate = `${dayName} ${String(dayOfMonth).padStart(2, '0')}`;
    return {
      date: formattedDate,
      dayOfMonth,
      hours: tasksByDay[dayOfMonth] || 0,
    };
  });

  // Pie chart data - hours by tag distribution
  const tagDistribution = {};
  report.tasks?.forEach(rt => {
    rt.task.tags?.forEach(taskTag => {
      const tagName = taskTag.tag.name;
      if (!tagDistribution[tagName]) {
        tagDistribution[tagName] = 0;
      }
      tagDistribution[tagName] += rt.hours;
    });
  });

  const pieData = Object.entries(tagDistribution).map(([name, hours]) => ({
    name,
    value: parseFloat(hours.toFixed(1)),
  }));

  // Group tasks by tag
  const tasksByTag = {};
  report.tasks?.forEach(rt => {
    if (rt.task.tags && rt.task.tags.length > 0) {
      rt.task.tags.forEach(taskTag => {
        const tagName = taskTag.tag.name;
        if (!tasksByTag[tagName]) {
          tasksByTag[tagName] = [];
        }
        tasksByTag[tagName].push(rt);
      });
    } else {
      // Handle tasks without tags
      if (!tasksByTag['Untagged']) {
        tasksByTag['Untagged'] = [];
      }
      tasksByTag['Untagged'].push(rt);
    }
  });

  // Sort tasks within each tag by duration (descending)
  Object.keys(tasksByTag).forEach(tagName => {
    tasksByTag[tagName].sort((a, b) => b.hours - a.hours);
  });

  return (
    <div ref={forwardedRef} className="printable-report-v2">
      {/* Header */}
      <div className="report-header-v2">
        <div className="header-content">
          <h1>{report.project.name}</h1>
          <p className="report-period">
            <span className="period-date">{monthNames[report.month - 1]} {report.year}</span>, <span className="period-client">{report.project.client?.name || 'No Client'}</span>
          </p>
        </div>
        <p className="report-generated">
          Generated on {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Summary Cards */}
      <div className="summary-grid">
        <div className="summary-card">
          <div className="summary-content">
            <div className="summary-value">{totalHours.toFixed(1)}h</div>
            <div className="summary-label">Total Hours</div>
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-content">
            <div className="summary-value">{avgHoursPerDay}h</div>
            <div className="summary-label">Daily Average</div>
          </div>
        </div>
        {totalValue && (
          <div className="summary-card">
            <div className="summary-content">
              <div className="summary-value">€{totalValue.toFixed(2)}</div>
              <div className="summary-label">Total Value</div>
            </div>
          </div>
        )}
      </div>

      {/* Charts Section */}
      <div className="charts-section">
        <div className="chart-container chart-container-large">
          <h2>Hours Tracked Daily</h2>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={chartData} margin={{ top: 5, right: 15, left: 0, bottom: 90 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10 }}
                angle={-90}
                textAnchor="end"
                height={120}
                interval={0}
              />
              <YAxis tick={{ fontSize: 12 }} width={35} />
              <Tooltip
                contentStyle={{
                  background: '#fff',
                  border: '1px solid #e5e7eb',
                  borderRadius: '6px',
                }}
                formatter={(value) => `${value}h`}
              />
              <Bar dataKey="hours" fill="#8B4513" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {pieData.length > 0 && (
          <div className="chart-container chart-container-pie">
            <h2>Hours by Tag</h2>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name} (${value}h)`}
                  outerRadius={100}
                  innerRadius={50}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => `${value}h`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Task Details by Tag */}
      {Object.keys(tasksByTag).length > 0 && (
        <div className="detailed-section">
          <h2>Task Details</h2>
          <div className="task-list">
            {Object.entries(tasksByTag).map(([tagName, tasks]) => {
              const tagTotal = tasks.reduce((sum, t) => sum + t.hours, 0);
              // Get unique tasks in this tag
              const uniqueTasks = {};
              tasks.forEach(t => {
                if (!uniqueTasks[t.task.id]) {
                  uniqueTasks[t.task.id] = {
                    title: t.task.title,
                    hours: 0,
                  };
                }
                uniqueTasks[t.task.id].hours += t.hours;
              });

              // Sort unique tasks by hours descending
              const sortedTasks = Object.values(uniqueTasks).sort((a, b) => b.hours - a.hours);

              return (
                <div key={tagName} className="tag-group">
                  <div className="tag-header">
                    <h3>{tagName}</h3>
                    <span className="tag-total">{tagTotal.toFixed(1)} h</span>
                  </div>
                  <table className="task-table">
                    <thead>
                      <tr>
                        <th>Task</th>
                        <th className="text-right">Duration %</th>
                        <th className="text-right">Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedTasks.map((task, idx) => (
                        <tr key={idx}>
                          <td className="task-name">{task.title}</td>
                          <td className="task-percentage">{((task.hours / totalHours) * 100).toFixed(1)}%</td>
                          <td className="task-duration">{task.hours.toFixed(1)} h</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="report-footer-v2">
        <p>Time Tracker Report • {new Date().getFullYear()}</p>
      </div>
    </div>
  );
}
