import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import "../portal.css";

const EMPTY = {
  fullName: "",
  email: "",
  mobile: "",
  password: "",
  address: "",
  locality: "",
  preferredLanguage: "English",
};

const errorText = (err) => err.response?.data?.message || "Something went wrong.";

export default function AdminOfficerManagement({ isSuperAdmin }) {
  // The API lets a Super Admin create Admins, and an Admin create Officers
  const newRole = isSuperAdmin ? "admin" : "officer";
  const [staff, setStaff] = useState([]);
  const [localities, setLocalities] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const [staffRes, localityRes] = await Promise.all([
        api.get("/auth/staff?limit=100"),
        api.get("/localities?limit=100"),
      ]);
      setStaff(staffRes.data.data.staff);
      setLocalities(localityRes.data.data);
    } catch (err) {
      setError(errorText(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (request) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await request();
      setMessage(response.data.message);
      await load();
      return true;
    } catch (err) {
      setError(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const create = async (event) => {
    event.preventDefault();
    if (await run(() => api.post(`/auth/${newRole}/create`, form))) {
      setForm(EMPTY);
    }
  };

  const edit = (person) => {
    const fullName = window.prompt("Full name", person.fullName);
    if (fullName === null) return;
    const email = window.prompt("Email", person.email);
    if (email === null) return;
    const mobile = window.prompt("10-digit mobile", person.mobile);
    if (mobile === null) return;
    run(() => api.patch(`/auth/staff/${person._id}`, { fullName, email, mobile }));
  };

  const field = (name, label, type = "text") => (
    <input
      type={type}
      placeholder={label}
      aria-label={label}
      required
      value={form[name]}
      onChange={(e) => setForm({ ...form, [name]: e.target.value })}
    />
  );

  return (
    <div className="work">
      {error && <p className="work-error">{error}</p>}
      {message && <p className="work-ok">{message}</p>}

      <form className="work-card" onSubmit={create}>
        <h3>Register {newRole === "admin" ? "Admin" : "Officer"}</h3>
        <div className="work-grid">
          {field("fullName", "Full name")}
          {field("email", "Email", "email")}
          {field("mobile", "10-digit mobile")}
          {field("password", "Password (8+, Aa1@)", "password")}
          {field("address", "Address")}
          {field("locality", "Locality name")}
          <select
            aria-label="Preferred language"
            value={form.preferredLanguage}
            onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
          >
            <option>English</option>
            <option>Kannada</option>
          </select>
          <button disabled={busy}>Create account</button>
        </div>
      </form>

      <div className="work-card">
        <h3>Staff accounts</h3>
        <table>
          <thead>
            <tr><th>Name</th><th>Role</th><th>Email</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {staff.map((person) => (
              <tr key={person._id}>
                <td>{person.fullName}</td>
                <td>{person.role}</td>
                <td>{person.email}</td>
                <td>{person.isActive ? "Active" : "Inactive"}</td>
                <td>
                  <button disabled={busy} onClick={() => edit(person)}>Edit</button>{" "}
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        api.patch(`/auth/staff/${person._id}/status`, {
                          isActive: !person.isActive,
                        })
                      )
                    }
                  >
                    {person.isActive ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="work-card">
        <h3>Officer for each locality</h3>
        <p>Complaints can be assigned only after their locality has an officer.</p>
        <table>
          <tbody>
            {localities.map((locality) => (
              <tr key={locality._id}>
                <td>{locality.name}</td>
                <td>
                  {locality.assignedOfficer ? (
                    <>
                      {staff.find((p) => p._id === locality.assignedOfficer)?.fullName ||
                        "Assigned"}{" "}
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(() => api.patch(`/localities/${locality._id}/remove-officer`, {}))
                        }
                      >
                        Remove
                      </button>
                    </>
                  ) : (
                    <select
                      aria-label={`Officer for ${locality.name}`}
                      value=""
                      disabled={busy || !locality.isActive}
                      onChange={(e) =>
                        run(() =>
                          api.patch(`/localities/${locality._id}/assign-officer`, {
                            officerId: e.target.value,
                          })
                        )
                      }
                    >
                      <option value="">Assign officer…</option>
                      {staff
                        .filter((p) => p.role === "officer" && p.isActive)
                        .map((p) => (
                          <option key={p._id} value={p._id}>{p.fullName}</option>
                        ))}
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
