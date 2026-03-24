"use client";

import type { Crew, Product, Project, Worker } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@premade/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { IconPlus, IconSearch } from "@tabler/icons-react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { useCallback, useRef, useState } from "react";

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

export function CrewSelect({ crews, value, onValueChange, inlineCreate }: CrewSelectProps) {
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

  return <CrewSearchableSelect crews={crews} value={value} onValueChange={onValueChange} />;
}

/* ─── Crew Searchable Select (internal) ──────────────────── */
function CrewSearchableSelect({
  crews,
  value,
  onValueChange,
}: { crews: Crew[]; value: string; onValueChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedCrew = crews.find((c) => c.id === value);

  const filtered = crews.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));

  const handleSelect = useCallback(
    (id: string) => {
      onValueChange(id);
      setOpen(false);
      setSearch("");
    },
    [onValueChange]
  );

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
      <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setSearch("");
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-lg bg-gris border-0 text-gris-oscurito h-auto py-2.5 px-2.5 text-sm font-medium cursor-pointer transition-colors"
          >
            <span className={selectedCrew ? "" : "text-gray-400 font-medium"}>
              {selectedCrew?.name ?? "Seleccionar cuadrilla"}
            </span>
            <ChevronDown className="size-4 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="p-0"
          style={{ width: "var(--radix-popover-trigger-width)" }}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <div className="flex items-center gap-2 border-b px-2.5 py-2">
            <IconSearch className="size-4 text-gray-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Buscar cuadrilla..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-gray-400"
            />
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-sm text-gray-500">Sin resultados</p>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelect(c.id)}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm font-medium cursor-pointer hover:bg-accent transition-colors"
                >
                  <Check
                    className={`size-4 shrink-0 ${c.id === value ? "opacity-100" : "opacity-0"}`}
                  />
                  {c.name}
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/* ─── Worker Searchable Select ───────────────────────────── */
interface WorkerSelectProps {
  workers: Worker[];
  value: string;
  onValueChange: (value: string) => void;
  /** Label text. Pass `false` to hide the label entirely. Defaults to "Trabajador". */
  label?: string | false;
  placeholder?: string;
}

export function WorkerSelect({
  workers,
  value,
  onValueChange,
  label: labelProp = "Trabajador",
  placeholder = "Seleccionar trabajador",
}: WorkerSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = workers.find((w) => w.id === value);

  const filtered = workers.filter((w) =>
    w.name.toLowerCase().includes(search.toLowerCase()),
  );

  const handleSelect = useCallback(
    (id: string) => {
      onValueChange(id);
      setOpen(false);
      setSearch("");
    },
    [onValueChange],
  );

  return (
    <div className="space-y-1.5">
      {labelProp !== false && (
        <Label className="text-xs font-medium text-gray-600">{labelProp}</Label>
      )}
      <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setSearch("");
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-lg bg-gris border-0 text-gris-oscurito h-auto py-2.5 px-2.5 text-sm font-medium cursor-pointer transition-colors"
          >
            <span className={selected ? "" : "text-gray-400 font-medium"}>
              {selected?.name ?? placeholder}
            </span>
            <ChevronDown className="size-4 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="p-0"
          style={{ width: "var(--radix-popover-trigger-width)" }}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <div className="flex items-center gap-2 border-b px-2.5 py-2">
            <IconSearch className="size-4 text-gray-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Buscar trabajador..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-gray-400"
            />
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-sm text-gray-500">Sin resultados</p>
            ) : (
              filtered.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => handleSelect(w.id)}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm font-medium cursor-pointer hover:bg-accent transition-colors"
                >
                  <Check
                    className={`size-4 shrink-0 ${w.id === value ? "opacity-100" : "opacity-0"}`}
                  />
                  {w.name}
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}