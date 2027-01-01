
    import { useCallback, useEffect, useMemo, useState } from "react";
    import api from "../../services/api";
    import "./AdminComplaintManagement.css";

    const REJECTION_REASONS = [
    "Duplicate complaint",
    "Insufficient information",
    "Outside municipal jurisdiction",
    "Invalid or misleading report",
    "Other",
    ];

    const STATUSES = [
    "All",
    "Submitted",
    "Under Review",
    "Assigned",
    "In Progress",
    "Resolved",
    "Closed",
    "Rejected",
    ];

    function responseData(response) {
    const body = response?.data;
    return body?.data !== undefined ? body.data : body;
    }

    function errorMessage(error) {
    return (
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        "Something went wrong. Please try again."
    );
    }

    function complaintId(complaint) {
    return complaint?._id || complaint?.id || "";
    }

    function complaintStatus(complaint) {
    return complaint?.status || complaint?.currentStatus || "Submitted";
    }

    function dateLabel(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    }

    function normalizeList(data, keys = []) {
    if (Array.isArray(data)) return data;

    for (const key of keys) {
        if (Array.isArray(data?.[key])) return data[key];
    }

    return [];
    }

    function AdminComplaintManagement() {
    const [complaints, setComplaints] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [selected, setSelected] = useState(null);

    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    const [modal, setModal] = useState("");
    const [rejectionReason, setRejectionReason] = useState("");
    const [rejectionExplanation, setRejectionExplanation] = useState("");
    const [departmentId, setDepartmentId] = useState("");
    const [reviewDecision, setReviewDecision] = useState("");
    const [reviewExplanation, setReviewExplanation] = useState("");
    const [reopeningRequest, setReopeningRequest] = useState(null);

    const loadComplaints = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
        const response = await api.get("/complaints");
        const data = responseData(response);

        setComplaints(
            normalizeList(data, ["complaints", "items", "results"])
        );
        } catch (err) {
        setError(errorMessage(err));
        setComplaints([]);
        } finally {
        setLoading(false);
        }
    }, []);

    const loadDepartments = useCallback(async () => {
        try {
        const response = await api.get("/departments?limit=100&status=active");
        const data = responseData(response);

        setDepartments(
            normalizeList(data, ["departments", "items"])
        );
        } catch (err) {
        console.error("Unable to load departments:", err);
        }
    }, []);

    useEffect(() => {
        loadComplaints();
        loadDepartments();
    }, [loadComplaints, loadDepartments]);

    const filteredComplaints = useMemo(() => {
        const query = search.trim().toLowerCase();

        return complaints.filter((complaint) => {
        const status = complaintStatus(complaint);
        const matchesStatus =
            statusFilter === "All" || status === statusFilter;

        const matchesSearch =
            !query ||
            [
            complaint.complaintId,
            complaint.title,
            complaint.category,
            complaint.address,
            complaint.locality?.name,
            complaint.locality,
            ]
            .filter(Boolean)
            .some((value) =>
                String(value).toLowerCase().includes(query)
            );

        return matchesStatus && matchesSearch;
        });
    }, [complaints, search, statusFilter]);

    const counts = useMemo(() => {
        const count = (status) =>
        complaints.filter(
            (item) => complaintStatus(item) === status
        ).length;

        return {
        total: complaints.length,
        submitted: count("Submitted"),
        underReview: count("Under Review"),
        assigned: count("Assigned"),
        inProgress: count("In Progress"),
        resolved: count("Resolved"),
        closed: count("Closed"),
        rejected: count("Rejected"),
        };
    }, [complaints]);

    const refreshSelected = async (id) => {
        await loadComplaints();

        try {
        const response = await api.get(`/complaints/${id}`);
        const data = responseData(response);
        setSelected(data?.complaint || data);
        } catch {
        setSelected(null);
        }
    };

    const openDetails = async (complaint) => {
        setSelected(complaint);
        setModal("details");
        setError("");
        setMessage("");

        try {
        const response = await api.get(
            `/complaints/${complaintId(complaint)}`
        );
        const data = responseData(response);
        setSelected(data?.complaint || data);
        } catch (err) {
        setError(errorMessage(err));
        }
    };

    const closeModal = () => {
        if (actionLoading) return;
        setModal("");
        setReopeningRequest(null);
    };

    const runAction = async (request) => {
        setActionLoading(true);
        setError("");
        setMessage("");

        try {
        const response = await request();
        const data = responseData(response);

        setMessage(
            data?.message ||
            response?.data?.message ||
            "The complaint has been updated successfully."
        );

        const id = complaintId(selected);
        setModal("");
        setReopeningRequest(null);

        if (id) {
            await refreshSelected(id);
        } else {
            await loadComplaints();
        }

        setSelected(null);
        } catch (err) {
        setError(errorMessage(err));
        } finally {
        setActionLoading(false);
        }
    };

    const approveComplaint = () => {
        if (!selected) return;

        runAction(() =>
        api.patch(
            `/complaints/${complaintId(selected)}/approve`
        )
        );
    };

    const rejectComplaint = (event) => {
        event.preventDefault();

        if (!rejectionReason || !rejectionExplanation.trim()) {
        setError("Select a rejection reason and provide an explanation.");
        return;
        }

        runAction(() =>
        api.patch(
            `/complaints/${complaintId(selected)}/reject`,
            {
            rejectionReason,
            rejectionExplanation: rejectionExplanation.trim(),
            }
        )
        );
    };

    const assignComplaint = (event) => {
        event.preventDefault();

        runAction(() =>
        api.patch(
            `/complaints/${complaintId(selected)}/assign`,
            departmentId ? { departmentId } : {}
        )
        );
    };

    const closeComplaint = () => {
        if (
        !window.confirm(
            "Confirm that this complaint should be manually closed?"
        )
        ) {
        return;
        }

        runAction(() =>
        api.patch(
            `/complaints/${complaintId(selected)}/close`
        )
        );
    };

    const reviewReopening = (event) => {
        event.preventDefault();

        if (!reviewDecision || !reviewExplanation.trim()) {
        setError("Select a decision and provide an explanation.");
        return;
        }

        runAction(() =>
        api.patch(
            `/complaints/${complaintId(selected)}/reopening/${reopeningRequest?._id || reopeningRequest?.id}/review`,
            {
            decision: reviewDecision,
            reviewExplanation: reviewExplanation.trim(),
            }
        )
        );
    };

    const getReopeningRequests = (complaint) => {
        const requests =
        complaint?.reopeningRequests ||
        complaint?.reopeningHistory ||
        [];

        return Array.isArray(requests) ? requests : [];
    };

    const statusClass = (status) =>
        String(status)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");

    return (
        <div className="admin-complaints">
        <div className="ac-page-heading">
            <div>
            <p className="ac-eyebrow">ADMINISTRATION</p>
            <h2>Complaint Management</h2>
            <p>
                Review citizen reports and manage the complaint lifecycle.
            </p>
            </div>

            <button
            type="button"
            className="ac-refresh-button"
            onClick={loadComplaints}
            disabled={loading}
            >
            ↻ Refresh
            </button>
        </div>

        {error && (
            <div className="ac-alert ac-error" role="alert">
            {error}
            <button type="button" onClick={() => setError("")}>
                ×
            </button>
            </div>
        )}

        {message && (
            <div className="ac-alert ac-success" role="status">
            {message}
            <button type="button" onClick={() => setMessage("")}>
                ×
            </button>
            </div>
        )}

        <section className="ac-stat-grid">
            {[
            ["Total", counts.total],
            ["Submitted", counts.submitted],
            ["Under Review", counts.underReview],
            ["Assigned", counts.assigned],
            ["In Progress", counts.inProgress],
            ["Resolved", counts.resolved],
            ["Closed", counts.closed],
            ["Rejected", counts.rejected],
            ].map(([label, value]) => (
            <article className="ac-stat-card" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
            </article>
            ))}
        </section>

        <section className="ac-list-panel">
            <div className="ac-list-heading">
            <div>
                <h3>All Complaints</h3>
                <p>
                {filteredComplaints.length} complaint(s) displayed
                </p>
            </div>
            </div>

            <div className="ac-filters">
            <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search complaint ID, title or locality"
                aria-label="Search complaints"
            />

            <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter complaints by status"
            >
                {STATUSES.map((status) => (
                <option key={status} value={status}>
                    {status === "All" ? "All statuses" : status}
                </option>
                ))}
            </select>
            </div>

            {loading ? (
            <div className="ac-empty">Loading complaints...</div>
            ) : filteredComplaints.length === 0 ? (
            <div className="ac-empty">
                <h3>No complaints found</h3>
                <p>
                There are no complaints matching the selected filters.
                </p>
            </div>
            ) : (
            <div className="ac-table-wrap">
                <table className="ac-table">
                <thead>
                    <tr>
                    <th>Complaint ID</th>
                    <th>Issue</th>
                    <th>Locality</th>
                    <th>Submitted</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Action</th>
                    </tr>
                </thead>

                <tbody>
                    {filteredComplaints.map((complaint) => (
                    <tr key={complaintId(complaint)}>
                        <td>
                        {complaint.complaintId ||
                            complaintId(complaint)}
                        </td>
                        <td>{complaint.title || "Civic issue"}</td>
                        <td>
                        {complaint.locality?.name ||
                            complaint.locality ||
                            "—"}
                        </td>
                        <td>{dateLabel(complaint.createdAt)}</td>
                        <td>{complaint.priority || "Medium"}</td>
                        <td>
                        <span
                            className={`ac-status ${statusClass(
                            complaintStatus(complaint)
                            )}`}
                        >
                            {complaintStatus(complaint)}
                        </span>
                        </td>
                        <td>
                        <button
                            type="button"
                            className="ac-view-button"
                            onClick={() => openDetails(complaint)}
                        >
                            Review
                        </button>
                        </td>
                    </tr>
                    ))}
                </tbody>
                </table>
            </div>
            )}
        </section>

        {modal && selected && (
            <div
            className="ac-modal-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeModal();
            }}
            >
            <section
                className="ac-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ac-modal-title"
            >
                <div className="ac-modal-heading">
                <div>
                    <p className="ac-eyebrow">COMPLAINT REVIEW</p>
                    <h2 id="ac-modal-title">
                    {modal === "details"
                        ? "Complaint Details"
                        : modal === "reject"
                        ? "Reject Complaint"
                        : modal === "assign"
                        ? "Assign Complaint"
                        : "Review Reopening Request"}
                    </h2>
                </div>

                <button
                    type="button"
                    onClick={closeModal}
                    disabled={actionLoading}
                    aria-label="Close dialog"
                >
                    ×
                </button>
                </div>

                {modal === "details" && (
                <>
                    <div className="ac-detail-grid">
                    <div>
                        <span>Complaint ID</span>
                        <strong>
                        {selected.complaintId ||
                            complaintId(selected)}
                        </strong>
                    </div>

                    <div>
                        <span>Status</span>
                        <strong>{complaintStatus(selected)}</strong>
                    </div>

                    <div>
                        <span>Title</span>
                        <strong>{selected.title || "—"}</strong>
                    </div>

                    <div>
                        <span>Category</span>
                        <strong>{selected.category || "—"}</strong>
                    </div>

                    <div>
                        <span>Locality</span>
                        <strong>
                        {selected.locality?.name ||
                            selected.locality ||
                            "—"}
                        </strong>
                    </div>

                    <div>
                        <span>Priority</span>
                        <strong>{selected.priority || "Medium"}</strong>
                    </div>

                    <div>
                        <span>Address</span>
                        <strong>{selected.address || "—"}</strong>
                    </div>

                    <div>
                        <span>Submitted</span>
                        <strong>{dateLabel(selected.createdAt)}</strong>
                    </div>
                    </div>

                    <div className="ac-description">
                    <span>Description</span>
                    <p>{selected.description || "No description provided."}</p>
                    </div>

                    {Array.isArray(selected.images) &&
                    selected.images.length > 0 && (
                        <div className="ac-evidence">
                        <h3>Complaint photographs</h3>
                        <div className="ac-image-grid">
                            {selected.images.map((image, index) => {
                            const url =
                                typeof image === "string"
                                ? image
                                : image?.url;

                            return url ? (
                                <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                key={`${url}-${index}`}
                                >
                                <img
                                    src={url}
                                    alt={`Complaint evidence ${index + 1}`}
                                />
                                </a>
                            ) : null;
                            })}
                        </div>
                        </div>
                    )}

                    <div className="ac-actions">
                    {complaintStatus(selected) === "Submitted" &&
                    selected.publicationStatus === "Pending" && (
                        <>
                        <button
                            type="button"
                            className="ac-primary"
                            disabled={actionLoading}
                            onClick={approveComplaint}
                        >
                            Approve
                        </button>

                        <button
                            type="button"
                            className="ac-danger"
                            disabled={actionLoading}
                            onClick={() => {
                            setRejectionReason("");
                            setRejectionExplanation("");
                            setModal("reject");
                            }}
                        >
                            Reject
                        </button>
                        </>
                    )}

                    {selected.publicationStatus === "Approved" &&
                    ["Submitted", "Under Review", "Assigned", "In Progress"].includes(
                      complaintStatus(selected)
                    ) && (
                        <button
                        type="button"
                        className="ac-primary"
                        disabled={actionLoading}
                        onClick={() => {
                            setDepartmentId("");
                            setModal("assign");
                        }}
                        >
                        Assign
                        </button>
                    )}

                    {complaintStatus(selected) === "Resolved" &&
                        selected.citizenConfirmation?.status === "Confirmed" && (
                        <button
                            type="button"
                            className="ac-primary"
                            disabled={actionLoading}
                            onClick={closeComplaint}
                        >
                            Close Complaint
                        </button>
                        )}
                    </div>

                    {getReopeningRequests(selected).length > 0 && (
                    <div className="ac-reopening">
                        <h3>Reopening requests</h3>

                        {getReopeningRequests(selected).map((request, index) => (
                        <div
                            className="ac-reopening-item"
                            key={request._id || request.id || index}
                        >
                            <div>
                            <strong>
                                {request.status || request.decision || "Request"}
                            </strong>
                            <p>
                                {request.reason ||
                                request.explanation ||
                                "No reason supplied."}
                            </p>
                            </div>

                            {!request.decision &&
                            !["Approved", "Rejected"].includes(
                                request.status
                            ) && (
                                <button
                                type="button"
                                className="ac-view-button"
                                onClick={() => {
                                    setReopeningRequest(request);
                                    setReviewDecision("");
                                    setReviewExplanation("");
                                    setModal("reopening");
                                }}
                                >
                                Review
                                </button>
                            )}
                        </div>
                        ))}
                    </div>
                    )}
                </>
                )}

                {modal === "reject" && (
                <form className="ac-form" onSubmit={rejectComplaint}>
                    <label>
                    Rejection reason
                    <select
                        required
                        value={rejectionReason}
                        onChange={(event) =>
                        setRejectionReason(event.target.value)
                        }
                    >
                        <option value="">Select a reason</option>
                        {REJECTION_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                            {reason}
                        </option>
                        ))}
                    </select>
                    </label>

                    <label>
                    Written explanation
                    <textarea
                        required
                        maxLength={1000}
                        rows={5}
                        value={rejectionExplanation}
                        onChange={(event) =>
                        setRejectionExplanation(event.target.value)
                        }
                        placeholder="Explain why this complaint is being rejected."
                    />
                    <small>
                        {rejectionExplanation.length}/1000 characters
                    </small>
                    </label>

                    <button
                    type="submit"
                    className="ac-danger"
                    disabled={actionLoading}
                    >
                    {actionLoading ? "Submitting..." : "Confirm Rejection"}
                    </button>
                </form>
                )}

                {modal === "assign" && (
                <form className="ac-form" onSubmit={assignComplaint}>
                    <label>
                    Department
                    <select
                        value={departmentId}
                        onChange={(event) =>
                        setDepartmentId(event.target.value)
                        }
                    >
                        <option value="">
                        Use automatic department assignment
                        </option>

                        {departments.map((department) => (
                        <option
                            key={department._id}
                            value={department._id}
                        >
                            {department.name ||
                            department.departmentName ||
                            department._id}
                        </option>
                        ))}
                    </select>
                    </label>

                    <p className="ac-form-note">
                    The backend accepts an optional departmentId.
                    Officer assignment remains governed by the locality
                    assignment configuration.
                    </p>

                    <button
                    type="submit"
                    className="ac-primary"
                    disabled={actionLoading}
                    >
                    {actionLoading ? "Assigning..." : "Confirm Assignment"}
                    </button>
                </form>
                )}

                {modal === "reopening" && (
                <form className="ac-form" onSubmit={reviewReopening}>
                    <label>
                    Decision
                    <select
                        required
                        value={reviewDecision}
                        onChange={(event) =>
                        setReviewDecision(event.target.value)
                        }
                    >
                        <option value="">Select decision</option>
                        <option value="Approved">Approve reopening</option>
                        <option value="Rejected">Reject reopening</option>
                    </select>
                    </label>

                    <label>
                    Review explanation
                    <textarea
                        required
                        rows={5}
                        value={reviewExplanation}
                        onChange={(event) =>
                        setReviewExplanation(event.target.value)
                        }
                        placeholder="Enter the reason for your decision."
                    />
                    </label>

                    <button
                    type="submit"
                    className="ac-primary"
                    disabled={actionLoading}
                    >
                    {actionLoading ? "Submitting..." : "Submit Review"}
                    </button>
                </form>
                )}

                {actionLoading && (
                <p className="ac-processing">Processing request...</p>
                )}
            </section>
            </div>
        )}
        </div>
    );
    }

    export default AdminComplaintManagement;
