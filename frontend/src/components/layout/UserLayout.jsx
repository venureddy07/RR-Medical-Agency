import React, { useState, useEffect, useContext } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import { Bell, ShoppingCart, User, Home, Menu, X, ClipboardList, CreditCard, Syringe } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useNotifications from '../../hooks/useNotifications.js';
import { CartContext } from '../../context/CartContext.jsx';
import { formatDate } from '../../utils/formatDate.js';
import UserProfileModal from '../common/UserProfileModal.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';

export const UserLayout = () => {
  const { user } = useAuth();
  const { notifications, unreadCount, markAsRead } = useNotifications();
  const { cartSummary } = useContext(CartContext);
  const [showNotifications, setShowNotifications] = useState(false);
  const [greeting, setGreeting] = useState('Welcome');
  const [profileOpen, setProfileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const hours = new Date().getHours();
    if (hours < 12) {
      setGreeting('Good Morning');
    } else if (hours < 18) {
      setGreeting('Good Afternoon');
    } else {
      setGreeting('Good Evening');
    }
  }, []);

  const handleNotificationClick = async (notif) => {
    await markAsRead(notif.notification_id);
    setShowNotifications(false);
    
    if (notif.title.includes('Order') || notif.title.includes('Approved')) {
      navigate('/user/orders');
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-slate-50 dark:bg-slate-900 pb-16 md:pb-0">
      {/* Backdrop Overlay */}
      {sidebarOpen && (
        <div 
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/45 z-45 md:hidden animate-fadein"
        />
      )}

      {/* Sidebar */}
      <Sidebar type="user" isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 px-4 md:px-6 shadow-sm">
          {/* Hamburger Menu Toggle */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 focus:outline-none transition-colors mr-2"
            title="Open Menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          {/* Dashboard Greeting */}
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold text-slate-800 hidden sm:block">
              {greeting}, <span className="text-brand-accent">{user?.business_name || 'Business Partner'}</span>
            </h2>
          </div>

          {/* Action Icons */}
          <div className="flex items-center gap-4 ml-auto">
            {/* Cart Icon */}
            <Link 
              to="/user/cart"
              className="relative rounded-full p-2 hover:bg-slate-100 text-slate-600 focus:outline-none transition-colors"
            >
              <ShoppingCart className="h-6 w-6" />
              {cartSummary.itemCount > 0 && (
                <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand-accent text-[10px] font-bold text-white ring-2 ring-white animate-bounce">
                  {cartSummary.itemCount}
                </span>
              )}
            </Link>

            {/* Notification Bell Dropdown */}
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative rounded-full p-2 hover:bg-slate-100 text-slate-600 focus:outline-none transition-colors"
              >
                <Bell className="h-6 w-6" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white ring-2 ring-white animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Dropdown panel */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white py-2 shadow-xl z-50 glass">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 pb-2">
                    <span className="font-semibold text-slate-800 text-sm">Notifications</span>
                    <Link 
                      to="/user/notifications" 
                      onClick={() => setShowNotifications(false)}
                      className="text-xs text-brand-accent hover:underline"
                    >
                      View All
                    </Link>
                  </div>
                  
                  <div className="max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-400">
                        No new notifications.
                      </div>
                    ) : (
                      notifications.slice(0, 5).map((notif) => (
                        <div
                          key={notif.notification_id}
                          onClick={() => handleNotificationClick(notif)}
                          className={`px-4 py-2.5 border-b border-slate-50 cursor-pointer hover:bg-slate-50 transition-colors ${!notif.is_read ? 'bg-brand-accent/5' : ''}`}
                        >
                          <p className="text-xs font-semibold text-slate-800 truncate">{notif.title}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{notif.message}</p>
                          <span className="text-[9px] text-slate-400 block mt-1">{formatDate(notif.created_at)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="rounded-full p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 focus:outline-none transition-colors flex items-center gap-1.5 text-xs font-bold mr-2"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <>
                  <span className="text-yellow-500 text-sm">☀</span>
                  <span className="hidden sm:inline">Light Mode</span>
                </>
              ) : (
                <>
                  <span className="text-blue-500 text-sm">🌙</span>
                  <span className="hidden sm:inline">Dark Mode</span>
                </>
              )}
            </button>

            {/* Profile trigger */}
            <button 
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2 border-l border-slate-200 dark:border-slate-700 pl-4 group focus:outline-none"
            >
              {user?.details?.profile_photo ? (
                <img 
                  src={user.details.profile_photo} 
                  alt="avatar" 
                  className="h-8 w-8 rounded-full object-cover border border-slate-200 group-hover:scale-105 transition-transform" 
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-accent text-white font-bold text-sm group-hover:scale-105 transition-transform">
                  {user?.details?.contact_person ? user.details.contact_person[0].toUpperCase() : 'B'}
                </div>
              )}
              <span className="text-xs font-semibold text-slate-700 hidden md:block group-hover:text-brand-accent transition-colors">
                {user?.details?.contact_person || 'Business Partner'}
              </span>
            </button>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="flex-1 p-6">
          <div className="w-full">
            <Outlet />
          </div>
        </main>
      </div>

      {/* User Account Profile Panel */}
      <UserProfileModal 
        isOpen={profileOpen} 
        onClose={() => setProfileOpen(false)} 
      />

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-brand-navy border-t border-slate-700 flex items-center justify-around z-40 text-white px-2">
        {[
          { name: 'Home', path: '/user/home', icon: Home },
          { name: 'Medicines', path: '/user/medicines', icon: Syringe },
          { name: 'Orders', path: '/user/orders', icon: ClipboardList },
          { name: 'Payments', path: '/user/payments', icon: CreditCard },
          { name: 'Notifications', path: '/user/notifications', icon: Bell, badge: true }
        ].map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname.startsWith(item.path);
          return (
            <Link
              key={item.name}
              to={item.path}
              className={`relative flex flex-col items-center justify-center w-14 h-14 rounded-xl transition-colors ${
                isActive ? 'text-brand-accent font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="text-[8px] mt-0.5 tracking-tight">{item.name}</span>
              {item.badge && unreadCount > 0 && (
                <span className="absolute top-2 right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-[8px] font-bold text-white ring-1 ring-brand-navy">
                  {unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default UserLayout;
