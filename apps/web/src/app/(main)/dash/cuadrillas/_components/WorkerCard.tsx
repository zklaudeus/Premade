"use client";

import { IconX } from "@tabler/icons-react";

interface WorkerCardProps {
  workerName: string;
  onRemove: () => void;
}

export function WorkerCard({ workerName, onRemove }: WorkerCardProps) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-white px-3 h-9 border border-gray-200/50">
      <span className="text-sm font-medium text-gray-800 truncate flex-1">{workerName}</span>
      <button
        type="button"
        onClick={onRemove}
        className="shrink-0 size-5 flex items-center justify-center rounded-full hover:bg-red-50 transition-colors cursor-pointer"
      >
        <IconX className="size-3 text-gray-400 hover:text-red-500" />
      </button>
    </div>
  );
}
