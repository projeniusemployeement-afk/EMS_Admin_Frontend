import { useMemo } from "react";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import { compareDepartments, DEPARTMENT_METRICS } from "../../../utils/reportsAnalytics.js";
import "./DepartmentComparisonChart.css";

const TOP = 28;
const BOTTOM = 190;
const LEFT = 54;
const GROUP = 132;
const BAR = 36;
const metricKeys = {
  "Present Percentage": "presentPercentage",
  "Delayed Percentage": "delayedPercentage",
  "Absent Percentage": "absentPercentage",
  "Average Working Hours": "averageWorkingHours"
};
const displayNumber = value => Number.isFinite(value) ? `${Number(value.toFixed(1))}${Number.isInteger(value) ? ".0" : ""}` : "0.0";

export default function DepartmentComparisonChart({ records, metric, onMetricChange }) {
  const departments = useMemo(() => compareDepartments(records), [records]);
  const valueKey = metricKeys[metric] ? metricKeys[metric] : metricKeys["Present Percentage"];
  const isHours = metric === "Average Working Hours";
  if (!departments.length) return <div className="admin-chart-card"><div className="admin-chart-heading"><div><h3>Department comparison</h3><p>Compare attendance metrics across departments.</p></div></div><EmptyState title="No department data" description="Employee department details are unavailable for this range." /></div>;
  const maxValue = isHours ? Math.max(1, Math.ceil(Math.max(0, ...departments.map(item => item[valueKey] || 0)))) : 100;
  const step = maxValue / 4;
  const width = Math.max(660, LEFT + departments.length * GROUP + 20);
  const y = value => BOTTOM - Math.max(0, value || 0) / maxValue * (BOTTOM - TOP);

  return <div className="admin-chart-card">
    <div className="admin-chart-heading"><div><h3>Department comparison</h3><p>{isHours ? "Average duration for valid completed check-outs." : "Percentages use eligible scheduled attendance days; delayed days count as attended and remain separately identifiable."}</p></div><label className="admin-chart-metric-select">Metric<select className="admin-filter-select" value={metric} onChange={event => onMetricChange(event.target.value)}>{DEPARTMENT_METRICS.map(item => <option key={item}>{item}</option>)}</select></label></div>
    <div className="admin-chart-scroll">
      <svg className="admin-analytics-svg admin-department-svg" width={width} height="246" viewBox={`0 0 ${width} 246`} role="img" aria-label={`Department comparison by ${metric}`}>
        <text className="admin-chart-axis-title" x="8" y="17">{isHours ? "Hours" : "Percent"}</text>
        {Array.from({ length: 5 }, (_, index) => {
          const tick = step * index;
          return <g key={tick}><line className="admin-chart-gridline" x1={LEFT} x2={width - 12} y1={y(tick)} y2={y(tick)} /><text className="admin-chart-tick" x={LEFT - 9} y={y(tick) + 3} textAnchor="end">{isHours ? displayNumber(tick) : `${Math.round(tick)}%`}</text></g>;
        })}
        {departments.map((department, index) => {
          const center = LEFT + GROUP * index + GROUP / 2;
          const value = department[valueKey];
          const denominator = department.eligible;
          let details;
          if (metric === "Present Percentage") details = `${department.attendedCredit} attended equivalents of ${denominator} eligible days`;
          else if (metric === "Delayed Percentage") details = `${department.delayed} delayed of ${denominator} eligible days`;
          else if (metric === "Absent Percentage") details = `${department.absent} absent of ${denominator} eligible days`;
          else details = `${department.validWorkingDurationCount} valid completed durations`;
          const tooltipValue = value == null ? "No valid records" : isHours ? `${displayNumber(value)} hours` : `${displayNumber(value)}%`;
          return <g key={department.department}>
            <g><title>{`${department.department} — ${metric}: ${tooltipValue}; ${details}`}</title><rect className={`admin-department-bar ${metric === "Absent Percentage" ? "admin-department-bar--absent" : metric === "Delayed Percentage" ? "admin-department-bar--delayed" : "admin-department-bar--present"}`} x={center - BAR / 2} y={y(value)} width={BAR} height={Math.max(0, BOTTOM - y(value))} rx="3" /></g>
            <text className="admin-chart-x-label" x={center} y={BOTTOM + 18} textAnchor="middle">{department.department.length > 20 ? `${department.department.slice(0, 18)}…` : department.department}</text>
            <text className="admin-department-sample" x={center} y={BOTTOM + 34} textAnchor="middle">n={isHours ? department.validWorkingDurationCount : denominator}</text>
          </g>;
        })}
        <line className="admin-chart-axis" x1={LEFT} x2={width - 12} y1={BOTTOM} y2={BOTTOM} />
      </svg>
    </div>
    <div className="admin-chart-legend"><span><i className={`admin-legend-swatch ${metric === "Absent Percentage" ? "admin-legend-swatch--absent" : metric === "Delayed Percentage" ? "admin-legend-swatch--delayed" : "admin-legend-swatch--ontime"}`} />{metric}</span><span>n = {isHours ? "valid completed durations" : "eligible attendance days"}</span></div>
    <p className="admin-chart-disclaimer">Approved leave and permission days are excluded from the percentage denominator. Half-days contribute 0.5 attended day. Invalid or incomplete check-outs are excluded from average hours.</p>
  </div>;
}
