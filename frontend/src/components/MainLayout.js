import React, { useContext, useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from './AuthContext';
 

const MainLayout = ({ children }) => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [openSubmenus, setOpenSubmenus] = useState({});
  const [hoveredItem, setHoveredItem] = useState(null);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) {
        setMobileOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path) => {
    return location.pathname === path;
  };

  const handleNavClick = () => {
    if (isMobile) {
      setMobileOpen(false);
    }
  };

  const toggleMobileMenu = () => {
    setMobileOpen(!mobileOpen);
  };

  const toggleSubmenu = (menu) => {
    setOpenSubmenus(prev => ({
      ...prev,
      [menu]: !prev[menu]
    }));
  };

  // Auto-close submenus when sidebar collapses
  useEffect(() => {
    if (sidebarCollapsed) {
      setOpenSubmenus({});
    }
  }, [sidebarCollapsed]);

  return (
    <div className="app-container">
      {/* Mobile Menu Toggle */}
      {isMobile && (
        <button 
          className="mobile-menu-toggle" 
          onClick={toggleMobileMenu}
          aria-label="Toggle menu"
        >
          <i className={`fas fa-${mobileOpen ? 'times' : 'bars'}`}></i>
        </button>
      )}

      {/* Sidebar */}
      <aside 
        className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${isMobile && mobileOpen ? 'mobile-open' : ''}`}
      >
        <div className="sidebar-header">
          <div className="logo-container">
            <img 
              src="/static/Assets/images/logo.png" 
              alt="FOCUSBOOST" 
              className="sidebar-logo" 
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = 'https://via.placeholder.com/40x40?text=DB';
              }}
            />
            {!sidebarCollapsed && <span className="logo-text">Disease Predictor</span>}
          </div>
          {!isMobile && (
            <button 
              className="sidebar-toggle" 
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <i className={`fas fa-chevron-${sidebarCollapsed ? 'right' : 'left'}`}></i>
            </button>
          )}
        </div>

        <div className="sidebar-content">
          {/* User Info */}
          {user && (
            <div className="user-info">
              <div className="user-avatar">
                <i className="fas fa-user-circle"></i>
              </div>
              {!sidebarCollapsed && !isMobile && (
                <div className="user-details">
                  <span className="user-name">{user.email}</span>
                </div>
              )}
            </div>
          )}

          {/* Navigation Menu */}
          <nav className="sidebar-nav">
            <ul className="nav-menu">
              {!user ? (
                // Public Menu
                <>
                  <li className={`nav-item ${isActive('/') ? 'active' : ''}`}>
                    <Link 
                      to="/" 
                      className="nav-link"
                      onClick={handleNavClick}
                      data-tooltip="Home"
                    >
                      <i className="fas fa-home"></i>
                      {!sidebarCollapsed && !isMobile && <span>Home</span>}
                    </Link>
                  </li>
                  
                  <li className={`nav-item ${isActive('/register') ? 'active' : ''}`}>
                    <Link 
                      to="/register" 
                      className="nav-link"
                      onClick={handleNavClick}
                      data-tooltip="Register"
                    >
                      <i className="fas fa-user-plus"></i>
                      {!sidebarCollapsed && !isMobile && <span>Register</span>}
                    </Link>
                  </li>
                  
                  <li className={`nav-item ${isActive('/login') ? 'active' : ''}`}>
                    <Link 
                      to="/login" 
                      className="nav-link"
                      onClick={handleNavClick}
                      data-tooltip="Login"
                    >
                      <i className="fas fa-sign-in-alt"></i>
                      {!sidebarCollapsed && !isMobile && <span>Login</span>}
                    </Link>
                  </li>
                </>
              ) : (
                // Authenticated Menu
                <>
                  {user.userType === 'Player' && (
                    <>
                      <li className={`nav-item ${isActive('/') ? 'active' : ''}`}>
                        <Link 
                          to="/" 
                          className="nav-link"
                          onClick={handleNavClick}
                          data-tooltip="Dashboard"
                        >
                          <i className="fas fa-home"></i>
                          {!sidebarCollapsed && !isMobile && <span>Dashboard</span>}
                        </Link>
                      </li>
                      
                      {/* Ambulance Topic */}
                      <li className={`nav-item has-submenu ${openSubmenus.ambulance ? 'submenu-open' : ''}`}>
                        <div 
                          className="nav-link submenu-toggle"
                          onClick={() => !sidebarCollapsed && toggleSubmenu('ambulance')}
                          data-tooltip="Ambulance"
                        >
                          <i className="fas fa-ambulance"></i>
                          {!sidebarCollapsed && !isMobile && (
                            <>
                              <span>Ambulance</span>
                              <i className={`fas fa-chevron-${openSubmenus.ambulance ? 'down' : 'right'} submenu-arrow`}></i>
                            </>
                          )}
                        </div>
                        
                        {!sidebarCollapsed && !isMobile && openSubmenus.ambulance && (
                          <ul className="submenu">
                            <li className={`submenu-item ${isActive('/DiseasePredictor') ? 'active' : ''}`}>
                              <Link 
                                to="/DiseasePredictor" 
                                className="submenu-link"
                                onClick={handleNavClick}
                              >
                                <i className="fas fa-chart-line"></i>
                                <span>Disease Predictor</span>
                              </Link>
                            </li>
                            
                            <li className={`submenu-item ${isActive('/voice-reporting') ? 'active' : ''}`}>
                              <Link 
                                to="/voice-reporting" 
                                className="submenu-link"
                                onClick={handleNavClick}
                              >
                                <i className="fas fa-microphone-alt"></i>
                                <span>  Reporting</span>
                              </Link>
                            </li>
                          </ul>
                        )}
                        
                        {/* For collapsed sidebar, show tooltip only */}
                        {(sidebarCollapsed || isMobile) && (
                          <div className="collapsed-submenu-indicator">
                            <i className="fas fa-chevron-right"></i>
                          </div>
                        )}
                      </li>
                      
                      {/* Hospital Topic - Patient Info */}
                      <li className={`nav-item has-submenu ${openSubmenus.hospital ? 'submenu-open' : ''}`}>
                        <div 
                          className="nav-link submenu-toggle"
                          onClick={() => !sidebarCollapsed && toggleSubmenu('hospital')}
                          data-tooltip="Hospital"
                        >
                          <i className="fas fa-hospital"></i>
                          {!sidebarCollapsed && !isMobile && (
                            <>
                              <span>Hospital</span>
                              <i className={`fas fa-chevron-${openSubmenus.hospital ? 'down' : 'right'} submenu-arrow`}></i>
                            </>
                          )}
                        </div>
                        
                        {!sidebarCollapsed && !isMobile && openSubmenus.hospital && (
                          <ul className="submenu">
                            <li className={`submenu-item ${isActive('/Hospital') ? 'active' : ''}`}>
                              <Link 
                                to="/Hospital" 
                                className="submenu-link"
                                onClick={handleNavClick}
                              >
                                <i className="fas fa-user-injured"></i>
                                <span>Patient Info</span>
                              </Link>
                            </li>
                          </ul>
                        )}
                        
                        {/* For collapsed sidebar, show tooltip only */}
                        {(sidebarCollapsed || isMobile) && (
                          <div className="collapsed-submenu-indicator">
                            <i className="fas fa-chevron-right"></i>
                          </div>
                        )}
                      </li>
                    </>
                  )}
                  
                  <li className="nav-item logout">
                    <button 
                      className="nav-link logout-btn" 
                      onClick={() => {
                        handleLogout();
                        handleNavClick();
                      }}
                      data-tooltip="Logout"
                    >
                      <i className="fas fa-sign-out-alt"></i>
                      {!sidebarCollapsed && !isMobile && <span>Logout</span>}
                    </button>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>

        {!sidebarCollapsed && !isMobile && (
          <div className="sidebar-footer">
            <p>© 2026 AI-Powered Disease Predictor</p>
          </div>
        )}
      </aside>

      {/* Overlay for mobile */}
      {isMobile && mobileOpen && (
        <div 
          className="sidebar-overlay" 
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className={`main-content ${sidebarCollapsed && !isMobile ? 'expanded' : ''}`}>
        {children}
      </main>
    </div>
  );
};

export default MainLayout;