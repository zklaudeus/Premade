"use client";

import { Footer } from "@/components/Footer";
import { MockToggle } from "@/components/MockToggle";
import { NavUser } from "@/components/NavUser";
import { ProjectSwitcher } from "@/components/ProjectSwitcher";
import { useAuth } from "@/lib/AuthContext";
import { Skeleton } from "@premade/ui/components/skeleton";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CreateProjectDialog } from "./_components/CreateProjectDialog";

export default function DashLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [createProjectOpen, setCreateProjectOpen] = useState(false);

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
    <div className="min-h-screen bg-white flex flex-col">
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-4xl mx-auto max-md:px-6 flex items-center justify-between h-12">
          <div className="flex items-center gap-1">
            <Link href="/dash" className="cursor-pointer">
              <img src="/premad_logo.png" alt="Logo" className="h-10 w-auto" />
            </Link>
            <span className="text-gray-300 text-sm select-none">/</span>
            <ProjectSwitcher onCreateProject={() => setCreateProjectOpen(true)} />
          </div>
          <div className="flex items-center gap-3">
            <MockToggle />
            <NavUser />
          </div>
        </div>
      </header>
      <main className="max-w-4xl mx-auto max-md:px-6 px-4 py-8 flex-1 w-full">{children}</main>
      <Footer />
      <CreateProjectDialog open={createProjectOpen} onOpenChange={setCreateProjectOpen} />
    </div>
  );
}
