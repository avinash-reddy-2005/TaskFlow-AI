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
  Pending: '#69818D',
  'In Progress': '#2D4A53',
  Completed: '#15803d',
};

const PRIORITY_COLORS = {
  High: '#b91c1c',
  Medium: '#b45309',
  Low: '#2D4A53',
};

const CATEGORY_FALLBACK_COLORS = [
  '#132E35',
  '#2D4A53',
  '#69818D',
  '#5A636A',
  '#0D1F23',
];

const SOFT_TOOLTIP_STYLE = {
  backgroundColor: '#ECEEEF',
  border: '1px solid rgba(255, 255, 255, 0.75)',
  borderRadius: '14px',
  boxShadow: '6px 6px 12px rgba(175, 179, 183, 0.85), -6px -6px 12px #FFFFFF',
  color: '#0D1F23',
  fontSize: '0.85rem',
  fontWeight: 500,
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
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(175, 179, 183, 0.45)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#5A636A' }}
                axisLine={{ stroke: '#AFB3B7' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: '#5A636A' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={SOFT_TOOLTIP_STYLE}
                cursor={{ fill: 'rgba(105, 129, 141, 0.1)' }}
              />
              <Legend wrapperStyle={{ fontSize: '0.84rem', color: '#2D4A53' }} />
              <Bar dataKey="created" name="Created" fill="#69818D" radius={[6, 6, 0, 0]} />
              <Bar dataKey="completed" name="Completed" fill="#132E35" radius={[6, 6, 0, 0]} />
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
                paddingAngle={4}
                stroke="#ECEEEF"
                strokeWidth={2}
              >
                {statusData.map((entry) => (
                  <Cell
                    key={entry.status}
                    fill={STATUS_COLORS[entry.status] || '#5A636A'}
                  />
                ))}
              </Pie>
              <Tooltip contentStyle={SOFT_TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '0.84rem', color: '#2D4A53' }} />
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
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(175, 179, 183, 0.45)" vertical={false} />
              <XAxis
                dataKey="priority"
                tick={{ fontSize: 12, fill: '#5A636A' }}
                axisLine={{ stroke: '#AFB3B7' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: '#5A636A' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={SOFT_TOOLTIP_STYLE}
                cursor={{ fill: 'rgba(105, 129, 141, 0.1)' }}
              />
              <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]}>
                {priorityData.map((entry) => (
                  <Cell
                    key={entry.priority}
                    fill={PRIORITY_COLORS[entry.priority] || '#132E35'}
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
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(175, 179, 183, 0.45)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: '#5A636A' }}
                axisLine={{ stroke: '#AFB3B7' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: '#5A636A' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={SOFT_TOOLTIP_STYLE}
                cursor={{ fill: 'rgba(105, 129, 141, 0.1)' }}
              />
              <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]}>
                {categoryData.map((entry, idx) => (
                  <Cell
                    key={entry.name || idx}
                    fill={
                      entry.color ||
                      CATEGORY_FALLBACK_COLORS[idx % CATEGORY_FALLBACK_COLORS.length]
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
