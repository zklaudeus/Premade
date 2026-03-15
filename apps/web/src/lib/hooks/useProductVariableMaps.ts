"use client";

import { callFunction } from "@/lib/firebase/functions";
import type { Product, Variable } from "@premade/types";
import { useCallback, useEffect, useState } from "react";

interface ProductVariableMaps {
  productMap: Record<string, string>;
  variableMap: Record<string, string>;
  variablePriceMap: Record<string, number>;
  variableM2Map: Record<string, number>;
  loading: boolean;
}

/**
 * Shared hook that loads product + variable name/price maps
 * from an array of entry projectIds. Used by produccion, despachos,
 * facturacion, reportes pages.
 */
export function useProductVariableMaps(
  entryProjectIds: string[],
): ProductVariableMaps {
  const [productMap, setProductMap] = useState<Record<string, string>>({});
  const [variableMap, setVariableMap] = useState<Record<string, string>>({});
  const [variablePriceMap, setVariablePriceMap] = useState<Record<string, number>>({});
  const [variableM2Map, setVariableM2Map] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  const loadMaps = useCallback(async () => {
    const projectIds = [...new Set(entryProjectIds)];
    if (projectIds.length === 0) return;

    setLoading(true);
    const pMap: Record<string, string> = {};
    const vMap: Record<string, string> = {};
    const vPriceMap: Record<string, number> = {};
    const vM2Map: Record<string, number> = {};

    try {
      const productResults = await Promise.all(
        projectIds.map((pid) =>
          callFunction<Product[]>("getProductsByProjectFn", { projectId: pid }).then((r) => ({
            projectId: pid,
            products: r.data ?? [],
          })),
        ),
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
          callFunction<Variable[]>("getVariablesByProductFn", req).then((r) => r.data ?? []),
        ),
      );

      for (const vars of varResults) {
        for (const v of vars) {
          vMap[v.id] = v.name;
          if (v.price) vPriceMap[v.id] = v.price;
          if (v.m2) vM2Map[v.id] = v.m2;
        }
      }
    } catch {
      /* silent */
    }

    setProductMap(pMap);
    setVariableMap(vMap);
    setVariablePriceMap(vPriceMap);
    setVariableM2Map(vM2Map);
    setLoading(false);
  }, [entryProjectIds]);

  useEffect(() => {
    if (entryProjectIds.length > 0) loadMaps();
  }, [entryProjectIds.length, loadMaps]);

  return { productMap, variableMap, variablePriceMap, variableM2Map, loading };
}
