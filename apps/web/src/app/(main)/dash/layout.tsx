"use client";

import { NavUser } from "@/components/NavUser";
import { useAuth } from "@/lib/AuthContext";
import { Skeleton } from "@premade/ui/components/skeleton";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function DashLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="space-y-4 w-full max-w-md px-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Top header */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-[64rem] mx-auto px-6 flex items-center justify-between h-12">
          <h1 className="text-base font-semibold tracking-tight">Premade</h1>
          <NavUser />
        </div>
      </header>
      {/* Content */}
      <main className="max-w-[64rem] mx-auto px-6 py-8">
        {children}
      </main>
    </div>
  );
}
