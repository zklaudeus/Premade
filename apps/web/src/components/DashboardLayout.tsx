"use client";

import { Button } from "@premade/ui/components/button";
import { IconMenu2, IconX } from "@tabler/icons-react";
import { useState } from "react";
import { Sidebar } from "./Sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-zinc-50/70">
      {/* Mobile header */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200/50">
        <h1 className="text-lg font-semibold">Premade</h1>
        <Button
          variant="ghost"
          size="icon"
          className="size-9 cursor-pointer"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? (
            <IconX className="size-5 text-gray-500" />
          ) : (
            <IconMenu2 className="size-5 text-gray-500" />
          )}
        </Button>
      </div>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 bg-black/20 z-40"
            onClick={() => setMobileOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setMobileOpen(false);
            }}
            role="button"
            tabIndex={0}
          />
          <div className="md:hidden fixed top-0 left-0 h-full w-72 z-50 p-3">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </>
      )}

      <div className="flex flex-row items-start">
        {/* Sidebar — sticky, hidden mobile */}
        <div className="hidden md:block h-screen p-6 sticky top-0">
          <Sidebar />
        </div>
        {/* Content — centrado con ancho máximo */}
        <div className="flex p-2 w-full max-md:px-6">
          <div className="m-auto w-full max-w-[76rem] py-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
