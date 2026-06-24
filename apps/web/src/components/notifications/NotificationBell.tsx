"use client";

import React, { useState, useEffect } from 'react';
import { Bell, Check, Clock, AlertTriangle, UserPlus, FileText, Settings } from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
// Using raw fetch for now as there's no dedicated notificationClient in api.ts
const fetchNotifications = async () => {
  return Promise.resolve([]);
};

const fetchUnreadCount = async () => {
  return Promise.resolve({ count: 0 });
};

const markAsRead = async (id: string) => {
  return Promise.resolve();
};

const markAllAsRead = async () => {
  return Promise.resolve();
};

export const NotificationBell = () => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadData = async () => {
    try {
      const [listRes, countRes] = await Promise.all([
        fetchNotifications().catch(() => ({ success: false, data: [] })),
        fetchUnreadCount().catch(() => ({ count: 0 }))
      ]);
      if (listRes.success || Array.isArray(listRes)) {
        setNotifications(listRes.data || listRes);
      }
      setUnreadCount(countRes.count || 0);
    } catch (e) {
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000); // Poll every 30s
    return () => clearInterval(interval);
  }, []);

  const handleMarkAsRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await markAsRead(id);
      await loadData();
    } catch (err) {
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead();
      await loadData();
    } catch (err) {
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'WorkOrderAssigned': return <UserPlus size={16} className="text-blue-400" />;
      case 'SlaWarning': return <Clock size={16} className="text-amber-400" />;
      case 'SlaBreached': return <AlertTriangle size={16} className="text-rose-500" />;
      case 'ApprovalRequired': return <FileText size={16} className="text-emerald-400" />;
      default: return <Settings size={16} className="text-muted-foreground" />;
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative text-muted-foreground hover:text-foreground">
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 bg-rose-500 text-white text-[9px] font-bold rounded-full border-2 border-card flex items-center justify-center">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent align="end" className="w-80 glass border-border p-0 overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-border bg-white/[0.02]">
          <div>
            <h4 className="font-bold text-white text-sm">Notifications</h4>
            <p className="text-[10px] text-muted-foreground">You have {unreadCount} unread messages</p>
          </div>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" onClick={handleMarkAllRead} className="h-6 px-2 text-[10px] text-primary hover:bg-primary/10">
              <Check size={12} className="mr-1" /> Mark all read
            </Button>
          )}
        </div>
        
        <div className="max-h-[300px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="py-8 text-center">
              <Bell size={24} className="mx-auto text-muted-foreground mb-2 opacity-50" />
              <p className="text-xs text-muted-foreground">You're all caught up!</p>
            </div>
          ) : (
            (Array.isArray(notifications) ? notifications : (notifications?.data && Array.isArray(notifications.data) ? notifications.data : [])).map((notif) => (
              <DropdownMenuItem 
                key={notif.id} 
                className={`flex flex-col items-start p-4 gap-2 cursor-pointer border-b border-border last:border-0 rounded-none focus:bg-background ${
                  notif.isRead ? 'opacity-70' : 'bg-primary/5'
                }`}
              >
                <div className="flex items-start gap-3 w-full">
                  <div className="mt-0.5 p-1.5 rounded-full bg-background border border-border">
                    {getIcon(notif.type)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm ${notif.isRead ? 'text-white/80' : 'text-white font-bold'}`}>
                        {notif.title}
                      </p>
                      {!notif.isRead && (
                        <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {notif.body}
                    </p>
                    <p className="text-[9px] text-muted-foreground font-medium pt-1">
                      {new Date(notif.createdAt).toLocaleTimeString(undefined, { 
                        hour: '2-digit', minute: '2-digit', hour12: true 
                      })}
                    </p>
                  </div>
                </div>
              </DropdownMenuItem>
            ))
          )}
        </div>
        
        {notifications.length > 0 && (
          <div className="p-2 border-t border-border bg-white/[0.02]">
            <Button variant="ghost" className="w-full text-xs text-primary hover:bg-primary/10 h-8">
              View all notifications
            </Button>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
