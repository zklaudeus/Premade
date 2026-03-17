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
    href: "/dash",
  },
  {
    title: "Producción",
    icon: <IconBuildingFactory2 className="h-full w-full text-neutral-400" />,
    href: "/dash/produccion",
  },
  {
    title: "Despachos",
    icon: <IconTruck className="h-full w-full text-neutral-400" />,
    href: "/dash/despachos",
  },
  {
    title: "Facturación",
    icon: <IconFileInvoice className="h-full w-full text-neutral-400" />,
    href: "/dash/facturacion",
  },
  {
    title: "Cuadrillas",
    icon: <IconUsers className="h-full w-full text-neutral-400" />,
    href: "/dash/cuadrillas",
  },
  {
    title: "Pagos",
    icon: <IconCash className="h-full w-full text-neutral-400" />,
    href: "/dash/pagos",
  }, 
  {
    title: "KPIs",
    icon: <IconLayoutDashboard className="h-full w-full text-neutral-400" />,
    href: "/dash/kpis",
  },
];

export function FloatingDock() {
  return <FloatingDockBase items={LINKS} color="oscuro" />;
}
