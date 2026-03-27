"use client";
import { FloatingDock as FloatingDockBase } from "@/components/floating-dock";
import {
  IconBuildingFactory2,
  IconCash,
  IconFileInvoice,
  IconHome,
  IconLayoutDashboard,
  IconTruck,
  IconUsers,
} from "@tabler/icons-react";

const LINKS = [
  {
    title: "Inicio",
    icon: <IconHome className="h-full w-full text-neutral-400" />,
    activeIcon: <IconHome className="h-full w-full text-white" />,
    href: "/dash",
  },
  {
    title: "Producción",
    icon: <IconBuildingFactory2 className="h-full w-full text-neutral-400" />,
    activeIcon: <IconBuildingFactory2 className="h-full w-full text-white" />,
    href: "/dash/produccion",
  },
  {
    title: "Despachos",
    icon: <IconTruck className="h-full w-full text-neutral-400" />,
    activeIcon: <IconTruck className="h-full w-full text-white" />,
    href: "/dash/despachos",
  },
  {
    title: "Facturación",
    icon: <IconFileInvoice className="h-full w-full text-neutral-400" />,
    activeIcon: <IconFileInvoice className="h-full w-full text-white" />,
    href: "/dash/facturacion",
  },
  {
    title: "Cuadrillas",
    icon: <IconUsers className="h-full w-full text-neutral-400" />,
    activeIcon: <IconUsers className="h-full w-full text-white" />,
    href: "/dash/cuadrillas",
  },
  {
    title: "Pagos",
    icon: <IconCash className="h-full w-full text-neutral-400" />,
    activeIcon: <IconCash className="h-full w-full text-white" />,
    href: "/dash/pagos",
  },
  {
    title: "KPIs",
    icon: <IconLayoutDashboard className="h-full w-full text-neutral-400" />,
    activeIcon: <IconLayoutDashboard className="h-full w-full text-white" />,
    href: "/dash/kpis",
  },
];

export function FloatingDock() {
  return <FloatingDockBase items={LINKS} color="oscuro" />;
}
