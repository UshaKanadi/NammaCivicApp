import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../../services/api";
import "../../pages/portal.css";

const BLANK = { currentPassword: "", newPassword: "", confirmPassword: "" };

// Floating notifications (all roles) and password change (staff)
export default function AccountTools() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState("");
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [form, setForm] = useState(BLANK);
  const [message, setMessage] = useState("");
  const signedIn = pathname.endsWith("/dashboard") && localStorage.getItem("nammaCivicToken");
  let role = "";
  try {
    role = JSON.parse(localStorage.getItem("nammaCivicUser"))?.role || "";
  } catch {
    role = "";
  }

  const load = async () => {
    try {
      const { data } = await api.get("/notifications");
      setItems(data.notifications);
      setUnread(data.unreadCount);
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    if (!signedIn) return undefined;
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [signedIn, pathname]);

  if (!signedIn) return null;

  const readAll = async () => {
    await api.patch("/notifications/read-all");
    await load();
  };

  const changePassword = async (event) => {
    event.preventDefault();
    try {
      const { data } = await api.put("/auth/change-password", form);
      setMessage(data.message);
      setForm(BLANK);
    } catch (err) {
      setMessage(err.response?.data?.message || "Unable to change the password.");
    }
  };

  return (
    <div className="work account-tools">
      {open === "notes" && (
        <div className="work-card account-panel">
          <button onClick={readAll}>Mark all read</button>
          {!items.length && <p>No notifications yet.</p>}
          {items.map((note) => (
            <p key={note._id} style={{ fontWeight: note.isRead ? 400 : 700 }}>
              {note.title}<br /><small>{note.message}</small>
            </p>
          ))}
        </div>
      )}
      {open === "password" && (
        <form className="work-card account-panel work-grid" onSubmit={changePassword}>
          {Object.keys(BLANK).map((key) => (
            <input key={key} type="password" required aria-label={key}
              placeholder={key.replace(/([A-Z])/g, " $1").toLowerCase()} value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          ))}
          <button>Change password</button>
          {message && <p>{message}</p>}
        </form>
      )}
      <button onClick={() => setOpen(open === "notes" ? "" : "notes")}>
        Notifications{unread ? ` (${unread})` : ""}
      </button>{" "}
      {role !== "citizen" && (
        <button onClick={() => setOpen(open === "password" ? "" : "password")}>Password</button>
      )}
    </div>
  );
}
