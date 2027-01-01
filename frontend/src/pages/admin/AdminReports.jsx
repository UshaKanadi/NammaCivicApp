import { useEffect, useState } from "react";
import api from "../../services/api";
import "../portal.css";

const REPORTS = [
  ["complaints", "Complaint summary"],
  ["localities", "By locality"],
  ["departments", "By department"],
  ["sla", "SLA performance"],
];

const label = (key) =>
  key === "_id"
    ? "Group"
    : key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

const text = (value) => {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return Object.values(value).map(text).join(" / ");
  return String(value);
};

// Renders whatever shape each report returns: numbers, objects or row lists
function Value({ data }) {
  if (Array.isArray(data)) {
    if (!data.length) return <p>No data yet.</p>;
    const columns = Object.keys(data[0]);
    return (
      <table>
        <thead>
          <tr>{columns.map((c) => <th key={c}>{label(c)}</th>)}</tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>{columns.map((c) => <td key={c}>{text(row[c])}</td>)}</tr>
          ))}
        </tbody>
      </table>
    );
  }

  if (data && typeof data === "object") {
    return Object.entries(data).map(([key, value]) => (
      <div key={key}>
        <strong>{label(key)}: </strong>
        <Value data={value} />
      </div>
    ));
  }

  return <span>{text(data)}</span>;
}

export default function AdminReports() {
  const [results, setResults] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    REPORTS.forEach(async ([key]) => {
      try {
        const { data } = await api.get(`/reports/${key}`);
        const rest = { ...data };
        delete rest.message;
        delete rest.success;
        setResults((previous) => ({ ...previous, [key]: rest }));
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load reports.");
      }
    });
  }, []);

  return (
    <div className="work">
      {error && <p className="work-error">{error}</p>}
      {REPORTS.map(([key, title]) => (
        <div className="work-card" key={key}>
          <h3>{title}</h3>
          {results[key] ? <Value data={results[key]} /> : <p>Loading…</p>}
        </div>
      ))}
    </div>
  );
}
