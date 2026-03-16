import { formatCLP } from "@/lib/format";
import type { Project } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { IconPencil } from "@tabler/icons-react";

interface ProyectoInfoProps {
  project: Project;
  onEdit: () => void;
}

export function ProyectoInfo({ project, onEdit }: ProyectoInfoProps) {
  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 cursor-pointer"
          onClick={onEdit}
          aria-label="Editar proyecto"
        >
          <IconPencil className="size-4 text-gray-500" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-6 text-sm">
        <span className="font-medium text-gray-500">
          Código: <span className="text-gray-900">{project.code}</span>
        </span>
        {project.client && (
          <span className="font-medium text-gray-500">
            Cliente: <span className="text-gray-900">{project.client}</span>
          </span>
        )}
        {project.totalHouses > 0 && (
          <span className="font-medium text-gray-500">
            Tipologías: <span className="text-gray-900">{project.totalHouses}</span>
          </span>
        )}
        {project.purchaseOrderQty ? (
          <span className="font-medium text-gray-500">
            Cantidad OC: <span className="text-gray-900">{project.purchaseOrderQty}</span>
          </span>
        ) : null}
        {project.purchaseOrderPrice ? (
          <span className="font-medium text-gray-500">
            Precio OC:{" "}
            <span className="text-gray-900">{formatCLP(project.purchaseOrderPrice)}</span>
          </span>
        ) : null}
      </div>
    </>
  );
}
