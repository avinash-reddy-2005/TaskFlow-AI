import { useState, useEffect, useCallback } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Sparkles,
  User,
  LogOut,
  Menu,
  X,
  Plus,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { categoryService } from "../../services/categoryService";
import { getInitials } from "../../utils/formatters";
import { GooglePasswordSetupModal } from "../common/GooglePasswordSetupModal";

const PAGE_TITLES = {
  "/dashboard": "Dashboard",
  "/tasks": "My Tasks",
  "/categories": "Categories",
  "/ai-assistant": "AI Assistant",
  "/profile": "Profile",
};

export const AppLayout = () => {
  const { user, logout, needsPasswordSetup, clearPasswordSetup } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [categories, setCategories] = useState([]);

  const loadSidebarCategories = useCallback(async () => {
    try {
      const list = await categoryService.getCategories();
      setCategories(list);
    } catch (_err) {
      // Sidebar category list is secondary; pages handle primary errors
    }
  }, []);

  useEffect(() => {
    loadSidebarCategories();
  }, [loadSidebarCategories, location.pathname]);

  useEffect(() => {
    const handler = () => loadSidebarCategories();
    window.addEventListener("categories:updated", handler);
    return () => window.removeEventListener("categories:updated", handler);
  }, [loadSidebarCategories]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, location.search]);

  const handleLogout = async () => {
    await logout();
    toast.info("You have been logged out.");
    navigate("/login");
  };

  const pageTitle = PAGE_TITLES[location.pathname] || "TaskFlow AI";

  return (
    <div className="app-shell">
      {needsPasswordSetup && (
        <GooglePasswordSetupModal onComplete={clearPasswordSetup} />
      )}

      <div
        className={`sidebar-backdrop ${sidebarOpen ? "open" : ""}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside
        className={`sidebar ${sidebarOpen ? "open" : ""}`}
        aria-label="Main navigation"
      >
        <div className="sidebar-header">
          <NavLink to="/dashboard" className="brand">
            <span className="brand-icon">
              <img
                src="https://i.pinimg.com/1200x/a4/d0/62/a4d06255a42465b02f83285b54527f12.jpg"
                alt="TaskFlow AI Logo"
              />
            </span>

            <span>TaskFlow AI</span>
          </NavLink>
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-body">
          <div>
            <div className="nav-section-title">Workspace</div>
            <nav className="nav-list">
              <NavLink
                to="/dashboard"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                <span className="nav-link-left">
                  <LayoutDashboard size={18} />
                  <span>Dashboard</span>
                </span>
              </NavLink>

              <NavLink
                to="/tasks"
                className={({ isActive }) =>
                  `nav-link ${isActive && !location.search ? "active" : ""}`
                }
              >
                <span className="nav-link-left">
                  <CheckSquare size={18} />
                  <span>My Tasks</span>
                </span>
              </NavLink>

              <NavLink
                to="/categories"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                <span className="nav-link-left">
                  <FolderKanban size={18} />
                  <span>Categories</span>
                </span>
              </NavLink>

              <NavLink
                to="/ai-assistant"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                <span className="nav-link-left">
                  <Sparkles size={18} />
                  <span>AI Assistant</span>
                </span>
              </NavLink>

              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                <span className="nav-link-left">
                  <User size={18} />
                  <span>Profile</span>
                </span>
              </NavLink>
            </nav>
          </div>

          <div>
            <div
              className="nav-section-title"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span>Categories</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 22, height: 22 }}
                onClick={() => navigate("/categories")}
                title="Manage categories"
                aria-label="Manage categories"
              >
                <Plus size={14} />
              </button>
            </div>

            {categories.length === 0 ? (
              <p
                style={{
                  margin: "4px 10px",
                  fontSize: "0.8rem",
                  color: "var(--color-text-muted)",
                }}
              >
                No categories yet
              </p>
            ) : (
              <div className="nav-list">
                {categories.map((cat) => {
                  const isCatActive =
                    location.pathname === "/tasks" &&
                    location.search.includes(`category=${cat._id}`);
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      className={`nav-link ${isCatActive ? "active" : ""}`}
                      onClick={() => navigate(`/tasks?category=${cat._id}`)}
                    >
                      <span className="nav-link-left">
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: "50%",
                            backgroundColor: cat.color || "#2D4A53",
                            flexShrink: 0,
                          }}
                        />
                        <span>{cat.name}</span>
                      </span>
                      <span className="nav-count">{cat.taskCount ?? 0}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="sidebar-footer">
          <button type="button" className="nav-link" onClick={handleLogout}>
            <span className="nav-link-left">
              <LogOut size={18} />
              <span>Logout</span>
            </span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate("/tasks?new=1")}
            >
              <Plus size={16} />
              <span>New Task</span>
            </button>

            <NavLink to="/profile" className="user-pill" title={user?.email}>
              <span className="user-avatar">{getInitials(user?.name)}</span>
              <span className="user-name-text">{user?.name || "Account"}</span>
            </NavLink>
          </div>
        </header>

        <main className="page-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
