import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";

interface NavegacionProps {
  projectName: string;
}

export function Navegacion({ projectName }: NavegacionProps) {
  return (
    <div className="flex items-center gap-2 text-[10px] text-gray-500">
      <Link
        href="/dash"
        className="flex items-center gap-1 font-medium hover:text-gray-900 transition-colors cursor-pointer"
      >
        <IconArrowLeft className="size-3" />
        Inicio
      </Link>
      <span>/</span>
      <span className="font-medium text-gray-900">{projectName}</span>
    </div>
  );
}
