import './PrintableReport.css';

export default function PrintableReport({ report, forwardedRef }) {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const daysInMonth = new Date(report.year, report.month, 0).getDate();
  const totalHours = report.tasks?.reduce((sum, rt) => sum + rt.hours, 0) || 0;

  // Group tasks by day
  const tasksByDay = {};
  report.tasks?.forEach(rt => {
    if (!tasksByDay[rt.dayOfMonth]) {
      tasksByDay[rt.dayOfMonth] = [];
    }
    tasksByDay[rt.dayOfMonth].push(rt);
  });

  // Create days array
  const daysWithTasks = Array.from({ length: daysInMonth }, (_, i) => {
    const dayOfMonth = i + 1;
    const date = new Date(report.year, report.month - 1, dayOfMonth);
    const dayName = dayNames[date.getDay()];
    const hours = tasksByDay[dayOfMonth]?.reduce((sum, t) => sum + t.hours, 0) || 0;
    return { dayOfMonth, dayName, date, hours, tasks: tasksByDay[dayOfMonth] || [] };
  });

  const workingDays = daysWithTasks.filter(d => d.hours > 0);

  return (
    <div ref={forwardedRef} className="printable-report">
      {/* Header */}
      <div className="report-header-print">
        <h1>{report.project.name}</h1>
        <p className="report-period">
          {monthNames[report.month - 1]} {report.year}
        </p>
        <p className="report-date">Generated on {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Summary */}
      <div className="summary-section">
        <div className="summary-box">
          <div className="summary-label">Total Hours</div>
          <div className="summary-value">{totalHours.toFixed(1)} h</div>
        </div>
        <div className="summary-box">
          <div className="summary-label">Working Days</div>
          <div className="summary-value">{workingDays.length}</div>
        </div>
        <div className="summary-box">
          <div className="summary-label">Total Tasks</div>
          <div className="summary-value">{report.tasks?.length || 0}</div>
        </div>
      </div>

      {/* Daily Breakdown */}
      <div className="daily-section">
        <h2>Daily Breakdown</h2>
        <table className="daily-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Day</th>
              <th>Hours</th>
              <th>Tasks</th>
            </tr>
          </thead>
          <tbody>
            {daysWithTasks.map((day) => (
              day.hours > 0 && (
                <tr key={day.dayOfMonth}>
                  <td>{day.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                  <td>{day.dayName}</td>
                  <td className="hours-cell">{day.hours.toFixed(1)}</td>
                  <td className="tasks-cell">
                    {day.tasks.map(t => t.task.title).join(', ')}
                  </td>
                </tr>
              )
            ))}
          </tbody>
        </table>
      </div>

      {/* Detailed Tasks */}
      <div className="detailed-section">
        <h2>Detailed Task Breakdown</h2>
        {workingDays.map((day) => (
          <div key={day.dayOfMonth} className="day-block">
            <h3>
              {day.date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              <span className="day-hours">({day.hours.toFixed(1)} h)</span>
            </h3>
            <table className="task-table">
              <tbody>
                {day.tasks.map((reportTask, idx) => (
                  <tr key={idx}>
                    <td className="task-name">{reportTask.task.title}</td>
                    <td className="task-hours">{reportTask.hours.toFixed(1)} h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="report-footer">
        <p>This is an auto-generated report from Time Tracker</p>
      </div>
    </div>
  );
}
