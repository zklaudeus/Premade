"use client";

import {
  IconBuildingFactory2,
  IconCash,
  IconChartBar,
  IconFileInvoice,
  IconHome,
  IconLayoutDashboard,
  IconTruck,
  IconUsers,
} from "@tabler/icons-react";
import Link from "next/link";

const NAV_LINKS = [
  { href: "/dash", label: "Inicio", icon: IconHome },
  { href: "/dash/produccion", label: "Producción", icon: IconBuildingFactory2 },
  { href: "/dash/despachos", label: "Despachos", icon: IconTruck },
  { href: "/dash/cuadrillas", label: "Cuadrillas", icon: IconUsers },
  { href: "/dash/pagos", label: "Pagos Cuadrillas", icon: IconCash },
  { href: "/dash/facturacion", label: "Facturación", icon: IconFileInvoice },
  { href: "/dash/reportes", label: "Reportes", icon: IconChartBar },
  { href: "/dash/kpis", label: "KPIs", icon: IconLayoutDashboard },
];

export function Footer() {
  return (
    <footer className="border-t border-gray-100 mt-16">
      <div className="max-w-[64rem] mx-auto px-6 py-10">
        <div className="flex flex-col md:flex-row items-start justify-between gap-8">
          {/* Logo + tagline */}
          <div className="flex flex-col gap-2">
            <img src="/premad_logo.png" alt="Premade" className="w-28 h-auto" />
            <p className="text-xs font-medium text-gray-400 max-w-[16rem]">
              Sistema de gestión de producción y facturación para prefabricados
            </p>
          </div>

          {/* Nav links */}
          <nav className="grid grid-cols-2 gap-x-10 gap-y-2">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors py-1 cursor-pointer"
              >
                <link.icon className="size-3" />
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Bottom line */}
        <div className="mt-8 pt-4 border-t border-gray-100 flex items-center justify-between">
          <p className="text-xs font-medium text-gray-300">
            © {new Date().getFullYear()} Premad Producción
          </p>
        </div>
      </div>
    </footer>
  );
}
