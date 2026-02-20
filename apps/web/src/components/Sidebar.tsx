"use client";

import { Button } from "@premade/ui/components/button";
import { Separator } from "@premade/ui/components/separator";
import { cn } from "@premade/ui/lib/utils";
import {
  IconChartBar,
  IconFolder,
  IconHammer,
  IconReceipt,
  IconTruck,
  IconUsers,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavUser } from "./NavUser";

const navItems = [
  { label: "Proyectos", href: "/dash/proyectos", icon: IconFolder },
  { label: "Cuadrillas", href: "/dash/cuadrillas", icon: IconUsers },
  { label: "Producción", href: "/dash/produccion", icon: IconHammer },
  { label: "Despachos", href: "/dash/despachos", icon: IconTruck },
  { label: "KPIs", href: "/dash/kpis", icon: IconChartBar },
  { label: "Facturación", href: "/dash/facturacion", icon: IconReceipt },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void } = {}) {
  const pathname = usePathname();

  return (
    <aside className="w-70 h-full bg-white rounded-2xl shadow-sm border border-gray-200/50 pt-4 pb-2 overflow-y-auto hide-scrollbar flex flex-col">
      {/* Header — logo */}
      <div className="px-4 mb-4">
        <h1 className="text-lg font-semibold">Premade</h1>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-2 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} onClick={onNavigate}>
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-start gap-3 text-sm font-semibold h-9 cursor-pointer",
                  isActive && "bg-accent"
                )}
              >
                <Icon className="size-5 text-gray-500" />
                <span>{item.label}</span>
              </Button>
            </Link>
          );
        })}
      </nav>

      {/* Footer — separador + usuario */}
      <div className="mt-auto flex flex-col gap-1 px-4">
        <Separator className="bg-black/10" />
        <NavUser />
      </div>
    </aside>
  );
}
