
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import ComplaintForm from "./ComplaintForm";
import "./CitizenDashboard.css";

const SAMPLE_USER = {
  fullName: "Test Citizen",
  email: "citizen@example.com",
  mobile: "9876543210",
  address: "Kalaburagi, Karnataka",
  locality: "Kalaburagi",
  preferredLanguage: "English",
};

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "complaints", label: "My Complaints", icon: "▤" },
  { id: "report", label: "Report an Issue", icon: "+" },
  { id: "profile", label: "My Profile", icon: "◉" },
];

function getResponseData(response) {
  const body = response?.data;

  if (body?.data !== undefined) {
    return body.data;
  }

  return body;
}

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function getComplaintStatus(complaint) {
  return (
    complaint?.status ||
    complaint?.currentStatus ||
    "Submitted"
  );
}

function getComplaintId(complaint) {
  return (
    complaint?._id ||
    complaint?.id ||
    complaint?.complaintId ||
    ""
  );
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function CitizenDashboard() {
  const navigate = useNavigate();

  const isPreview =
    new URLSearchParams(window.location.search).get("preview") === "1";

  const [activeSection, setActiveSection] = useState("overview");
  const [user, setUser] = useState(isPreview ? SAMPLE_USER : null);
  const [complaints, setComplaints] = useState([]);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  const [loading, setLoading] = useState(!isPreview);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (isPreview) {
      setUser(SAMPLE_USER);
      setLoading(false);
      return;
    }

    const token = localStorage.getItem("nammaCivicToken");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [profileResult, complaintsResult] =
        await Promise.allSettled([
          api.get("/citizen/me"),
          api.get("/complaints/my"),
        ]);

      if (profileResult.status === "fulfilled") {
        const profileData = getResponseData(profileResult.value);
        const profile = profileData?.user || profileData;

        if (profile && typeof profile === "object") {
          setUser(profile);

          localStorage.setItem(
            "nammaCivicUser",
            JSON.stringify(profile)
          );
        }
      } else {
        console.error(
          "Unable to load citizen profile:",
          profileResult.reason
        );
      }

      if (complaintsResult.status === "fulfilled") {
        const complaintData = getResponseData(complaintsResult.value);

        const list = Array.isArray(complaintData)
          ? complaintData
          : complaintData?.complaints ||
            complaintData?.items ||
            [];

        setComplaints(Array.isArray(list) ? list : []);
      } else {
        setComplaints([]);

        console.error(
          "Unable to load complaints:",
          complaintsResult.reason
        );

        setError(
          "Your profile loaded, but complaints could not be retrieved."
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isPreview, navigate]);

  // Refresh the dashboard after a complaint is successfully submitted.
  const handleComplaintSuccess = async () => {
    setMessage("Your complaint has been submitted successfully!");
    setError("");
    setActiveSection("complaints");
    setSelectedComplaint(null);

    await loadDashboard();
  };

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = useMemo(() => {
    const total = complaints.length;

    const countByStatus = (words) =>
      complaints.filter((complaint) => {
        const status = getComplaintStatus(complaint).toLowerCase();

        return words.some((word) => status.includes(word));
      }).length;

    return {
      total,

      pending: countByStatus([
        "submitted",
        "pending",
        "approved",
        "assigned",
        "reopened",
      ]),

      inProgress: countByStatus([
        "progress",
        "working",
        "investigating",
      ]),

      resolved: countByStatus([
        "resolved",
        "closed",
      ]),
    };
  }, [complaints]);

  const handleLogout = () => {
    localStorage.removeItem("nammaCivicToken");
    localStorage.removeItem("nammaCivicUser");

    navigate("/login", { replace: true });
  };

  const openComplaint = async (complaint) => {
    const id = getComplaintId(complaint);

    if (!id) {
      setError("Complaint ID is unavailable.");
      return;
    }

    setSelectedComplaint(complaint);
    setDetailsLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.get(`/complaints/${id}`);
      const data = getResponseData(response);

      setSelectedComplaint(data?.complaint || data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDetailsLoading(false);
    }
  };

  const confirmResolution = async () => {
    const id = getComplaintId(selectedComplaint);

    if (!id) return;

    const confirmed = window.confirm(
      "Have you checked the issue and confirmed that it is resolved?"
    );

    if (!confirmed) return;

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      await api.patch(
        `/complaints/${id}/confirm-resolution`,
        { confirmation: "Confirmed" }
      );

      setMessage(
        "Your resolution confirmation has been submitted."
      );

      setSelectedComplaint(null);
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const requestReopening = async () => {
    const id = getComplaintId(selectedComplaint);

    if (!id) return;

    const reason = window.prompt(
      "Please explain why the issue is not resolved:"
    );

    if (!reason || !reason.trim()) return;

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      await api.post(`/complaints/${id}/reopen`, {
        reason: reason.trim(),
      });

      setMessage("Your reopening request has been submitted.");

      setSelectedComplaint(null);
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const renderComplaintStatus = (complaint) => {
    const status = getComplaintStatus(complaint);

    const className = status
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");

    return (
      <span className={`dashboard-status ${className}`}>
        {status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="citizen-dashboard dashboard-loading">
        <div className="dashboard-loader" />
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  return (
    <div className="citizen-dashboard">
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">
          <span className="dashboard-brand-icon">N</span>

          <div>
            <h2>NammaCivic</h2>
            <small>Citizen Portal</small>
          </div>
        </div>

        <nav className="dashboard-navigation">
          <p className="dashboard-nav-heading">MENU</p>

          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={
                activeSection === item.id
                  ? "dashboard-nav-item active"
                  : "dashboard-nav-item"
              }
              onClick={() => {
                setActiveSection(item.id);
                setSelectedComplaint(null);
                setError("");
                setMessage("");
              }}
            >
              <span className="dashboard-nav-icon">
                {item.icon}
              </span>

              {item.label}
            </button>
          ))}
        </nav>

        <div className="dashboard-sidebar-footer">
          <p>Making Kalaburagi better, together.</p>

          <button
            type="button"
            className="dashboard-logout"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <p className="dashboard-breadcrumb">
              NammaCivic / Citizen
            </p>

            <h2>
              {NAV_ITEMS.find(
                (item) => item.id === activeSection
              )?.label || "Dashboard"}
            </h2>
          </div>

          <div className="dashboard-user">
            <span className="dashboard-avatar">
              {(user?.fullName || "C").charAt(0).toUpperCase()}
            </span>

            <span>{user?.fullName || "Citizen"}</span>
          </div>
        </header>

        <div className="dashboard-content">
          {isPreview && (
            <div className="dashboard-notice">
              Preview mode: sample information is displayed.
            </div>
          )}

          {error && (
            <div className="dashboard-alert error" role="alert">
              {error}

              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
              >
                ×
              </button>
            </div>
          )}

          {message && (
            <div className="dashboard-alert success" role="status">
              {message}

              <button
                type="button"
                onClick={() => setMessage("")}
                aria-label="Dismiss message"
              >
                ×
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeSection === "overview" && (
            <>
              <section className="dashboard-welcome">
                <div>
                  <p className="dashboard-eyebrow">
                    CITIZEN DASHBOARD
                  </p>

                  <h1>
                    Welcome, {user?.fullName?.split(" ")[0] || "Citizen"}!
                  </h1>

                  <p>
                    Report civic issues and follow the progress
                    of your complaints in your locality.
                  </p>

                  <button
                    type="button"
                    className="dashboard-primary-button"
                    onClick={() => setActiveSection("report")}
                  >
                    + Report an Issue
                  </button>
                </div>
              </section>

              <section className="dashboard-stats">
                <article className="dashboard-stat-card">
                  <span>Total Complaints</span>
                  <strong>{stats.total}</strong>
                </article>

                <article className="dashboard-stat-card">
                  <span>Pending</span>
                  <strong>{stats.pending}</strong>
                </article>

                <article className="dashboard-stat-card">
                  <span>In Progress</span>
                  <strong>{stats.inProgress}</strong>
                </article>

                <article className="dashboard-stat-card">
                  <span>Resolved / Closed</span>
                  <strong>{stats.resolved}</strong>
                </article>
              </section>

              <section className="dashboard-panel">
                <div className="dashboard-panel-heading">
                  <div>
                    <h2>Recent Complaints</h2>
                    <p>Updates on the issues you have reported.</p>
                  </div>

                  <button
                    type="button"
                    className="dashboard-text-button"
                    onClick={() => setActiveSection("complaints")}
                  >
                    View all
                  </button>
                </div>

                {complaints.length === 0 ? (
                  <div className="dashboard-empty">
                    <h3>No complaints yet</h3>

                    <p>
                      When you report a civic issue, it will
                      appear here.
                    </p>

                    <button
                      type="button"
                      className="dashboard-primary-button"
                      onClick={() => setActiveSection("report")}
                    >
                      Report your first issue
                    </button>
                  </div>
                ) : (
                  <div className="dashboard-table-wrap">
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>Complaint ID</th>
                          <th>Issue</th>
                          <th>Date</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {complaints.slice(0, 5).map((complaint) => (
                          <tr key={getComplaintId(complaint)}>
                            <td>
                              {complaint.complaintId ||
                                getComplaintId(complaint)}
                            </td>

                            <td>
                              {complaint.title || "Civic issue"}
                            </td>

                            <td>
                              {formatDate(
                                complaint.createdAt ||
                                complaint.submittedAt
                              )}
                            </td>

                            <td>
                              {renderComplaintStatus(complaint)}
                            </td>

                            <td>
                              <button
                                type="button"
                                className="dashboard-text-button"
                                onClick={() => openComplaint(complaint)}
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {/* MY COMPLAINTS */}
          {activeSection === "complaints" && (
            <section className="dashboard-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>My Complaints</h2>

                  <p>
                    View the status and details of your reported issues.
                  </p>
                </div>
              </div>

              {complaints.length === 0 ? (
                <div className="dashboard-empty">
                  <h3>No complaints found</h3>
                  <p>You have not submitted any complaints yet.</p>
                </div>
              ) : (
                <div className="dashboard-table-wrap">
                  <table className="dashboard-table">
                    <thead>
                      <tr>
                        <th>Complaint ID</th>
                        <th>Title</th>
                        <th>Locality</th>
                        <th>Submitted</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {complaints.map((complaint) => (
                        <tr key={getComplaintId(complaint)}>
                          <td>
                            {complaint.complaintId ||
                              getComplaintId(complaint)}
                          </td>

                          <td>
                            {complaint.title || "Civic issue"}
                          </td>

                          <td>
                            {complaint.locality?.name ||
                              complaint.locality ||
                              "—"}
                          </td>

                          <td>
                            {formatDate(complaint.createdAt)}
                          </td>

                          <td>
                            {renderComplaintStatus(complaint)}
                          </td>

                          <td>
                            <button
                              type="button"
                              className="dashboard-text-button"
                              onClick={() => openComplaint(complaint)}
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* REPORT AN ISSUE */}
          {activeSection === "report" && (
            <section className="dashboard-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Report a Civic Issue</h2>

                  <p>
                    Help make Kalaburagi better by reporting civic
                    problems in your locality.
                  </p>
                </div>
              </div>

              {isPreview ? (
                <div className="dashboard-notice">
                  Complaint submission is disabled in preview mode.
                  Please log in as a citizen to submit a real complaint.
                </div>
              ) : (
                <ComplaintForm
                  user={user}
                  onSuccess={handleComplaintSuccess}
                  onCancel={() => setActiveSection("overview")}
                />
              )}
            </section>
          )}

          {/* MY PROFILE */}
          {activeSection === "profile" && (
            <section className="dashboard-panel">
              <h2>My Profile</h2>
              <p>Your registered citizen information.</p>

              <div className="dashboard-profile-grid">
                <div>
                  <span>Full Name</span>
                  <strong>{user?.fullName || "—"}</strong>
                </div>

                <div>
                  <span>Email</span>
                  <strong>{user?.email || "—"}</strong>
                </div>

                <div>
                  <span>Mobile Number</span>
                  <strong>{user?.mobile || "—"}</strong>
                </div>

                <div>
                  <span>Address</span>
                  <strong>{user?.address || "—"}</strong>
                </div>

                <div>
                  <span>Locality</span>
                  <strong>
                    {user?.locality?.name ||
                      user?.locality ||
                      "—"}
                  </strong>
                </div>

                <div>
                  <span>Preferred Language</span>
                  <strong>
                    {user?.preferredLanguage || "English"}
                  </strong>
                </div>
              </div>
            </section>
          )}

          {/* COMPLAINT DETAILS MODAL */}
          {selectedComplaint && (
            <div className="dashboard-modal-backdrop">
              <section
                className="dashboard-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="complaint-details-title"
              >
                <div className="dashboard-modal-heading">
                  <h2 id="complaint-details-title">
                    Complaint Details
                  </h2>

                  <button
                    type="button"
                    onClick={() => setSelectedComplaint(null)}
                    aria-label="Close complaint details"
                  >
                    ×
                  </button>
                </div>

                {detailsLoading ? (
                  <p>Loading complaint details...</p>
                ) : (
                  <>
                    <p>
                      <strong>Complaint ID:</strong>{" "}
                      {selectedComplaint.complaintId ||
                        getComplaintId(selectedComplaint)}
                    </p>

                    <p>
                      <strong>Title:</strong>{" "}
                      {selectedComplaint.title || "—"}
                    </p>

                    <p>
                      <strong>Description:</strong>{" "}
                      {selectedComplaint.description || "—"}
                    </p>

                    <p>
                      <strong>Status:</strong>{" "}
                      {getComplaintStatus(selectedComplaint)}
                    </p>

                    <p>
                      <strong>Address:</strong>{" "}
                      {selectedComplaint.address || "—"}
                    </p>

                    <p>
                      <strong>Submitted:</strong>{" "}
                      {formatDate(selectedComplaint.createdAt)}
                    </p>

                    {Array.isArray(selectedComplaint.images) &&
                      selectedComplaint.images.length > 0 && (
                        <div className="dashboard-complaint-images">
                          {selectedComplaint.images.map(
                            (image, index) => {
                              const imageUrl =
                                typeof image === "string"
                                  ? image
                                  : image?.url;

                              return imageUrl ? (
                                <img
                                  key={`${imageUrl}-${index}`}
                                  src={imageUrl}
                                  alt={`Complaint evidence ${index + 1}`}
                                />
                              ) : null;
                            }
                          )}
                        </div>
                      )}

                    {(getComplaintStatus(selectedComplaint) === "Closed" ||
                selectedComplaint.citizenConfirmation?.status === "Confirmed") && (
              <div className="dashboard-modal-actions">
                <button type="button" className="dashboard-secondary-button"
                  disabled={actionLoading} onClick={requestReopening}>
                  Request Reopening
                </button>
              </div>
            )}

            {getComplaintStatus(selectedComplaint) === "Resolved" &&
              (selectedComplaint.citizenConfirmation?.status || "Pending") === "Pending" && (
                      <div className="dashboard-modal-actions">
                        <button
                          type="button"
                          className="dashboard-primary-button"
                          disabled={actionLoading}
                          onClick={confirmResolution}
                        >
                          Confirm Resolution
                        </button>

                        <button
                          type="button"
                          className="dashboard-secondary-button"
                          disabled={actionLoading}
                          onClick={requestReopening}
                        >
                          Issue Not Resolved
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default CitizenDashboard;
