import { Navigate, Outlet } from "react-router-dom";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("nammaCivicUser"));
  } catch {
    return null;
  }
}

function ProtectedRoute({ allowedRoles = [], children }) {
  const token = localStorage.getItem("nammaCivicToken");
  const user = getStoredUser();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  const userRole = user.role?.toLowerCase();

  if (!allowedRoles.includes(userRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children || <Outlet />;
}

export default ProtectedRoute;