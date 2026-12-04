"use client";

import { useState } from "react";
import AdminSidebar from "./AdminSidebar";
import AdminHeader from "./AdminHeader";
import { AdminNotificationsProvider } from "./AdminNotificationsProvider";

interface AdminLayoutClientProps {
  children: React.ReactNode;
  adminUser: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export default function AdminLayoutClient({ children, adminUser }: AdminLayoutClientProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AdminNotificationsProvider adminUser={adminUser}>
      <div className="min-h-screen bg-slate-50 flex">
        {/* Sidebar */}
        <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        {/* Main Content Area */}
        <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
          <AdminHeader onToggleSidebar={() => setSidebarOpen(true)} adminUser={adminUser} />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </AdminNotificationsProvider>
  );
}
