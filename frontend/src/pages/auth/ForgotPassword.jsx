import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "./Auth.css";

export default function ForgotPassword() {
  const [form, setForm] = useState({ email: "", otp: "", newPassword: "" });
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post(`/password/${sent ? "reset" : "forgot"}`, form);
      setMessage(data.message);
      setSent(true);
    } catch (err) {
      setMessage(err.response?.data?.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const field = (name, label, type) => (
    <div className="auth-form-group">
      <label htmlFor={name}>{label}</label>
      <input id={name} type={type} required value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
    </div>
  );

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-heading"><h1>Reset Password</h1></div>
        <form onSubmit={submit}>
          {field("email", "Registered email", "email")}
          {sent && field("otp", "6-digit code", "text")}
          {sent && field("newPassword", "New password", "password")}
          {message && <p>{message}</p>}
          <button className="auth-submit-button" disabled={busy}>
            {sent ? "Change password" : "Send code"}
          </button>
        </form>
        <Link to="/login" className="auth-back-link">Back to Login</Link>
      </div>
    </div>
  );
}
