import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Syringe,
  Boxes,
  ClipboardList,
  Users,
  Truck,
  FileText,
  Bell,
  Users2,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  Home,
  ShoppingCart,
  History,
  RotateCcw,
  User,
  ShieldCheck,
  Mail,
  CreditCard,
  X,
  MessageSquare,
  TrendingUp,
  Landmark
} from 'lucide-react';
import supportService from '../../services/supportService.js';
import useAuth from '../../hooks/useAuth.js';
import useNotifications from '../../hooks/useNotifications.js';

// Workaround for some missing Lucide icon definitions
const MedicineIcon = Syringe;
const ProfileIcon = User;
export const Sidebar = ({ type, isOpen, onClose }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const location = useLocation();
  const { logout, user } = useAuth();
  const { unreadCount } = useNotifications();
  const [unreadSupportCount, setUnreadSupportCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetchSupportStats = async () => {
      try {
        const stats = await supportService.getSupportStats();
        setUnreadSupportCount(stats.unreadCount || 0);
      } catch (e) {
        console.error("Failed to load support stats in sidebar", e);
      }
    };
    fetchSupportStats();
    const interval = setInterval(fetchSupportStats, 20000);
    return () => clearInterval(interval);
  }, [user]);

  // Define navigation lists based on role type
  const adminMenu = [
    { name: 'Home', path: '/admin/home', icon: Home },
    { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Medicines', path: '/admin/medicines', icon: MedicineIcon },
    { name: 'Inventory', path: '/admin/inventory', icon: Boxes },
    { name: 'Orders', path: '/admin/orders', icon: ClipboardList },
    { name: 'Customers', path: '/admin/customers', icon: Users },
    { name: 'Deliveries', path: '/admin/deliveries', icon: Truck },
    { name: 'Payments', path: '/admin/payments', icon: CreditCard },
    { name: 'Reports', path: '/admin/reports', icon: FileText },
    { name: 'Support Center', path: '/admin/support', icon: MessageSquare, supportBadge: true },
    { name: 'Notifications', path: '/admin/notifications', icon: Bell, badge: true },
    { name: 'Staff', path: '/admin/staff', icon: Users2 }
  ];

  const hasContactAccess = ['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'].includes(user?.role);
  if (hasContactAccess) {
    adminMenu.push({ name: 'Contact Messages', path: '/admin/contact-messages', icon: Mail });
  }

  if (user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN' || user?.admin_authority === 1) {
    adminMenu.push({ name: 'Activity Logs', path: '/admin/activity-logs', icon: ShieldCheck });
  }

  adminMenu.push({ name: 'Settings', path: '/admin/settings', icon: Settings });

  const userMenu = [
    { name: 'Home', path: '/user/home', icon: Home },
    { name: 'Medicines', path: '/user/medicines', icon: MedicineIcon },
    { name: 'Cart', path: '/user/cart', icon: ShoppingCart },
    { name: 'My Orders', path: '/user/orders', icon: ClipboardList },
    { name: 'Payments', path: '/user/payments', icon: CreditCard },
    { name: 'Order History', path: '/user/history', icon: History },
    { name: 'Reorder', path: '/user/reorder', icon: RotateCcw },
    { name: 'Support Center', path: '/user/support', icon: MessageSquare, supportBadge: true },
    { name: 'Notifications', path: '/user/notifications', icon: Bell, badge: true },
    { name: 'Business Profile', path: '/user/profile', icon: ProfileIcon }
  ];

  let menuItems = type === 'admin' ? adminMenu : userMenu;
  if (type === 'admin' && user?.role === 'ACCOUNTS_MANAGER') {
    menuItems = [
      { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
      { name: 'Payments', path: '/admin/payments?tab=pending_verifications', icon: CreditCard },
      { name: 'Invoices', path: '/admin/payments?tab=invoices', icon: FileText },
      { name: 'Customer Ledger', path: '/admin/payments?tab=ledger', icon: TrendingUp },
      { name: 'Payment Support', path: '/admin/support', icon: MessageSquare },
      { name: 'Reports', path: '/admin/payments?tab=reports', icon: Landmark },
      { name: 'Notifications', path: '/admin/notifications', icon: Bell, badge: true }
    ];
  }

  return (
    <aside 
      className={`fixed inset-y-0 left-0 md:sticky md:top-0 h-screen z-50 md:z-40 bg-brand-navy text-white transition-all duration-300 flex flex-col flex-shrink-0 ${
        isCollapsed ? 'md:w-20' : 'md:w-64'
      } ${
        isOpen 
          ? 'w-64 translate-x-0' 
          : 'w-0 -translate-x-full md:w-auto md:translate-x-0 overflow-hidden'
      }`}
    >
      {/* Sidebar Header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-700 bg-brand-navy">
        {(!isCollapsed || isOpen) && (
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-wider text-brand-accent">RR AGENCY</span>
            <span className="text-[9px] uppercase tracking-widest text-slate-400">B2B Distributor</span>
          </div>
        )}
        {(isCollapsed && !isOpen) && (
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-brand-accent text-white">
            <Boxes className="h-6 w-6" />
          </div>
        )}
        <div className="flex items-center gap-1">
          <button 
            onClick={onClose}
            className="md:hidden rounded-lg p-1.5 hover:bg-brand-blue text-slate-400 hover:text-white"
            title="Close Menu"
          >
            <X className="h-5 w-5" />
          </button>
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden md:flex rounded-lg p-1.5 hover:bg-brand-blue text-slate-400 hover:text-white"
          >
            {isCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Profile info preview */}
      {!isCollapsed && (
        <div className="px-4 py-4 bg-brand-blue/30 border-b border-slate-700">
          <p className="text-xs text-slate-400">Signed in as:</p>
          <p className="text-sm font-semibold truncate text-brand-accent">
            {user?.business_name || user?.staff_name || user?.email}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5 capitalize">{user?.role?.toLowerCase()?.replace('_', ' ')}</p>
        </div>
      )}

      {/* Nav links */}
      <nav className="flex-1 space-y-1 px-2 py-3 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname.startsWith(item.path);
          return (
            <Link
              key={item.name}
              to={item.path}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                isActive 
                  ? 'bg-brand-accent text-white shadow-md' 
                  : 'text-slate-300 hover:bg-brand-blue/40 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.name}</span>}
              {item.badge && unreadCount > 0 && (
                <span className={`ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white px-1 ${isCollapsed ? 'absolute top-1.5 right-1.5' : ''}`}>
                  {unreadCount}
                </span>
              )}
              {item.supportBadge && unreadSupportCount > 0 && (
                <span className={`ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white px-1 ${isCollapsed ? 'absolute top-1.5 right-1.5' : ''}`}>
                  {unreadSupportCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Signout button */}
      <div className="p-2 border-t border-slate-700 bg-brand-navy">
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-danger/25 hover:text-white transition-colors duration-150"
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
