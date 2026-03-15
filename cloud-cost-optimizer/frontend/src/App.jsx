import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Settings, Activity, Server, FileBox, LogOut, Zap, Menu, X } from 'lucide-react';
import Dashboard from './components/Dashboard';
import EC2Resources from './components/pages/EC2Resources';
import EBSVolumes from './components/pages/EBSVolumes';
import AdvancedInsights from './components/pages/AdvancedInsights';
import ActivityLog from './components/pages/ActivityLog';
import SettingsPage from './components/pages/Settings';
import Login from './components/pages/Login';
import Signup from './components/pages/Signup';
import WelcomeSetup from './components/pages/WelcomeSetup';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Amplify } from 'aws-amplify';
import awsExports from './aws-exports';
import { signOut } from 'aws-amplify/auth';
import './index.css';

// Initialize Amplify
Amplify.configure(awsExports);

// Protected Route Wrapper
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-dark)' }}>
        <div style={{ color: 'var(--primary)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <Activity size={48} className="animate-pulse" />
          <p>Authenticating Session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // If the user logs in but has never set their Target Role ARN, lock them in the Setup screen
  const hasArn = user.attributes && user.attributes['custom:target_role_arn'];
  
  if (!hasArn && location.pathname !== '/welcome') {
    return <Navigate to="/welcome" replace />;
  }

  // Prevent users who DO have an ARN from going back to the welcome screen
  if (hasArn && location.pathname === '/welcome') {
    return <Navigate to="/" replace />;
  }

  return children;
};

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const navItems = [
    { path: '/', name: 'Dashboard', icon: <LayoutDashboard size={20} /> },
    { path: '/ec2', name: 'EC2 Resources', icon: <Server size={20} /> },
    { path: '/ebs', name: 'EBS Volumes', icon: <FileBox size={20} /> },
    { path: '/advanced', name: 'Advanced Insights', icon: <Zap size={20} /> },
    { path: '/activity', name: 'Activity Log', icon: <Activity size={20} /> },
    { path: '/settings', name: 'Settings', icon: <Settings size={20} /> },
  ];

  return (
    <div className="sidebar">
      {/* Mobile Header Box */}
      <div className="sidebar-brand-box">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-glow)' }}>
            <span style={{ fontWeight: 'bold', fontSize: '1.2rem', color: 'white' }}>C</span>
          </div>
          <h2 style={{ fontSize: '1.1rem', margin: 0, color: 'var(--text-main)' }}>CloudOptimizer</h2>
        </div>
        
        {/* Hamburger Toggle - visible only on mobile */}
        <button 
          className="mobile-menu-btn" 
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X size={24} color="var(--text-main)" /> : <Menu size={24} color="var(--text-main)" />}
        </button>
      </div>
      
      {/* Nav List - toggled on mobile */}
      <div className={`sidebar-nav-list ${mobileMenuOpen ? 'open' : ''}`}>
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link 
              key={item.path} 
              to={item.path}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                textDecoration: 'none',
                color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
                backgroundColor: isActive ? 'var(--surface-color-light)' : 'transparent',
                fontWeight: isActive ? '500' : '400',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                if(!isActive) {
                  e.currentTarget.style.color = 'var(--text-main)';
                  e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.03)';
                }
              }}
              onMouseLeave={(e) => {
                if(!isActive) {
                  e.currentTarget.style.color = 'var(--text-muted)';
                  e.currentTarget.style.backgroundColor = 'transparent';
                }
              }}
              onClick={() => setMobileMenuOpen(false)}
            >
              {React.cloneElement(item.icon, { 
                color: isActive ? 'var(--primary)' : 'currentColor' 
              })}
              <span>{item.name}</span>
            </Link>
          );
        })}
      </div>
      
      {/* Footer / Logout */}
      <div className={`sidebar-footer ${mobileMenuOpen ? 'open' : ''}`}>
        <button 
          className="btn btn-outline" 
          style={{ width: '100%', justifyContent: 'flex-start', border: 'none' }}
          onClick={async () => {
            try {
              await signOut();
              navigate('/login', { state: { message: 'Successfully signed out.' } });
            } catch (error) {
              console.error('Error signing out: ', error);
            }
          }}
        >
          <LogOut size={20} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
};

const AppRoutes = () => {
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup' || location.pathname === '/welcome';

  return (
    <div className="app-container animate-fade-in">
      {!isAuthPage && <Sidebar />}
      <main className={isAuthPage ? "" : "main-content"} style={{ width: isAuthPage ? '100%' : 'auto' }}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          
          {/* Protected Routes */}
          <Route path="/welcome" element={<ProtectedRoute><WelcomeSetup /></ProtectedRoute>} />
          <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/ec2" element={<ProtectedRoute><EC2Resources /></ProtectedRoute>} />
          <Route path="/ebs" element={<ProtectedRoute><EBSVolumes /></ProtectedRoute>} />
          <Route path="/advanced" element={<ProtectedRoute><AdvancedInsights /></ProtectedRoute>} />
          <Route path="/activity" element={<ProtectedRoute><ActivityLog /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          
          <Route path="*" element={
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '1rem' }}>
              <Activity size={48} color="var(--primary)" />
              <h2>Under Construction</h2>
              <p className="text-muted">This page is coming soon.</p>
            </div>
          } />
        </Routes>
      </main>
    </div>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="scrolling-bg"></div>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
