import React, { useContext } from 'react';
import { Bell, Trash2, CheckSquare, AlertCircle, Info, CheckCircle2 } from 'lucide-react';
import { NotificationContext } from '../../context/NotificationContext.jsx';
import { formatDate } from '../../utils/formatDate.js';
import Button from '../../components/ui/Button.jsx';

export const UserNotificationsPage = () => {
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification } = useContext(NotificationContext);

  const getIcon = (type) => {
    switch (type) {
      case 'SUCCESS':
        return <CheckCircle2 className="h-5 w-5 text-success" />;
      case 'WARNING':
        return <AlertCircle className="h-5 w-5 text-warning" />;
      case 'ERROR':
        return <AlertCircle className="h-5 w-5 text-danger" />;
      default:
        return <Info className="h-5 w-5 text-brand-accent" />;
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-slideup">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Your Notifications</h1>
          <p className="text-xs text-slate-500">Unread notifications count: {unreadCount}</p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors"
          >
            <CheckSquare className="h-4 w-4" /> Mark All as Read
          </button>
        )}
      </div>

      {/* Notifications list */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-16 text-center text-slate-400 space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-50 text-slate-400">
              <Bell className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold">You have no notifications.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((notif) => (
              <div 
                key={notif.notification_id}
                className={`p-4 flex items-start gap-4 transition-colors ${!notif.is_read ? 'bg-brand-accent/5' : ''}`}
              >
                <div className="shrink-0 mt-0.5">
                  {getIcon(notif.type)}
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-4">
                    <p className={`text-sm font-bold text-slate-800 ${!notif.is_read ? 'text-slate-900 font-extrabold' : ''}`}>
                      {notif.title}
                    </p>
                    <span className="text-[10px] text-slate-400 shrink-0 font-medium">{formatDate(notif.created_at)}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-normal">{notif.message}</p>
                  
                  <div className="flex items-center gap-3 pt-2">
                    {!notif.is_read && (
                      <button
                        onClick={() => markAsRead(notif.notification_id)}
                        className="text-[10px] font-bold text-brand-accent hover:underline"
                      >
                        Mark as Read
                      </button>
                    )}
                    <button
                      onClick={() => deleteNotification(notif.notification_id)}
                      className="text-[10px] font-bold text-slate-400 hover:text-danger flex items-center gap-0.5 ml-auto"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserNotificationsPage;
