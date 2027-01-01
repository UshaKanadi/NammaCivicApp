
    import { useCallback, useEffect, useMemo, useState } from "react";
    import api from "../../services/api";
    import "./AdminDepartmentLocalityManagement.css";

    const EMPTY_FORM = {
    name: "",
    code: "",
    description: "",
    city: "Kalaburagi",
    };

    function extractList(response) {
    const body = response?.data;
    const data = body?.data ?? body;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.departments)) return data.departments;
    if (Array.isArray(data?.localities)) return data.localities;

    return [];
    }

    function getId(item) {
    return item?._id || item?.id;
    }

    function getError(error) {
    return (
        error?.response?.data?.message ||
        error?.message ||
        "Something went wrong. Please try again."
    );
    }

    export default function AdminDepartmentLocalityManagement({
    initialSection = "departments",
    }) {
    const [activeTab, setActiveTab] = useState(initialSection);
    const [departments, setDepartments] = useState([]);
    const [localities, setLocalities] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [showForm, setShowForm] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);

    const isDepartment = activeTab === "departments";
    const currentItems = isDepartment ? departments : localities;

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
        const [departmentResponse, localityResponse] = await Promise.all([
            api.get("/departments?limit=100"),
            api.get("/localities?limit=100"),
        ]);

        setDepartments(extractList(departmentResponse));
        setLocalities(extractList(localityResponse));
        } catch (err) {
        setError(getError(err));
        } finally {
        setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    useEffect(() => {
        setActiveTab(initialSection);
    }, [initialSection]);

    const filteredItems = useMemo(() => {
        const term = search.trim().toLowerCase();

        return currentItems.filter((item) => {
        const matchesSearch =
            !term ||
            item.name?.toLowerCase().includes(term) ||
            item.code?.toLowerCase().includes(term) ||
            item.city?.toLowerCase().includes(term);

        const matchesStatus =
            statusFilter === "all" ||
            (statusFilter === "active" && item.isActive !== false) ||
            (statusFilter === "inactive" && item.isActive === false);

        return matchesSearch && matchesStatus;
        });
    }, [currentItems, search, statusFilter]);

    const activeCount = currentItems.filter(
        (item) => item.isActive !== false
    ).length;

    const inactiveCount = currentItems.length - activeCount;

    function changeTab(tab) {
        setActiveTab(tab);
        setSearch("");
        setStatusFilter("all");
        setShowForm(false);
        setEditingItem(null);
        setForm(EMPTY_FORM);
        setError("");
        setSuccess("");
    }

    function openCreateForm() {
        setEditingItem(null);
        setForm(EMPTY_FORM);
        setShowForm(true);
        setError("");
        setSuccess("");
    }

    function openEditForm(item) {
        setEditingItem(item);
        setForm({
        name: item.name || "",
        code: item.code || "",
        description: item.description || "",
        city: item.city || "Kalaburagi",
        });
        setShowForm(true);
        setError("");
        setSuccess("");
    }

    function closeForm() {
        if (saving) return;

        setShowForm(false);
        setEditingItem(null);
        setForm(EMPTY_FORM);
    }

    function handleInputChange(event) {
        const { name, value } = event.target;

        setForm((previous) => ({
        ...previous,
        [name]: name === "code" ? value.toUpperCase() : value,
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        const name = form.name.trim();
        const code = form.code.trim().toUpperCase();
        const description = form.description.trim();

        if (!name || !code) {
        setError("Name and code are required.");
        return;
        }

        if (!isDepartment && !form.city.trim()) {
        setError("City is required.");
        return;
        }

        if (description.length > 500) {
        setError("Description cannot exceed 500 characters.");
        return;
        }

        const payload = {
        name,
        code,
        description,
        ...(!isDepartment && { city: form.city.trim() }),
        };

        const basePath = isDepartment ? "/departments" : "/localities";

        setSaving(true);
        setError("");
        setSuccess("");

        try {
        if (editingItem) {
            await api.patch(`${basePath}/${getId(editingItem)}`, payload);
            setSuccess(
            `${isDepartment ? "Department" : "Locality"} updated successfully.`
            );
        } else {
            await api.post(`${basePath}/create`, payload);
            setSuccess(
            `${isDepartment ? "Department" : "Locality"} created successfully.`
            );
        }

        setShowForm(false);
        setEditingItem(null);
        setForm(EMPTY_FORM);

        await loadData();
        } catch (err) {
        setError(getError(err));
        } finally {
        setSaving(false);
        }
    }

    async function toggleStatus(item) {
        const itemId = getId(item);

        if (!itemId) {
        setError("Unable to identify this record.");
        return;
        }

        const nextStatus = item.isActive === false;

        const confirmed = window.confirm(
        `${nextStatus ? "Activate" : "Deactivate"} "${item.name}"?`
        );

        if (!confirmed) return;

        const basePath = isDepartment ? "/departments" : "/localities";

        setError("");
        setSuccess("");

        try {
        await api.patch(`${basePath}/${itemId}/status`, {
            isActive: nextStatus,
        });

        setSuccess(
            `${isDepartment ? "Department" : "Locality"} ${
            nextStatus ? "activated" : "deactivated"
            } successfully.`
        );

        await loadData();
        } catch (err) {
        setError(getError(err));
        }
    }

    return (
        <div className="admin-structure">
        <div className="admin-structure-header">
            <div>
            <span className="admin-structure-eyebrow">
                ADMINISTRATION
            </span>
            <h1>Departments & Localities</h1>
            <p>
                Manage municipal departments and the localities they serve.
            </p>
            </div>

            <button
            className="structure-primary-btn"
            onClick={openCreateForm}
            type="button"
            >
            <span>＋</span>
            Add {isDepartment ? "Department" : "Locality"}
            </button>
        </div>

        <div className="structure-tabs">
            <button
            type="button"
            className={activeTab === "departments" ? "active" : ""}
            onClick={() => changeTab("departments")}
            >
            Departments
            <span>{departments.length}</span>
            </button>

            <button
            type="button"
            className={activeTab === "localities" ? "active" : ""}
            onClick={() => changeTab("localities")}
            >
            Localities
            <span>{localities.length}</span>
            </button>
        </div>

        <div className="structure-stat-grid">
            <div className="structure-stat-card">
            <span>Total {isDepartment ? "Departments" : "Localities"}</span>
            <strong>{currentItems.length}</strong>
            </div>

            <div className="structure-stat-card">
            <span>Active</span>
            <strong>{activeCount}</strong>
            </div>

            <div className="structure-stat-card">
            <span>Inactive</span>
            <strong>{inactiveCount}</strong>
            </div>
        </div>

        {error && (
            <div className="structure-alert error" role="alert">
            {error}
            <button type="button" onClick={() => setError("")}>×</button>
            </div>
        )}

        {success && (
            <div className="structure-alert success" role="status">
            {success}
            <button type="button" onClick={() => setSuccess("")}>×</button>
            </div>
        )}

        {showForm && (
            <div className="structure-form-card">
            <div className="structure-form-heading">
                <div>
                <h2>
                    {editingItem ? "Edit" : "Create"}{" "}
                    {isDepartment ? "Department" : "Locality"}
                </h2>
                <p>Enter the details below and save your changes.</p>
                </div>

                <button
                type="button"
                className="structure-close-btn"
                onClick={closeForm}
                aria-label="Close form"
                >
                ×
                </button>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="structure-form-grid">
                <label>
                    {isDepartment ? "Department name" : "Locality name"}
                    <input
                    name="name"
                    value={form.name}
                    onChange={handleInputChange}
                    placeholder={
                        isDepartment
                        ? "e.g. Public Works"
                        : "e.g. Shahabad Road"
                    }
                    maxLength={100}
                    required
                    />
                </label>

                <label>
                    Unique code
                    <input
                    name="code"
                    value={form.code}
                    onChange={handleInputChange}
                    placeholder={
                        isDepartment ? "e.g. PWD" : "e.g. SHB"
                    }
                    maxLength={30}
                    required
                    />
                </label>

                {!isDepartment && (
                    <label>
                    City
                    <input
                        name="city"
                        value={form.city}
                        onChange={handleInputChange}
                        placeholder="Kalaburagi"
                        required
                    />
                    </label>
                )}

                <label className="structure-full-width">
                    Description
                    <textarea
                    name="description"
                    value={form.description}
                    onChange={handleInputChange}
                    placeholder="Brief description (optional)"
                    maxLength={500}
                    rows={3}
                    />
                    <small>{form.description.length}/500 characters</small>
                </label>
                </div>

                <div className="structure-form-actions">
                <button
                    type="button"
                    className="structure-secondary-btn"
                    onClick={closeForm}
                    disabled={saving}
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    className="structure-primary-btn"
                    disabled={saving}
                >
                    {saving
                    ? "Saving..."
                    : editingItem
                    ? "Save Changes"
                    : `Create ${isDepartment ? "Department" : "Locality"}`}
                </button>
                </div>
            </form>
            </div>
        )}

        <div className="structure-list-card">
            <div className="structure-list-heading">
            <div>
                <h2>{isDepartment ? "Department Directory" : "Locality Directory"}</h2>
                <p>
                {isDepartment
                    ? "View and manage registered departments."
                    : "View and manage registered localities."}
                </p>
            </div>

            <button
                type="button"
                className="structure-refresh-btn"
                onClick={loadData}
                disabled={loading}
            >
                ↻ Refresh
            </button>
            </div>

            <div className="structure-filters">
            <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search ${isDepartment ? "departments" : "localities"}...`}
            />

            <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
            >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
            </select>
            </div>

            {loading ? (
            <div className="structure-empty">Loading records...</div>
            ) : filteredItems.length === 0 ? (
            <div className="structure-empty">
                <span>⌕</span>
                <h3>No records found</h3>
                <p>
                {currentItems.length === 0
                    ? `Create your first ${isDepartment ? "department" : "locality"} to get started.`
                    : "Try changing your search or status filter."}
                </p>
            </div>
            ) : (
            <div className="structure-table-wrapper">
                <table className="structure-table">
                <thead>
                    <tr>
                    <th>Name</th>
                    <th>Code</th>
                    {!isDepartment && <th>City</th>}
                    {!isDepartment && <th>Assigned Officer</th>}
                    <th>Status</th>
                    <th>Actions</th>
                    </tr>
                </thead>

                <tbody>
                    {filteredItems.map((item) => (
                    <tr key={getId(item)}>
                        <td>
                        <strong>{item.name}</strong>
                        {item.description && (
                            <small className="structure-description">
                            {item.description}
                            </small>
                        )}
                        </td>

                        <td>
                        <span className="structure-code">{item.code}</span>
                        </td>

                        {!isDepartment && <td>{item.city || "Kalaburagi"}</td>}

                        {!isDepartment && (
                        <td>
                            {item.assignedOfficer?.fullName ||
                            item.assignedOfficer?.name ||
                            "Not assigned"}
                        </td>
                        )}

                        <td>
                        <span
                            className={`structure-status ${
                            item.isActive === false ? "inactive" : "active"
                            }`}
                        >
                            {item.isActive === false ? "Inactive" : "Active"}
                        </span>
                        </td>

                        <td>
                        <div className="structure-row-actions">
                            <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            >
                            Edit
                            </button>

                            <button
                            type="button"
                            className={
                                item.isActive === false
                                ? "activate-action"
                                : "deactivate-action"
                            }
                            onClick={() => toggleStatus(item)}
                            >
                            {item.isActive === false ? "Activate" : "Deactivate"}
                            </button>
                        </div>
                        </td>
                    </tr>
                    ))}
                </tbody>
                </table>
            </div>
            )}
        </div>
        </div>
    );
    }
