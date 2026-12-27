'use client';

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

/**
 * Revenue Trend Chart
 */
export function RevenueTrendChart({
  data,
  isLoading,
}: {
  data?: Array<{ date: string; revenue: number }>;
  isLoading?: boolean;
}) {
  if (isLoading)
    return <div className="h-80 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />;
  if (!data || data.length === 0)
    return (
      <div className="h-80 flex items-center justify-center text-gray-500">
        No data available
      </div>
    );

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
        <XAxis dataKey="date" stroke="rgba(0,0,0,0.5)" />
        <YAxis stroke="rgba(0,0,0,0.5)" />
        <Tooltip
          contentStyle={{
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: '8px',
          }}
        />
        <Legend />
        <Line
          type="monotone"
          dataKey="revenue"
          stroke="#2563eb"
          strokeWidth={2}
          dot={{ fill: '#2563eb', r: 4 }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/**
 * Performance Comparison Chart
 */
export function PerformanceComparisonChart({
  data,
  isLoading,
}: {
  data?: Array<{ name: string; score: number; target: number }>;
  isLoading?: boolean;
}) {
  if (isLoading)
    return <div className="h-80 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />;
  if (!data || data.length === 0)
    return (
      <div className="h-80 flex items-center justify-center text-gray-500">
        No data available
      </div>
    );

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
        <XAxis dataKey="name" stroke="rgba(0,0,0,0.5)" />
        <YAxis stroke="rgba(0,0,0,0.5)" />
        <Tooltip
          contentStyle={{
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: '8px',
          }}
        />
        <Legend />
        <Bar dataKey="score" fill="#10b981" name="Actual" radius={[8, 8, 0, 0]} />
        <Bar dataKey="target" fill="#e5e7eb" name="Target" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/**
 * Cash Flow Chart
 */
export function CashFlowChart({
  data,
  isLoading,
}: {
  data?: Array<{ month: string; inflow: number; outflow: number }>;
  isLoading?: boolean;
}) {
  if (isLoading)
    return <div className="h-80 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />;
  if (!data || data.length === 0)
    return (
      <div className="h-80 flex items-center justify-center text-gray-500">
        No data available
      </div>
    );

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="colorInflow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="colorOutflow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8} />
            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
        <XAxis dataKey="month" stroke="rgba(0,0,0,0.5)" />
        <YAxis stroke="rgba(0,0,0,0.5)" />
        <Tooltip
          contentStyle={{
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: '8px',
          }}
        />
        <Legend />
        <Area
          type="monotone"
          dataKey="inflow"
          stroke="#10b981"
          fillOpacity={1}
          fill="url(#colorInflow)"
          name="Inflow"
        />
        <Area
          type="monotone"
          dataKey="outflow"
          stroke="#ef4444"
          fillOpacity={1}
          fill="url(#colorOutflow)"
          name="Outflow"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/**
 * Technician Utilization Chart
 */
export function UtilizationChart({
  data,
  isLoading,
}: {
  data?: Array<{ name: string; utilization: number; available: number }>;
  isLoading?: boolean;
}) {
  if (isLoading)
    return <div className="h-80 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />;
  if (!data || data.length === 0)
    return (
      <div className="h-80 flex items-center justify-center text-gray-500">
        No data available
      </div>
    );

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
        <XAxis dataKey="name" stroke="rgba(0,0,0,0.5)" />
        <YAxis stroke="rgba(0,0,0,0.5)" />
        <Tooltip
          contentStyle={{
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: '8px',
          }}
        />
        <Legend />
        <Bar
          dataKey="utilization"
          stackId="a"
          fill="#3b82f6"
          name="Utilized"
          radius={[8, 8, 0, 0]}
        />
        <Bar
          dataKey="available"
          stackId="a"
          fill="#e5e7eb"
          name="Available"
          radius={[8, 8, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

/**
 * Service Type Revenue Distribution
 */
export function ServiceRevenueChart({
  data,
  isLoading,
}: {
  data?: Array<{ name: string; value: number }>;
  isLoading?: boolean;
}) {
  if (isLoading)
    return <div className="h-80 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />;
  if (!data || data.length === 0)
    return (
      <div className="h-80 flex items-center justify-center text-gray-500">
        No data available
      </div>
    );

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
          outerRadius={80}
          fill="#8884d8"
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: '8px',
          }}
        />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

/**
 * Quality Score Gauge (simplified as bar chart)
 */
export function QualityGaugeChart({
  data,
  isLoading,
}: {
  data?: Array<{ name: string; score: number }>;
  isLoading?: boolean;
}) {
  if (isLoading)
    return <div className="h-60 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />;
  if (!data || data.length === 0)
    return (
      <div className="h-60 flex items-center justify-center text-gray-500">
        No data available
      </div>
    );

  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
        <XAxis type="number" domain={[0, 100]} stroke="rgba(0,0,0,0.5)" />
        <YAxis type="category" dataKey="name" stroke="rgba(0,0,0,0.5)" />
        <Tooltip
          contentStyle={{
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: '8px',
          }}
          formatter={(value) => `${value}/100`}
        />
        <Bar dataKey="score" fill="#06b6d4" radius={[0, 8, 8, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
