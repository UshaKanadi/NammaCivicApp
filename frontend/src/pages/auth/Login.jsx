
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";
import "./Auth.css";

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    identifier: "",
    password: "",
  });

  const [accountType, setAccountType] = useState("citizen");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.identifier.trim() || !formData.password) {
      setError("Please enter your email/mobile number and password.");
      return;
    }

    try {
      setLoading(true);

      const identifier = formData.identifier.trim();
      const response =
        accountType === "citizen"
          ? await api.post("/citizen-auth/login", {
              identifier,
              password: formData.password,
            })
          : await api.post(`/auth/${accountType}/login`, {
              email: identifier,
              password: formData.password,
            });

      const { token, user } = response.data.data;

      if (!token) {
        throw new Error("Login token was not received.");
      }

      localStorage.setItem("nammaCivicToken", token);
      localStorage.setItem("nammaCivicUser", JSON.stringify(user));

      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-heading">
          <h1>Welcome Back!</h1>
          <p>Login to your NammaCivic account</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="auth-form-group">
            <label htmlFor="accountType">Login as</label>
            <select
              id="accountType"
              value={accountType}
              onChange={(e) => {
                setAccountType(e.target.value);
                setError("");
              }}
            >
              <option value="citizen">Citizen</option>
              <option value="officer">Officer</option>
              <option value="admin">Admin</option>
              <option value="super-admin">Super Admin</option>
            </select>
          </div>

          <div className="auth-form-group">
            <label htmlFor="identifier">Email or Mobile Number</label>
            <input
              type="text"
              id="identifier"
              name="identifier"
              placeholder="Enter email or mobile number"
              value={formData.identifier}
              onChange={handleChange}
              autoComplete="username"
              required
            />
          </div>

          <div className="auth-form-group">
            <label htmlFor="password">Password</label>

            <div className="password-input-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {error && <p className="auth-error">{error}</p>}

          <button
            type="submit"
            className="auth-submit-button"
            disabled={loading}
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="auth-footer-text">
          <Link to="/forgot-password">Forgot password?</Link>
        </p>

        <p className="auth-footer-text">
          Don't have an account?{" "}
          <Link to="/register">Create an account</Link>
        </p>

        <Link to="/" className="auth-back-link">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default Login;
