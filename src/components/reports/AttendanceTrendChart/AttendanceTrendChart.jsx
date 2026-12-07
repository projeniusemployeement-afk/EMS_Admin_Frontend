import { useMemo } from "react";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import { aggregateAttendanceTrend } from "../../../utils/reportsAnalytics.js";
import "./AttendanceTrendChart.css";

const HEIGHT = 210;
const TOP = 20;
const BOTTOM = 174;
const LEFT = 52;
const GROUP = 76;
const BAR = 34;

export default function AttendanceTrendChart({ records, granularity = "Daily", title = "Attendance trend" }) {
  const points = useMemo(() => aggregateAttendanceTrend(records, granularity), [records, granularity]);
  if (!points.length) return <EmptyState title="No attendance data in this range" description="Try another date range or department." />;
  const maximum = Math.max(1, ...points.map((point) => point.total));
  const axisMaximum = Math.max(4, Math.ceil(maximum / 4) * 4);
  const scale = (BOTTOM - TOP) / axisMaximum;
  const width = Math.max(680, LEFT + points.length * GROUP + 24);
  const ticks = Array.from({ length: 5 }, (_, index) => axisMaximum * index / 4);

  return <div className="admin-chart-card">
    <div className="admin-chart-heading"><div><h3>{title}</h3><p>Recorded check-ins grouped by {granularity.toLowerCase()} period.</p></div><span className="admin-chart-unit">Check-ins</span></div>
    <div className="admin-chart-scroll">
      <svg className="admin-analytics-svg admin-trend-svg" width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={`${title}, present, grace-time, delayed, and absent attendance by ${granularity.toLowerCase()}`}>
        <text className="admin-chart-axis-title" x="8" y="15">Records</text>
        {ticks.map((tick) => {
          const y = BOTTOM - tick * scale;
          return <g key={tick}><line className="admin-chart-gridline" x1={LEFT} x2={width - 12} y1={y} y2={y} /><text className="admin-chart-tick" x={LEFT - 10} y={y + 3} textAnchor="end">{tick}</text></g>;
        })}
        {points.map((point, index) => {
          const center = LEFT + index * GROUP + GROUP / 2;
          const statuses = [["present", "Present"], ["grace", "Grace time"], ["delayed", "Delayed"], ["halfDays", "Half-day"], ["absent", "Absent"]];
          let base = BOTTOM;
          return <g key={point.key}>
            {statuses.map(([key, label]) => {
              const height = point[key] * scale;
              const y = base - height;
              base = y;
              const percentage = point.eligible ? (point[key] / point.eligible * 100).toFixed(1).replace(/\.0$/, "") : "0";
              return <g key={key}><title>{`${point.label}: ${label}, ${point[key]} records (${percentage}% of ${point.eligible} scheduled attendance records)`}</title><rect className={`admin-chart-bar admin-chart-bar--${key}`} x={center - BAR / 2} y={y} width={BAR} height={height} rx="2" /></g>;
            })}
            <text className="admin-chart-x-label" x={center} y={BOTTOM + 19} textAnchor="middle">{point.label}</text>
          </g>;
        })}
        <line className="admin-chart-axis" x1={LEFT} x2={width - 12} y1={BOTTOM} y2={BOTTOM} />
        <text className="admin-chart-axis-title" x={width / 2} y={HEIGHT - 2} textAnchor="middle">{granularity} period</text>
      </svg>
    </div>
    <div className="admin-chart-legend"><span><i className="admin-legend-swatch admin-legend-swatch--present" />Present</span><span><i className="admin-legend-swatch admin-legend-swatch--grace" />Grace time</span><span><i className="admin-legend-swatch admin-legend-swatch--delayed" />Delayed</span><span><i className="admin-legend-swatch admin-legend-swatch--half-day" />Half-day</span><span><i className="admin-legend-swatch admin-legend-swatch--absent" />Absent</span></div>
    <p className="admin-chart-disclaimer">Attended totals include Present, Grace time, and Delayed records. Absent records are shown separately.</p>
  </div>;
}
