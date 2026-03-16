"use client";

import { formatCLP } from "@/lib/format";
import type { ProductionEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconDots } from "@tabler/icons-react";
import { useMemo } from "react";

interface CrewTableProps {
  crews: Array<{ id: string; name: string }>;
  prodEntries: ProductionEntry[];
  varM2Map: Map<string, number>;
  varWorkTypeMap: Map<string, string[]>;
  workTypeRateMap: Map<string, number>;
  onRowClick: (crew: { id: string; name: string }) => void;
  onEdit: (crew: { id: string; name: string }) => void;
  onDelete: (crew: { id: string; name: string }) => void;
  onDuplicate: (crew: { id: string; name: string }) => void;
}

interface CrewRow {
  id: string;
  name: string;
  components: number;
  m2: number;
  payment: number;
  days: number;
}

export function CrewTable({
  crews,
  prodEntries,
  varM2Map,
  varWorkTypeMap,
  workTypeRateMap,
  onRowClick,
  onEdit,
  onDelete,
  onDuplicate,
}: CrewTableProps) {
  const rows = useMemo(() => {
    const result: CrewRow[] = [];
    for (const crew of crews) {
      const crewEntries = prodEntries.filter((e) => e.crewId === crew.id);
      let m2 = 0;
      let payment = 0;
      const dates = new Set<string>();
      for (const e of crewEntries) {
        const em2 = e.quantity * (varM2Map.get(e.variableId) ?? 0);
        m2 += em2;
        dates.add(e.date);
        if (em2 > 0) {
          const wtId = e.workTypeId ?? varWorkTypeMap.get(e.variableId)?.[0];
          if (wtId) payment += em2 * (workTypeRateMap.get(wtId) ?? 0);
        }
      }
      result.push({
        id: crew.id,
        name: crew.name,
        components: crewEntries.reduce((s, e) => s + e.quantity, 0),
        m2: Math.round(m2 * 10) / 10,
        payment: Math.round(payment),
        days: dates.size,
      });
    }
    return result.sort((a, b) => b.components - a.components);
  }, [crews, prodEntries, varM2Map, varWorkTypeMap, workTypeRateMap]);

  if (crews.length === 0) return null;

  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-gris rounded-xl">
          <TableHead>Cuadrilla</TableHead>
          <TableHead className="text-right">Componentes</TableHead>
          <TableHead className="text-right">m² totales</TableHead>
          <TableHead className="text-right">Pago estimado</TableHead>
          <TableHead className="text-right w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow
            key={row.id}
            className="bg-white hover:bg-gray-100/50 cursor-pointer"
            onClick={() => onRowClick({ id: row.id, name: row.name })}
          >
            <TableCell className="font-medium">{row.name}</TableCell>
            <TableCell className="font-medium text-right">
              {row.components.toLocaleString("es-CL")}
            </TableCell>
            <TableCell className="font-medium text-right text-gray-600">
              {row.m2.toLocaleString("es-CL")} m²
            </TableCell>
            <TableCell className="font-medium text-right text-gray-600">
              {row.payment > 0 ? formatCLP(row.payment) : "—"}
            </TableCell>
            <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Acciones"
                    className="size-7 cursor-pointer"
                  >
                    <IconDots className="size-4 text-gray-400" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => onEdit({ id: row.id, name: row.name })}
                  >
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => onDuplicate({ id: row.id, name: row.name })}
                  >
                    Duplicar
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer text-red-600"
                    onClick={() => onDelete({ id: row.id, name: row.name })}
                  >
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
