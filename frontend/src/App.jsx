import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Providers
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';

// Layouts & Routing Guards
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import RoleRoute from './components/layout/RoleRoute.jsx';
import AdminLayout from './components/layout/AdminLayout.jsx';
import UserLayout from './components/layout/UserLayout.jsx';

// Public Pages
import LandingPage from './pages/public/LandingPage.jsx';
import LoginPage from './pages/public/LoginPage.jsx';
import RequestAccountPage from './pages/public/RequestAccountPage.jsx';

// Admin Portal Pages
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import MedicinesPage from './pages/admin/MedicinesPage.jsx';
import AddMedicinePage from './pages/admin/AddMedicinePage.jsx';
import MedicineDetailsPage from './pages/admin/MedicineDetailsPage.jsx';
import InventoryPage from './pages/admin/InventoryPage.jsx';
import ExpiryAlertsPage from './pages/admin/ExpiryAlertsPage.jsx';
import OrdersPage from './pages/admin/OrdersPage.jsx';
import OrderDetailsPage from './pages/admin/OrderDetailsPage.jsx';
import CustomersPage from './pages/admin/CustomersPage.jsx';
import PendingAccountsPage from './pages/admin/PendingAccountsPage.jsx';
import DeliveriesPage from './pages/admin/DeliveriesPage.jsx';
import DeliveryRoutesPage from './pages/admin/DeliveryRoutesPage.jsx';
import ReportsPage from './pages/admin/ReportsPage.jsx';
import NotificationsPage from './pages/admin/NotificationsPage.jsx';
import StaffPage from './pages/admin/StaffPage.jsx';
import AdminSettingsPage from './pages/admin/AdminSettingsPage.jsx';
import ActivityLogsPage from './pages/admin/ActivityLogsPage.jsx';
import ContactMessagesPage from './pages/admin/ContactMessagesPage.jsx';
import AdminPaymentsPage from './pages/admin/AdminPaymentsPage.jsx';
import AdminHome from './pages/admin/AdminHome.jsx';
import OffersPage from './pages/admin/OffersPage.jsx';

// User Portal Pages
import UserHome from './pages/user/UserHome.jsx';
import MedicineCatalogue from './pages/user/MedicineCatalogue.jsx';
import CartPage from './pages/user/CartPage.jsx';
import MyOrdersPage from './pages/user/MyOrdersPage.jsx';
import OrderTrackingPage from './pages/user/OrderTrackingPage.jsx';
import OrderHistoryPage from './pages/user/OrderHistoryPage.jsx';
import ReorderPage from './pages/user/ReorderPage.jsx';
import UserNotificationsPage from './pages/user/UserNotificationsPage.jsx';
import BusinessProfilePage from './pages/user/BusinessProfilePage.jsx';
import UserPaymentsPage from './pages/user/UserPaymentsPage.jsx';
import UserSupportPage from './pages/user/UserSupportPage.jsx';
import UserOffersPage from './pages/user/UserOffersPage.jsx';
import AdminSupportPage from './pages/admin/AdminSupportPage.jsx';

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <NotificationProvider>
              <CartProvider>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/request-account" element={<RequestAccountPage />} />

                {/* Protected User Portal Routes */}
                <Route
                  path="/user"
                  element={
                    <ProtectedRoute>
                      <RoleRoute allowedRoles={['USER']}>
                        <UserLayout />
                      </RoleRoute>
                    </ProtectedRoute>
                  }
                >
                  <Route path="home" element={<UserHome />} />
                  <Route path="medicines" element={<MedicineCatalogue />} />
                  <Route path="cart" element={<CartPage />} />
                  <Route path="orders" element={<MyOrdersPage />} />
                  <Route path="offers" element={<UserOffersPage />} />
                  <Route path="orders/track" element={<OrderTrackingPage />} />
                  <Route path="history" element={<OrderHistoryPage />} />
                  <Route path="reorder" element={<ReorderPage />} />
                  <Route path="notifications" element={<UserNotificationsPage />} />
                  <Route path="profile" element={<BusinessProfilePage />} />
                  <Route path="payments" element={<UserPaymentsPage />} />
                  <Route path="support" element={<UserSupportPage />} />
                  {/* Fallback to home */}
                  <Route path="" element={<Navigate to="home" replace />} />
                </Route>

                {/* Protected Admin/Staff Portal Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute>
                      <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'DELIVERY_MANAGER', 'INVENTORY_MANAGER', 'ACCOUNTS_MANAGER']}>
                        <AdminLayout />
                      </RoleRoute>
                    </ProtectedRoute>
                  }
                >
                  <Route path="home" element={<AdminHome />} />
                  <Route path="dashboard" element={<AdminDashboard />} />
                  
                  {/* Medicine CRUD */}
                  <Route path="medicines" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER']}>
                      <MedicinesPage />
                    </RoleRoute>
                  } />
                  <Route path="medicines/add" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER']}>
                      <AddMedicinePage />
                    </RoleRoute>
                  } />
                  <Route path="medicines/:id" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER']}>
                      <MedicineDetailsPage />
                    </RoleRoute>
                  } />
                  <Route path="medicines/:id/edit" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER']}>
                      <AddMedicinePage />
                    </RoleRoute>
                  } />
                  
                  {/* Inventory & Expiry Heap */}
                  <Route path="inventory" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER']}>
                      <InventoryPage />
                    </RoleRoute>
                  } />
                  <Route path="inventory/expiry-alerts" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER']}>
                      <ExpiryAlertsPage />
                    </RoleRoute>
                  } />
                  
                  {/* Orders Queues */}
                  <Route path="orders" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER']}>
                      <OrdersPage />
                    </RoleRoute>
                  } />
                  <Route path="orders/:id" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER']}>
                      <OrderDetailsPage />
                    </RoleRoute>
                  } />
                  
                  {/* B2B Customer Profiles */}
                  <Route path="customers" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                      <CustomersPage />
                    </RoleRoute>
                  } />
                  <Route path="customers/pending" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                      <PendingAccountsPage />
                    </RoleRoute>
                  } />

                  <Route path="offers" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER']}>
                      <OffersPage />
                    </RoleRoute>
                  } />
                  
                  {/* Deliveries & Dijkstra Solver */}
                  <Route path="deliveries" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER']}>
                      <DeliveriesPage />
                    </RoleRoute>
                  } />
                  <Route path="deliveries/routes" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER']}>
                      <DeliveryRoutesPage />
                    </RoleRoute>
                  } />
                  
                  {/* Reports & Sorting */}
                  <Route path="reports" element={<ReportsPage />} />
                  
                  {/* Admin Logs, Staff Security & Settings */}
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="staff" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER']}>
                      <StaffPage />
                    </RoleRoute>
                  } />
                  <Route path="settings" element={<AdminSettingsPage />} />
                  <Route path="activity-logs" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                      <ActivityLogsPage />
                    </RoleRoute>
                  } />
                  <Route path="payments" element={
                    <RoleRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER']}>
                      <AdminPaymentsPage />
                    </RoleRoute>
                  } />
                  <Route path="support" element={<AdminSupportPage />} />
                  
                  {/* Contact Messages (Restricted to SUPER_ADMIN, ADMIN, and Manager roles) */}
                  <Route 
                    path="contact-messages" 
                    element={
                      <ContactMessagesPage />
                    } 
                  />
                  
                  {/* Fallback to home */}
                  <Route path="" element={<Navigate to="home" replace />} />
                </Route>

                {/* Catch-all fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </CartProvider>
          </NotificationProvider>
        </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
