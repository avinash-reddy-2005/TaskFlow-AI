import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';

const STATUS_COLORS = {
  Pending: '#94a3b8',
  'In Progress': '#4f46e5',
  Completed: '#059669',
};

const PRIORITY_COLORS = {
  High: '#dc2626',
  Medium: '#d97706',
  Low: '#0284c7',
};

export const DashboardCharts = ({ stats }) => {
  const totalTasks = stats?.summary?.totalTasks || 0;

  if (totalTasks === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={BarChart3}
          title="No analytics data yet"
          message="Create and complete tasks to visualize your weekly productivity, status breakdown, priority mix, and categories."
        />
      </div>
    );
  }

  const statusData = (stats.byStatus || []).filter((item) => item.count > 0);
  const priorityData = stats.byPriority || [];
  const categoryData = stats.byCategory || [];
  const weeklyData = stats.weeklyCompletion || [];

  return (
    <div className="charts-grid">
      {/* 1. Weekly Productivity Chart */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Weekly Productivity</h3>
            <p className="card-subtitle">Tasks created vs. completed over the last 7 days</p>
          </div>
        </div>
        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer>
            <BarChart data={weeklyData} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="created" name="Created" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="completed" name="Completed" fill="#4f46e5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Task Status Distribution */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Task Status Distribution</h3>
            <p className="card-subtitle">Current breakdown across workflow stages</p>
          </div>
        </div>
        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={statusData}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={82}
                paddingAngle={3}
              >
                {statusData.map((entry) => (
                  <Cell
                    key={entry.status}
                    fill={STATUS_COLORS[entry.status] || '#64748b'}
                  />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 3. Priority Distribution */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Priority Distribution</h3>
            <p className="card-subtitle">Workload spread across Low, Medium, and High</p>
          </div>
        </div>
        <div style={{ width: '100%', height: 230 }}>
          <ResponsiveContainer>
            <BarChart data={priorityData} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="priority" tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip />
              <Bar dataKey="count" name="Tasks" radius={[5, 5, 0, 0]}>
                {priorityData.map((entry) => (
                  <Cell
                    key={entry.priority}
                    fill={PRIORITY_COLORS[entry.priority] || '#4f46e5'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4. Category Distribution */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Category Distribution</h3>
            <p className="card-subtitle">Tasks grouped by your custom categories</p>
          </div>
        </div>
        <div style={{ width: '100%', height: 230 }}>
          <ResponsiveContainer>
            <BarChart data={categoryData} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip />
              <Bar dataKey="count" name="Tasks" radius={[5, 5, 0, 0]}>
                {categoryData.map((entry, idx) => (
                  <Cell key={entry.name || idx} fill={entry.color || '#6366f1'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
