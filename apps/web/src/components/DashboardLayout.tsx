import { Sidebar } from "./Sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-zinc-50/70">
      <div className="flex flex-row items-start">
        {/* Sidebar — sticky, hidden mobile */}
        <div className="hidden md:block h-screen p-6 sticky top-0">
          <Sidebar />
        </div>
        {/* Content — centrado con ancho máximo */}
        <div className="flex p-2 w-full max-md:px-6">
          <div className="m-auto w-full max-w-[76rem] py-6">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
