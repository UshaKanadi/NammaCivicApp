import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import "../portal.css";

function OfficerDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await api.get("/dashboard/officer");
      setData(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load complaints.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (id, body) => {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/complaints/${id}/status`, body);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update the complaint.");
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("nammaCivicToken");
    localStorage.removeItem("nammaCivicUser");
    navigate("/login");
  };

  return (
    <div className="work work-page">
      <header className="work-bar">
        <h2>NammaCivic – Officer Portal</h2>
        <button onClick={handleLogout}>Logout</button>
      </header>

      {error && <p className="work-error">{error}</p>}
      {!data && !error && <p>Loading…</p>}

      {data && (
        <>
          <div className="work-grid">
            {Object.entries(data.stats).map(([name, value]) => (
              <div className="work-card" key={name}>
                {name.replace(/([A-Z])/g, " $1").toUpperCase()}
                <h2>{value}</h2>
              </div>
            ))}
          </div>

          {!data.complaints.length && <p>No complaints are assigned to you yet.</p>}

          {data.complaints.map((complaint) => (
            <div className="work-card" key={complaint._id}>
              <h3>{complaint.complaintId} · {complaint.title}</h3>
              <p>{complaint.description}</p>
              <p>
                {complaint.status} · {complaint.priority} · {complaint.locality?.name} ·{" "}
                {complaint.address}
              </p>
              <p>
                {complaint.images?.map((image) => (
                  <a href={image.url} target="_blank" rel="noreferrer" key={image.url}>
                    <img src={image.url} alt="Complaint" width="110" />{" "}
                  </a>
                ))}
              </p>

              {complaint.status === "Assigned" && (
                <button
                  disabled={busy}
                  onClick={() => update(complaint._id, { status: "In Progress" })}
                >
                  Start work
                </button>
              )}

              {complaint.status === "In Progress" && (
                <div className="work-bar">
                  <textarea
                    aria-label="Resolution description"
                    placeholder="What was done to resolve it?"
                    value={notes[complaint._id] || ""}
                    onChange={(e) => setNotes({ ...notes, [complaint._id]: e.target.value })}
                  />
                  <button
                    disabled={busy || !notes[complaint._id]?.trim()}
                    onClick={() =>
                      update(complaint._id, {
                        status: "Resolved",
                        resolutionDescription: notes[complaint._id],
                      })
                    }
                  >
                    Mark resolved
                  </button>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export default OfficerDashboard;
