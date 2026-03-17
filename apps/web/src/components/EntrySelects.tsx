"use client";

import type { Crew, Product, Project } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { IconPlus } from "@tabler/icons-react";
import { Loader2 } from "lucide-react";

/* ─── Project Select ─────────────────────────────────────── */
interface ProjectSelectProps {
  projects: Project[];
  value: string;
  onValueChange: (value: string) => void;
  /** Called when user picks "Crear proyecto" — typically close dialog + navigate */
  onCreateNavigate?: () => void;
}

export function ProjectSelect({
  projects,
  value,
  onValueChange,
  onCreateNavigate,
}: ProjectSelectProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-gray-600">Proyecto</Label>
      <Select
        value={value}
        onValueChange={(v) => {
          if (v === "__create__") {
            onCreateNavigate?.();
          } else {
            onValueChange(v);
          }
        }}
      >
        <SelectTrigger variant="gris">
          <SelectValue placeholder="Seleccionar proyecto" />
        </SelectTrigger>
        <SelectContent>
          {projects.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
          {projects.length === 0 && (
            <SelectItem value="__create__" className="text-gray-500">
              <span className="flex items-center gap-1.5">
                <IconPlus className="size-3.5" /> Crear proyecto
              </span>
            </SelectItem>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}

/* ─── Product (Tipología) Select ─────────────────────────── */
interface ProductSelectProps {
  products: Product[];
  value: string;
  onValueChange: (value: string) => void;
  /** Called when user picks "Crear tipología" */
  onCreateNavigate?: () => void;
}

export function ProductSelect({
  products,
  value,
  onValueChange,
  onCreateNavigate,
}: ProductSelectProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-gray-600">Tipología</Label>
      <Select
        value={value}
        onValueChange={(v) => {
          if (v === "__create__") {
            onCreateNavigate?.();
          } else {
            onValueChange(v);
          }
        }}
      >
        <SelectTrigger variant="gris">
          <SelectValue placeholder="Seleccionar tipología" />
        </SelectTrigger>
        <SelectContent>
          {products.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
          {products.length === 0 && (
            <SelectItem value="__create__" className="text-gray-500">
              <span className="flex items-center gap-1.5">
                <IconPlus className="size-3.5" /> Crear tipología
              </span>
            </SelectItem>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}

/* ─── Crew Select ────────────────────────────────────────── */
interface CrewSelectProps {
  crews: Crew[];
  value: string;
  onValueChange: (value: string) => void;
  /** Inline crew creation — if provided, shows inline input when no crews exist */
  inlineCreate?: {
    newName: string;
    onNewNameChange: (value: string) => void;
    onCreate: () => void;
    creating: boolean;
  };
}

export function CrewSelect({
  crews,
  value,
  onValueChange,
  inlineCreate,
}: CrewSelectProps) {
  // If no crews and inline creation is enabled, show input instead
  if (crews.length === 0 && inlineCreate) {
    return (
      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
        <div className="flex items-center gap-2">
          <Input
            variant="gris"
            placeholder="Nombre de la cuadrilla"
            value={inlineCreate.newName}
            onChange={(e) => inlineCreate.onNewNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                inlineCreate.onCreate();
              }
            }}
            disabled={inlineCreate.creating}
          />
          <Button
            type="button"
            size="sm"
            onClick={inlineCreate.onCreate}
            disabled={inlineCreate.creating || !inlineCreate.newName.trim()}
            className="cursor-pointer shrink-0"
          >
            {inlineCreate.creating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                <IconPlus className="size-4" /> Crear
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger variant="gris">
          <SelectValue placeholder="Seleccionar cuadrilla" />
        </SelectTrigger>
        <SelectContent>
          {crews.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
