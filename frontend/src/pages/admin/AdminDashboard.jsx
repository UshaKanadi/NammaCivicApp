
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AdminDashboard.css";
import AdminDepartmentLocalityManagement from "./AdminDepartmentLocalityManagement";
import AdminComplaintManagement from "./AdminComplaintManagement";
import AdminOfficerManagement from "./AdminOfficerManagement";
import AdminReports from "./AdminReports";

const NAV_ITEMS = [
  { id: "overview", label: "Dashboard", icon: "⌂" },
  { id: "complaints", label: "Complaint Management", icon: "▤" },
  { id: "officers", label: "Officer Management", icon: "♙" },
  { id: "departments", label: "Departments", icon: "▦" },
  { id: "localities", label: "Localities", icon: "⌖" },
  { id: "reports", label: "Reports & Analytics", icon: "▥" },
  { id: "profile", label: "My Profile", icon: "◉" },
];

const SECTION_CONTENT = {
  complaints: {
    title: "Complaint Management",
    description:
      "Review citizen complaints and manage their progress.",
    tasks: [
      "View submitted complaints",
      "Review and approve complaints",
      "Reject complaints with a reason and explanation",
      "Assign complaints to responsible officers",
      "Review reopening requests",
      "Close complaints after citizen confirmation",
    ],
  },
  officers: {
    title: "Officer Management",
    description:
      "Manage department officers and their responsibilities.",
    tasks: [
      "Register department officers",
      "View officer profiles",
      "Activate or deactivate officer accounts",
      "Assign an officer to one locality",
      "Review officer workload",
    ],
  },
  departments: {
    title: "Department Management",
    description:
      "Manage the departments responsible for civic services.",
    tasks: [
      "Add a department",
      "View department details",
      "Edit department information",
      "Manage department status",
    ],
  },
  localities: {
    title: "Locality Management",
    description:
      "Manage localities within Kalaburagi city.",
    tasks: [
      "Add a locality",
      "View locality information",
      "Edit locality details",
      "Assign a responsible officer",
      "Manage locality status",
    ],
  },
  reports: {
    title: "Reports & Analytics",
    description:
      "Monitor complaint resolution and administrative performance.",
    tasks: [
      "Total complaints",
      "Pending complaints",
      "Complaints in progress",
      "Resolved and closed complaints",
      "Department-wise performance",
      "Locality-wise complaint statistics",
      "SLA performance",
    ],
  },
};

function getStoredUser() {
  try {
    return JSON.parse(
      localStorage.getItem("nammaCivicUser")
    );
  } catch {
    return null;
  }
}

function AdminDashboard() {
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const user = getStoredUser();

  const isSuperAdmin =
    user?.role?.toLowerCase() === "super_admin";

  const handleNavigation = (section) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    localStorage.removeItem("nammaCivicToken");
    localStorage.removeItem("nammaCivicUser");

    navigate("/login", { replace: true });
  };

  const currentSection = NAV_ITEMS.find(
    (item) => item.id === activeSection
  );

  return (
    <div className="admin-dashboard">
      {mobileMenuOpen && (
        <button
          type="button"
          className="admin-mobile-overlay"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`admin-sidebar ${
          mobileMenuOpen ? "admin-sidebar-open" : ""
        }`}
      >
        <div className="admin-brand">
          <span className="admin-brand-icon">N</span>

          <div>
            <h2>NammaCivic</h2>
            <small>Administration Portal</small>
          </div>
        </div>

        <div className="admin-role-label">
          {isSuperAdmin ? "SUPER ADMINISTRATOR" : "ADMINISTRATOR"}
        </div>

        <nav className="admin-navigation">
          <p className="admin-nav-heading">MAIN MENU</p>

          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={
                activeSection === item.id
                  ? "admin-nav-item active"
                  : "admin-nav-item"
              }
              onClick={() => handleNavigation(item.id)}
            >
              <span className="admin-nav-icon">
                {item.icon}
              </span>

              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-sidebar-message">
            <span>✦</span>
            <p>
              Working together for a cleaner and better
              Kalaburagi.
            </p>
          </div>

          <button
            type="button"
            className="admin-logout-button"
            onClick={handleLogout}
          >
            <span>↪</span>
            Log out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-toggle"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              ☰
            </button>

            <div>
              <p className="admin-breadcrumb">
                NammaCivic / Administration
              </p>

              <h1>
                {currentSection?.label || "Dashboard"}
              </h1>
            </div>
          </div>

          <div className="admin-topbar-user">
            <div className="admin-user-info">
              <strong>{user?.fullName || "Administrator"}</strong>
              <small>
                {isSuperAdmin ? "Super Admin" : "Admin"}
              </small>
            </div>

            <span className="admin-avatar">
              {(user?.fullName || "A")
                .charAt(0)
                .toUpperCase()}
            </span>
          </div>
        </header>

        <div className="admin-content">
          {activeSection === "overview" && (
            <>
              <section className="admin-welcome">
                <div>
                  <p className="admin-eyebrow">
                    ADMINISTRATION OVERVIEW
                  </p>

                  <h2>
                    Welcome,{" "}
                    {user?.fullName?.split(" ")[0] || "Admin"}!
                  </h2>

                  <p>
                    Manage civic complaints, departments,
                    officers and localities across Kalaburagi.
                  </p>
                </div>

                <div className="admin-welcome-symbol">
                  <span>NC</span>
                </div>
              </section>

              <section className="admin-section-heading">
                <div>
                  <h2>Administration Modules</h2>
                  <p>
                    Select a module to manage the civic
                    administration activities.
                  </p>
                </div>
              </section>

              <section className="admin-module-grid">
                {NAV_ITEMS.filter(
                  (item) => item.id !== "overview" &&
                    item.id !== "profile"
                ).map((item) => (
                  <button
                    type="button"
                    className="admin-module-card"
                    key={item.id}
                    onClick={() => handleNavigation(item.id)}
                  >
                    <span className="admin-module-icon">
                      {item.icon}
                    </span>

                    <h3>{item.label}</h3>

                    <p>
                      {SECTION_CONTENT[item.id].description}
                    </p>

                    <span className="admin-module-link">
                      Open module →
                    </span>
                  </button>
                ))}
              </section>

              <section className="admin-panel admin-overview-note">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Administrative responsibilities</h2>
                    <p>
                      Important workflow rules for NammaCivic.
                    </p>
                  </div>
                </div>

                <ul className="admin-responsibility-list">
                  <li>
                    Complaints must be reviewed before assignment.
                  </li>
                  <li>
                    Every officer can be responsible for only one
                    locality.
                  </li>
                  <li>
                    Complaint rejection requires a predefined reason
                    and written explanation.
                  </li>
                  <li>
                    Citizens must confirm resolution before an
                    administrator manually closes a complaint.
                  </li>
                  <li>
                    The complaint resolution SLA is 15 days from
                    assignment.
                  </li>
                </ul>
              </section>
            </>
          )}

          
{activeSection === "complaints" && (
  <AdminComplaintManagement />
)}

{(activeSection === "departments" ||
  activeSection === "localities") && (
  <AdminDepartmentLocalityManagement
    initialSection={activeSection}
  />
)}

{activeSection === "officers" && (
            <AdminOfficerManagement isSuperAdmin={isSuperAdmin} />
          )}

          {activeSection === "reports" && <AdminReports />}
          {activeSection === "profile" && (
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>My Profile</h2>
                  <p>
                    Your administrator account information.
                  </p>
                </div>
              </div>

              <div className="admin-profile-grid">
                <div>
                  <span>Full Name</span>
                  <strong>{user?.fullName || "—"}</strong>
                </div>

                <div>
                  <span>Email Address</span>
                  <strong>{user?.email || "—"}</strong>
                </div>

                <div>
                  <span>Mobile Number</span>
                  <strong>{user?.mobile || "—"}</strong>
                </div>

                <div>
                  <span>Account Role</span>
                  <strong>
                    {isSuperAdmin ? "Super Admin" : "Admin"}
                  </strong>
                </div>

                <div>
                  <span>Locality</span>
                  <strong>
                    {user?.locality?.name ||
                      user?.locality ||
                      "City Administration"}
                  </strong>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
