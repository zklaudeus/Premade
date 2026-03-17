import { AuthProvider } from "@/lib/AuthContext";
import localFont from "next/font/local";

import { Toaster } from "sonner";
import "@premade/ui/styles/globals.css";
import { FloatingDock } from "@/components/FloatingDock";

const openRunde = localFont({
  src: [
    { path: "../../public/fonts/OpenRunde-Regular.woff2", weight: "400" },
    { path: "../../public/fonts/OpenRunde-Medium.woff2", weight: "500" },
    { path: "../../public/fonts/OpenRunde-Semibold.woff2", weight: "600" },
    { path: "../../public/fonts/OpenRunde-Bold.woff2", weight: "700" },
  ],
  variable: "--font-open-runde",
});

export const metadata = {
  title: "Premad — Gestión de Producción",
  description:
    "Sistema de gestión de producción, KPIs y facturación para empresas de prefabricados.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={openRunde.variable}>
      <body className="font-open-runde antialiased">
        <AuthProvider>{children}</AuthProvider>
        <FloatingDock />
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}
