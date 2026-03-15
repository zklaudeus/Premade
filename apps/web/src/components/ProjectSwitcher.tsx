"use client";

import { useProjectStore } from "@/stores/project-store";
import { useMockData } from "@/stores/mock-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Skeleton } from "@premade/ui/components/skeleton";
import { IconCheck, IconChevronDown, IconPlus } from "@tabler/icons-react";
import type { Project } from "@premade/types";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

interface ProjectSwitcherProps {
  onCreateProject: () => void;
}

export function ProjectSwitcher({ onCreateProject }: ProjectSwitcherProps) {
  const { projects, loading, fetchProjects } = useProjectStore();
  const { useMock, mockData, hasMock } = useMockData();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const effectiveProjects: Project[] = useMemo(
    () => (useMock && hasMock ? [...projects, ...(mockData?.projects ?? [])] : projects),
    [projects, useMock, hasMock, mockData],
  );

  // Detect current project from URL
  const currentProjectId = useMemo(() => {
    const match = pathname.match(/\/dash\/proyectos\/([^/]+)/);
    return match?.[1] ?? null;
  }, [pathname]);

  const currentProject = currentProjectId
    ? effectiveProjects.find((p) => p.id === currentProjectId)
    : null;

  const label = currentProject ? currentProject.name : "Todos los proyectos";

  if (loading && effectiveProjects.length === 0) {
    return <Skeleton className="h-7 w-40 rounded-lg" />;
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 text-sm font-medium cursor-pointer hover:bg-gris rounded-lg px-3 py-1.5 transition-colors outline-none"
        >
          <span className="truncate max-w-[14rem]">{label}</span>
          <IconChevronDown
            className={`size-3.5 text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 max-h-80 overflow-y-auto">
        <DropdownMenuItem
          className="flex items-center gap-3 px-3 py-2 cursor-pointer"
          onSelect={() => router.push("/dash")}
        >
          <div className="size-4 flex items-center justify-center shrink-0">
            {!currentProjectId && <IconCheck className="size-4 text-gray-900" />}
          </div>
          <span className="font-medium">Todos los proyectos</span>
        </DropdownMenuItem>
        {effectiveProjects.map((project) => (
          <DropdownMenuItem
            key={project.id}
            className="flex items-center gap-3 px-3 py-2 cursor-pointer"
            onSelect={() => router.push(`/dash/proyectos/${project.id}`)}
          >
            <div className="size-4 flex items-center justify-center shrink-0">
              {currentProjectId === project.id && (
                <IconCheck className="size-4 text-gray-900" />
              )}
            </div>
            <span className="font-medium truncate">{project.name}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="flex items-center gap-3 px-3 py-2 cursor-pointer text-gray-500"
          onSelect={() => {
            setOpen(false);
            onCreateProject();
          }}
        >
          <IconPlus className="size-4 shrink-0" />
          <span className="font-medium">Crear nuevo proyecto</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
