
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../../services/api";
import "./Auth.css";

function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();

  const registrationId = location.state?.registrationId || "";
  const email = location.state?.email || "";
  const mobile = location.state?.mobile || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleVerify = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!registrationId) {
      setError("Registration session is missing. Please register again.");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    try {
      setLoading(true);

      const response = await api.post(
        "/citizen-auth/verify-email",
        {
          registrationId,
          otp,
        }
      );

      const { token, user } = response.data.data || {};

      // Without SMS verification, email OTP completes the registration
      if (token && user) {
        localStorage.setItem("nammaCivicToken", token);
        localStorage.setItem("nammaCivicUser", JSON.stringify(user));
        navigate("/citizen/dashboard", { replace: true });
      } else if (response.data.success) {
        navigate("/verify-sms", {
          state: {
            registrationId,
            email,
            mobile,
          },
        });
      } else {
        setError(
          response.data.message || "Email verification failed."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to verify email. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setMessage("");

    if (!registrationId) {
      setError("Registration session is missing. Please register again.");
      return;
    }

    try {
      setResending(true);

      const response = await api.post(
        "/citizen-auth/resend-email",
        {
          registrationId,
        }
      );

      setMessage(
        response.data.message ||
          "A new OTP has been sent to your email."
      );

      setOtp("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to resend OTP. Please try again."
      );
    } finally {
      setResending(false);
    }
  };

  // Prevent verification when the page is opened without registration state.
  if (!registrationId) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-heading">
            <h1>Registration Session Missing</h1>
            <p>
              Please start registration again to receive your verification OTP.
            </p>
          </div>

          <Link to="/register" className="auth-submit-button">
            Go to Registration
          </Link>

          <Link to="/" className="auth-back-link">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-heading">
          <h1>Verify Your Email</h1>
          <p>
            Enter the 6-digit OTP sent to your email address.
          </p>
        </div>

        <form onSubmit={handleVerify}>
          <div className="auth-form-group">
            <label htmlFor="registeredEmail">
              Registered Email Address
            </label>

            <input
              type="email"
              id="registeredEmail"
              value={email}
              readOnly
              placeholder="Email address"
            />
          </div>

          <div className="auth-form-group">
            <label htmlFor="otp">Email OTP</label>

            <input
              type="text"
              id="otp"
              name="otp"
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) =>
                setOtp(
                  e.target.value.replace(/\D/g, "").slice(0, 6)
                )
              }
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              required
            />
          </div>

          {error && <p className="auth-error">{error}</p>}

          {message && (
            <p className="auth-success">{message}</p>
          )}

          <button
            type="submit"
            className="auth-submit-button"
            disabled={loading || resending}
          >
            {loading ? "Verifying..." : "Verify Email"}
          </button>
        </form>

        <div className="auth-resend-section">
          <p>Didn't receive the OTP?</p>

          <button
            type="button"
            className="auth-link-button"
            onClick={handleResend}
            disabled={resending || loading}
          >
            {resending ? "Sending..." : "Resend OTP"}
          </button>
        </div>

        <Link to="/register" className="auth-back-link">
          Back to Registration
        </Link>
      </div>
    </div>
  );
}

export default VerifyEmail;
