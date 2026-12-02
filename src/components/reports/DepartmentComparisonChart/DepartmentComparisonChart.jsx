import { useMemo } from "react";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import { compareDepartments } from "../../../utils/reportsAnalytics.js";
import "./DepartmentComparisonChart.css";

const TOP = 28;
const BOTTOM = 190;
const LEFT = 54;
const GROUP = 118;
const BAR = 25;

export default function DepartmentComparisonChart({ records }) {
  const departments = useMemo(() => compareDepartments(records), [records]);
  if (!departments.length) return <div className="admin-chart-card"><div className="admin-chart-heading"><div><h3>Department comparison</h3><p>Attendance quality based on recorded check-ins.</p></div></div><EmptyState title="No department data" description="Employee department details are unavailable for this range." /></div>;
  const width = Math.max(660, LEFT + departments.length * GROUP + 20);
  const y = (value) => BOTTOM - value / 100 * (BOTTOM - TOP);

  return <div className="admin-chart-card">
    <div className="admin-chart-heading"><div><h3>Department comparison</h3><p>On-time and delayed shares among recorded check-ins.</p></div><span className="admin-chart-unit">Percent</span></div>
    <div className="admin-chart-scroll">
      <svg className="admin-analytics-svg admin-department-svg" width={width} height="246" viewBox={`0 0 ${width} 246`} role="img" aria-label="Department comparison of on-time attendance and delayed-arrival rates">
        <text className="admin-chart-axis-title" x="8" y="17">Percent</text>
        {[0, 25, 50, 75, 100].map((tick) => <g key={tick}><line className="admin-chart-gridline" x1={LEFT} x2={width - 12} y1={y(tick)} y2={y(tick)} /><text className="admin-chart-tick" x={LEFT - 9} y={y(tick) + 3} textAnchor="end">{tick}%</text></g>)}
        {departments.map((department, index) => {
          const center = LEFT + GROUP * index + GROUP / 2;
          return <g key={department.department}>
            <g><title>{`${department.department}: ${department.attendanceRate}% on time, ${department.total} recorded check-ins`}</title><rect className="admin-department-bar admin-department-bar--ontime" x={center - BAR - 3} y={y(department.attendanceRate)} width={BAR} height={BOTTOM - y(department.attendanceRate)} rx="3" /></g>
            <g><title>{`${department.department}: ${department.delayedRate}% delayed, ${department.total} recorded check-ins`}</title><rect className="admin-department-bar admin-department-bar--delayed" x={center + 3} y={y(department.delayedRate)} width={BAR} height={BOTTOM - y(department.delayedRate)} rx="3" /></g>
            <text className="admin-chart-x-label" x={center} y={BOTTOM + 18} textAnchor="middle">{department.department.length > 17 ? `${department.department.slice(0, 15)}…` : department.department}</text>
            <text className="admin-department-sample" x={center} y={BOTTOM + 34} textAnchor="middle">n={department.total}</text>
          </g>;
        })}
        <line className="admin-chart-axis" x1={LEFT} x2={width - 12} y1={BOTTOM} y2={BOTTOM} />
      </svg>
    </div>
    <div className="admin-chart-legend"><span><i className="admin-legend-swatch admin-legend-swatch--ontime" />On-time (Present + Grace)</span><span><i className="admin-legend-swatch admin-legend-swatch--delayed" />Delayed</span></div>
    <p className="admin-chart-disclaimer">Rates use check-ins as the denominator; departments with no check-ins are omitted. No absence or schedule assumptions are made.</p>
  </div>;
}
