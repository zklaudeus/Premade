"use client";

import { callFunction } from "@/lib/firebase/functions";
import type { Product, Variable } from "@premade/types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

interface ProductVariableMaps {
  productMap: Record<string, string>;
  variableMap: Record<string, string>;
  variableCodeMap: Record<string, string>;
  variablePriceMap: Record<string, number>;
  variableM2Map: Record<string, number>;
  loading: boolean;
}

/**
 * Shared hook that loads product + variable name/price maps
 * from an array of entry projectIds. Used by produccion, despachos,
 * facturacion, reportes pages.
 */
export function useProductVariableMaps(entryProjectIds: string[]): ProductVariableMaps {
  const [productMap, setProductMap] = useState<Record<string, string>>({});
  const [variableMap, setVariableMap] = useState<Record<string, string>>({});
  const [variableCodeMap, setVariableCodeMap] = useState<Record<string, string>>({});
  const [variablePriceMap, setVariablePriceMap] = useState<Record<string, number>>({});
  const [variableM2Map, setVariableM2Map] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  // Stabilize the dependency — only re-run when the set of project IDs actually changes
  const stableKey = useMemo(() => {
    return [...new Set(entryProjectIds)].sort().join(",");
  }, [entryProjectIds]);

  const loadMaps = useCallback(async () => {
    const projectIds = stableKey.split(",").filter(Boolean);
    if (projectIds.length === 0) return;

    setLoading(true);
    const pMap: Record<string, string> = {};
    const vMap: Record<string, string> = {};
    const vCodeMap: Record<string, string> = {};
    const vPriceMap: Record<string, number> = {};
    const vM2Map: Record<string, number> = {};

    try {
      const productResults = await Promise.all(
        projectIds.map((pid) =>
          callFunction<Product[]>("getProductsByProjectFn", { projectId: pid }).then((r) => ({
            projectId: pid,
            products: r.data ?? [],
          }))
        )
      );

      const varRequests: Array<{ projectId: string; productId: string }> = [];
      for (const { projectId, products } of productResults) {
        for (const p of products) {
          pMap[p.id] = p.name;
          varRequests.push({ projectId, productId: p.id });
        }
      }

      const varResults = await Promise.all(
        varRequests.map((req) =>
          callFunction<Variable[]>("getVariablesByProductFn", req).then((r) => r.data ?? [])
        )
      );

      for (const vars of varResults) {
        for (const v of vars) {
          vMap[v.id] = v.name;
          if (v.code) vCodeMap[v.id] = v.code;
          if (v.price) vPriceMap[v.id] = v.price;
          if (v.m2) vM2Map[v.id] = v.m2;
        }
      }
    } catch (err) {
      console.error("[useProductVariableMaps] error:", err);
      toast.error("Error al cargar productos y variables");
    }

    setProductMap(pMap);
    setVariableMap(vMap);
    setVariableCodeMap(vCodeMap);
    setVariablePriceMap(vPriceMap);
    setVariableM2Map(vM2Map);
    setLoading(false);
  }, [stableKey]);

  useEffect(() => {
    if (stableKey) loadMaps();
  }, [stableKey, loadMaps]);

  return { productMap, variableMap, variableCodeMap, variablePriceMap, variableM2Map, loading };
}
