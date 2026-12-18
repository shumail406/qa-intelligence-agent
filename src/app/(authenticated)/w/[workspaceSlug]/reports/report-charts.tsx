'use client';
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const PALETTE = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316', '#64748b'];

function toData(counts: Record<string, number>) {
  return Object.entries(counts).map(([name, value]) => ({ name, value }));
}

export function ReportCharts({
  priorityCounts,
  categoryCounts,
  testTypeCounts,
  riskSeverityCounts,
}: {
  priorityCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
  testTypeCounts: Record<string, number>;
  riskSeverityCounts: Record<string, number>;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <ChartCard title="Requirements by priority" description="Distribution across priorities.">
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={toData(priorityCounts)}
              dataKey="value"
              nameKey="name"
              outerRadius={90}
              label
            >
              {toData(priorityCounts).map((_, i) => (
                <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Requirements by category">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={toData(categoryCounts)}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
            <XAxis dataKey="name" fontSize={11} />
            <YAxis allowDecimals={false} fontSize={11} />
            <Tooltip />
            <Bar dataKey="value" fill="#2563eb" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Test cases by type">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={toData(testTypeCounts)}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
            <XAxis dataKey="name" fontSize={11} />
            <YAxis allowDecimals={false} fontSize={11} />
            <Tooltip />
            <Bar dataKey="value" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Risks by severity">
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={toData(riskSeverityCounts)}
              dataKey="value"
              nameKey="name"
              outerRadius={90}
              label
            >
              {toData(riskSeverityCounts).map((entry, i) => (
                <Cell
                  key={i}
                  fill={
                    entry.name === 'critical'
                      ? '#dc2626'
                      : entry.name === 'high'
                      ? '#f97316'
                      : entry.name === 'medium'
                      ? '#f59e0b'
                      : '#10b981'
                  }
                />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
