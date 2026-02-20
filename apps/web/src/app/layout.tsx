import { AuthProvider } from "@/lib/AuthContext";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "@premade/ui/styles/globals.css";

const sfPro = localFont({
  src: [
    { path: "../../public/fonts/SF-Pro-Display-Regular.woff2", weight: "400" },
    { path: "../../public/fonts/SF-Pro-Display-Semibold.woff2", weight: "600" },
    { path: "../../public/fonts/SF-Pro-Display-Bold.woff2", weight: "700" },
  ],
  variable: "--font-sf-pro",
});

export const metadata = {
  title: "Premade — Gestión de Producción",
  description:
    "Sistema de gestión de producción, KPIs y facturación para empresas de prefabricados.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={sfPro.variable}>
      <body className="font-sf-pro antialiased">
        <AuthProvider>{children}</AuthProvider>
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}
