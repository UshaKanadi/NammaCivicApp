
import { useState } from 'react';

import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
} from 'react-router-dom';

import './App.css';

// ========================================
// AUTHENTICATION PAGES
// ========================================

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import AccountTools from './components/layout/AccountTools';
import VerifyEmail from './pages/auth/VerifyEmail';
import VerifySMS from './pages/auth/VerifySMS';

// ========================================
// DASHBOARD PAGES
// ========================================

import CitizenDashboard from './pages/citizen/CitizenDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import OfficerDashboard from './pages/officer/OfficerDashboard';

// ========================================
// AUTHENTICATION COMPONENTS
// ========================================

import ProtectedRoute from './components/auth/ProtectedRoute';
import RoleRedirect from './components/auth/RoleRedirect';

// ========================================
// LANDING PAGE
// ========================================

function LandingPage() {
  const [language, setLanguage] = useState('en');

  const content = {
    en: {
      home: 'Home',
      about: 'About Us',
      how: 'How It Works',
      track: 'Track Complaint',
      login: 'Login',

      badge: 'Building a better Kalaburagi, together',

      title: 'Your City. Your Voice. ',
      highlight: 'Our Responsibility.',

      description:
        'Report civic issues in your locality and help make Kalaburagi cleaner, safer and better for everyone.',

      report: 'Report an Issue',
      learn: 'Learn More',

      categoriesTitle: 'What needs attention?',

      categoriesDescription:
        'Report everyday civic issues and help your community get the attention it deserves.',

      howTitle: 'Making your city better is simple',

      howDescription:
        'Three simple steps towards a better community.',

      steps: [
        {
          icon: '📸',
          title: 'Report an Issue',
          description:
            'Take a photo, describe the problem and submit your complaint.',
        },
        {
          icon: '📋',
          title: 'Track Progress',
          description:
            'Follow your complaint and receive updates as work progresses.',
        },
        {
          icon: '✅',
          title: 'See the Difference',
          description:
            'Confirm the resolution and help improve your neighbourhood.',
        },
      ],

      ctaTitle: 'Your neighbourhood deserves better.',

      ctaDescription:
        'Be the voice of your community. Report an issue and help create positive change.',

      ctaButton: 'Get Started',

      footer:
        'Together for a cleaner, safer and better Kalaburagi.',
    },

    kn: {
      home: 'ಮುಖಪುಟ',
      about: 'ನಮ್ಮ ಬಗ್ಗೆ',
      how: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
      track: 'ದೂರು ಪರಿಶೀಲಿಸಿ',
      login: 'ಲಾಗಿನ್',

      badge: 'ಉತ್ತಮ ಕಲಬುರಗಿಗಾಗಿ ಒಟ್ಟಾಗಿ',

      title: 'ನಿಮ್ಮ ನಗರ. ನಿಮ್ಮ ಧ್ವನಿ. ',
      highlight: 'ನಮ್ಮ ಜವಾಬ್ದಾರಿ.',

      description:
        'ನಿಮ್ಮ ಪ್ರದೇಶದ ನಾಗರಿಕ ಸಮಸ್ಯೆಗಳನ್ನು ವರದಿ ಮಾಡಿ ಮತ್ತು ಕಲಬುರಗಿಯನ್ನು ಸ್ವಚ್ಛ ಹಾಗೂ ಸುರಕ್ಷಿತವಾಗಿಸಲು ಸಹಕರಿಸಿ.',

      report: 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ',
      learn: 'ಇನ್ನಷ್ಟು ತಿಳಿಯಿರಿ',

      categoriesTitle: 'ಯಾವ ಸಮಸ್ಯೆಗೆ ಗಮನ ಬೇಕು?',

      categoriesDescription:
        'ನಿಮ್ಮ ಸಮುದಾಯದ ನಾಗರಿಕ ಸಮಸ್ಯೆಗಳನ್ನು ವರದಿ ಮಾಡಿ.',

      howTitle: 'ನಿಮ್ಮ ನಗರವನ್ನು ಉತ್ತಮಗೊಳಿಸುವುದು ಸರಳ',

      howDescription:
        'ಉತ್ತಮ ಸಮುದಾಯಕ್ಕಾಗಿ ಮೂರು ಸರಳ ಹಂತಗಳು.',

      steps: [
        {
          icon: '📸',
          title: 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ',
          description:
            'ಫೋಟೋ ತೆಗೆದು ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ ದೂರನ್ನು ಸಲ್ಲಿಸಿ.',
        },
        {
          icon: '📋',
          title: 'ಪ್ರಗತಿ ಪರಿಶೀಲಿಸಿ',
          description:
            'ನಿಮ್ಮ ದೂರಿನ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
        },
        {
          icon: '✅',
          title: 'ಬದಲಾವಣೆಯನ್ನು ನೋಡಿ',
          description:
            'ಸಮಸ್ಯೆ ಪರಿಹಾರವನ್ನು ಖಚಿತಪಡಿಸಿ.',
        },
      ],

      ctaTitle: 'ನಿಮ್ಮ ಪ್ರದೇಶ ಉತ್ತಮವಾಗಿರಲಿ.',

      ctaDescription:
        'ನಿಮ್ಮ ಸಮುದಾಯದ ಧ್ವನಿಯಾಗಿ. ಸಮಸ್ಯೆಗಳನ್ನು ವರದಿ ಮಾಡಿ.',

      ctaButton: 'ಪ್ರಾರಂಭಿಸಿ',

      footer:
        'ಸ್ವಚ್ಛ, ಸುರಕ್ಷಿತ ಮತ್ತು ಉತ್ತಮ ಕಲಬುರಗಿಗಾಗಿ ಒಟ್ಟಾಗಿ.',
    },
  };

  const t = content[language];

  // ========================================
  // CIVIC ISSUE CATEGORIES
  // ========================================

  const categories = [
    {
      icon: '🗑️',
      title: 'Garbage & Waste',
      kannada: 'ಕಸ ಮತ್ತು ತ್ಯಾಜ್ಯ',
    },
    {
      icon: '🚰',
      title: 'Water Supply',
      kannada: 'ನೀರಿನ ಸರಬರಾಜು',
    },
    {
      icon: '🛣️',
      title: 'Road Damage',
      kannada: 'ರಸ್ತೆ ಹಾನಿ',
    },
    {
      icon: '💡',
      title: 'Street Lights',
      kannada: 'ಬೀದಿ ದೀಪಗಳು',
    },
    {
      icon: '🚿',
      title: 'Drainage',
      kannada: 'ಚರಂಡಿ ಸಮಸ್ಯೆ',
    },
    {
      icon: '📍',
      title: 'Other Issues',
      kannada: 'ಇತರೆ ಸಮಸ್ಯೆಗಳು',
    },
  ];

  // ========================================
  // LANDING PAGE UI
  // ========================================

  return (
    <div className="app">

      {/* NAVIGATION BAR */}

      <header className="navbar">

        <a className="brand" href="#home">
          <span className="brand-icon">N</span>

          <span>
            Namma
            <span className="brand-highlight">
              Civic
            </span>
          </span>
        </a>

        <nav className="nav-links">

          <a href="#home">{t.home}</a>

          <a href="#about">{t.about}</a>

          <a href="#how-it-works">{t.how}</a>

          <a href="#track">{t.track}</a>

        </nav>

        <div className="nav-actions">

          <button
            className="language-button"
            onClick={() =>
              setLanguage(
                language === 'en' ? 'kn' : 'en'
              )
            }
          >
            {language === 'en' ? 'ಕನ್ನಡ' : 'English'}
          </button>

          <Link
            className="login-button"
            to="/login"
          >
            {t.login}
          </Link>

        </div>

      </header>

      <main>

        {/* HERO SECTION */}

        <section
          className="hero-section"
          id="home"
        >

          <div className="hero-content">

            <div className="hero-badge">

              <span className="live-dot"></span>

              {t.badge}

            </div>

            <h1>

              {t.title}

              <span>
                {t.highlight}
              </span>

            </h1>

            <p className="hero-description">
              {t.description}
            </p>

            <div className="hero-actions">

              <Link
                to="/register"
                className="primary-button"
              >
                {t.report} <span>→</span>
              </Link>

              <a
                href="#how-it-works"
                className="secondary-button"
              >
                {t.learn}
              </a>

            </div>

            <div className="hero-note">

              <span>✓</span>

              Simple reporting. Transparent progress. Better communities.

            </div>

          </div>

          <div className="hero-visual">

            <div className="city-illustration">

              <div className="sun"></div>

              <div className="cloud cloud-one">
                ☁️
              </div>

              <div className="cloud cloud-two">
                ☁️
              </div>

              <div className="city-label">
                OUR CITY, OUR HOME
              </div>

              <div className="building building-one">
                🏢
              </div>

              <div className="building building-two">
                🏬
              </div>

              <div className="building building-three">
                🏠
              </div>

              <div className="road"></div>

              <div className="tree tree-one">
                🌳
              </div>

              <div className="tree tree-two">
                🌳
              </div>

              <div className="report-card">

                <span className="report-card-icon">
                  📍
                </span>

                <div>

                  <strong>
                    Community Reporting
                  </strong>

                  <small>
                    Making a difference together
                  </small>

                </div>

                <span className="report-check">
                  ✓
                </span>

              </div>

            </div>

          </div>

        </section>

        {/* CIVIC CATEGORIES */}

        <section
          className="categories-section"
          id="about"
        >

          <div className="section-heading">

            <span className="eyebrow">
              CIVIC ISSUES
            </span>

            <h2>
              {t.categoriesTitle}
            </h2>

            <p>
              {t.categoriesDescription}
            </p>

          </div>

          <div className="category-grid">

            {categories.map((category) => (

              <div
                className="category-card"
                key={category.title}
              >

                <span className="category-icon">
                  {category.icon}
                </span>

                <h3>

                  {language === 'en'
                    ? category.title
                    : category.kannada}

                </h3>

                <span className="category-arrow">
                  ↗
                </span>

              </div>

            ))}

          </div>

        </section>

        {/* HOW IT WORKS */}

        <section
          className="how-section"
          id="how-it-works"
        >

          <div className="section-heading">

            <span className="eyebrow">
              HOW IT WORKS
            </span>

            <h2>
              {t.howTitle}
            </h2>

            <p>
              {t.howDescription}
            </p>

          </div>

          <div className="steps-grid">

            {t.steps.map((step, index) => (

              <div
                className="step-card"
                key={step.title}
              >

                <span className="step-number">
                  0{index + 1}
                </span>

                <div className="step-icon">
                  {step.icon}
                </div>

                <h3>
                  {step.title}
                </h3>

                <p>
                  {step.description}
                </p>

              </div>

            ))}

          </div>

        </section>

        {/* CALL TO ACTION */}

        <section
          className="cta-section"
          id="get-started"
        >

          <div>

            <span className="cta-eyebrow">
              BE A CHANGE MAKER
            </span>

            <h2>
              {t.ctaTitle}
            </h2>

            <p>
              {t.ctaDescription}
            </p>

          </div>

          <Link
            to="/register"
            className="cta-button"
          >
            {t.ctaButton} →
          </Link>

        </section>

        {/* TRACK COMPLAINT */}

        <section
          className="track-section"
          id="track"
        >

          <span>📋</span>

          <div>

            <h3>
              {t.track}
            </h3>

            <p>
              Stay informed about the progress of your reported issues.
            </p>

          </div>

          <Link to="/login">
            Track Now →
          </Link>

        </section>

      </main>

      {/* FOOTER */}

      <footer className="footer">

        <a
          className="brand"
          href="#home"
        >

          <span className="brand-icon">
            N
          </span>

          <span>
            Namma
            <span className="brand-highlight">
              Civic
            </span>
          </span>

        </a>

        <p>
          {t.footer}
        </p>

        <span className="copyright">
          © 2026 NammaCivicApp. All rights reserved.
        </span>

      </footer>

    </div>
  );
}

// ========================================
// MAIN APPLICATION ROUTING
// ========================================

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      
      <AccountTools />
      <Routes>
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* LANDING PAGE */}

        <Route
          path="/"
          element={<LandingPage />}
        />

        {/* AUTHENTICATION */}

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/verify-email"
          element={<VerifyEmail />}
        />

        <Route
          path="/verify-sms"
          element={<VerifySMS />}
        />

        {/* ROLE-BASED DASHBOARD REDIRECT */}

        <Route
          path="/dashboard"
          element={<RoleRedirect />}
        />

        {/* CITIZEN PORTAL */}

        <Route
          path="/citizen/dashboard"
          element={
            <ProtectedRoute
              allowedRoles={["citizen"]}
            >
              <CitizenDashboard />
            </ProtectedRoute>
          }
        />

        {/* ADMIN PORTAL */}

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute
              allowedRoles={["admin", "super_admin"]}
            >
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* DEPARTMENT OFFICER PORTAL */}

        <Route
          path="/officer/dashboard"
          element={
            <ProtectedRoute
              allowedRoles={["officer"]}
            >
              <OfficerDashboard />
            </ProtectedRoute>
          }
        />

        {/* UNKNOWN ROUTES */}

        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />

      </Routes>

    </BrowserRouter>
  );
}

export default App;
