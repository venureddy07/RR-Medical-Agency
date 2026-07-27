import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, ShieldAlert, LayoutDashboard, LogOut } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import { useTheme } from '../../context/ThemeContext.jsx';

export const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handlePortalRedirect = () => {
    if (user?.role === 'USER') {
      navigate('/user/home');
    } else {
      navigate('/admin/dashboard');
    }
  };

  return (
    <nav className={`sticky top-0 z-50 transition-all duration-300 ${
      scrolled 
        ? 'bg-white/95 backdrop-blur-md py-3 shadow-md border-b border-slate-100' 
        : 'bg-white py-5 border-b border-slate-100/50'
    }`}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          {/* Logo on Left */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <span className="font-sans text-lg font-bold tracking-tight text-slate-900">RR MEDICAL</span>
              <span className="block text-[8px] font-bold uppercase tracking-widest text-blue-600">Wholesale Distribution</span>
            </div>
          </Link>

          {/* Centered Menu */}
          <div className="hidden md:flex items-center justify-center gap-7">
            <a href="#home" className="text-xs font-semibold text-slate-600 hover:text-blue-600 hover:scale-105 transition-all">Home</a>
            <a href="#about" className="text-xs font-semibold text-slate-600 hover:text-blue-600 hover:scale-105 transition-all">About</a>
            <a href="#services" className="text-xs font-semibold text-slate-600 hover:text-blue-600 hover:scale-105 transition-all">Services</a>
            <a href="#why-choose-us" className="text-xs font-semibold text-slate-600 hover:text-blue-600 hover:scale-105 transition-all">Why Choose Us</a>
            <a href="#contact" className="text-xs font-semibold text-slate-600 hover:text-blue-600 hover:scale-105 transition-all">Contact</a>
            {!isAuthenticated && (
              <Link to="/login" className="text-xs font-semibold text-slate-600 hover:text-blue-600 hover:scale-105 transition-all">Login</Link>
            )}
          </div>

          {/* Primary CTA on Right */}
          <div className="hidden md:flex items-center gap-4">
            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="rounded-full p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 focus:outline-none transition-colors flex items-center gap-1.5 text-xs font-bold mr-1"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <>
                  <span className="text-yellow-500 text-sm">☀</span>
                  <span>Light</span>
                </>
              ) : (
                <>
                  <span className="text-blue-500 text-sm">🌙</span>
                  <span>Dark</span>
                </>
              )}
            </button>
            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                {user?.admin_authority === 1 && (
                  <span className="text-[9px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full uppercase tracking-wider shadow-sm">
                    🛡 Delegated Admin
                  </span>
                )}
                <button 
                  onClick={handlePortalRedirect}
                  className="rounded-full bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-blue-500/20 hover:bg-blue-700 hover:shadow-blue-600/30 hover:-translate-y-0.5 transition-all flex items-center gap-1.5"
                >
                  <LayoutDashboard className="h-4 w-4" /> Go to Portal
                </button>
                <button 
                  onClick={logout}
                  className="text-xs font-semibold text-slate-500 hover:text-red-650 flex items-center gap-1 hover:underline transition-colors"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            ) : (
              <Link 
                to="/request-account" 
                className="rounded-full bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-500/20 hover:bg-blue-700 hover:shadow-blue-600/30 hover:-translate-y-0.5 transition-all"
              >
                Request Business Account
              </Link>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center rounded-xl p-2.5 text-slate-600 hover:bg-slate-50 focus:outline-none transition-colors border border-slate-100"
            >
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden bg-white/95 backdrop-blur-md animate-slidedown border-t border-slate-100 mt-3 px-4 pb-5 pt-3 shadow-lg">
          <div className="flex flex-col gap-3">
            <a href="#home" onClick={() => setIsOpen(false)} className="px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-blue-650 rounded-xl transition-colors">Home</a>
            <a href="#about" onClick={() => setIsOpen(false)} className="px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-blue-650 rounded-xl transition-colors">About</a>
            <a href="#services" onClick={() => setIsOpen(false)} className="px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-blue-650 rounded-xl transition-colors">Services</a>
            <a href="#why-choose-us" onClick={() => setIsOpen(false)} className="px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-blue-650 rounded-xl transition-colors">Why Choose Us</a>
            <a href="#contact" onClick={() => setIsOpen(false)} className="px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-blue-650 rounded-xl transition-colors">Contact</a>
            
            {/* Mobile Theme Toggle */}
            <button
              onClick={() => { toggleTheme(); setIsOpen(false); }}
              className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-blue-650 rounded-xl transition-colors flex items-center gap-2"
            >
              {theme === 'dark' ? (
                <>
                  <span className="text-yellow-500">☀</span>
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <span className="text-blue-500">🌙</span>
                  <span>Dark Mode</span>
                </>
              )}
            </button>

            <hr className="border-slate-100 dark:border-slate-700 my-1" />
            
            {isAuthenticated ? (
              <div className="flex flex-col gap-2 pt-1">
                <button
                  onClick={() => { setIsOpen(false); handlePortalRedirect(); }}
                  className="w-full text-center rounded-full bg-blue-600 py-3 text-xs font-bold text-white shadow-lg"
                >
                  Go to Portal
                </button>
                <button
                  onClick={() => { setIsOpen(false); logout(); }}
                  className="w-full text-center rounded-full border border-slate-200 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  to="/login"
                  onClick={() => setIsOpen(false)}
                  className="w-full text-center rounded-full border border-slate-200 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Login
                </Link>
                <Link
                  to="/request-account"
                  onClick={() => setIsOpen(false)}
                  className="w-full text-center rounded-full bg-blue-600 py-3 text-xs font-bold text-white shadow-lg"
                >
                  Request Business Account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
