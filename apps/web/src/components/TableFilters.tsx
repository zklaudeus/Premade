"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";

export interface FilterOption {
  id: string;
  label: string;
}

export interface FilterDef {
  key: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  allLabel: string;
  options: FilterOption[];
}

export function TableFilters({ filters }: { filters: FilterDef[] }) {
  return (
    <>
      {filters.map((f) => (
        <Select key={f.key} value={f.value} onValueChange={f.onChange}>
          <SelectTrigger variant="gris" className="w-[14rem]">
            <SelectValue placeholder={f.placeholder} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{f.allLabel}</SelectItem>
            {f.options.map((opt) => (
              <SelectItem key={opt.id} value={opt.id}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}
    </>
  );
}
