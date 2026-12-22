"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { createDraftCostState, createLockedCostState } from "@/demo/boq";
import { createProcurementState } from "@/demo/procurement";

import type { CostDemoState } from "@/types/boq.types";
import type { ProcurementDemoState } from "@/types/procurement.types";

/* ========================================
   SHARED PROJECT-SCOPED DEMO STATE
   Keeps each project's demo CostTrace and Procurement data while
   the user moves between screens, so a change on one screen
   (lock, approve, issue stock, new request) shows on the others.
   Held in memory only: a page reload restores the sample data.
   Nothing here touches the database.
======================================== */

type Store = {
  cost: Record<string, CostDemoState>;
  procurement: Record<string, ProcurementDemoState>;
};

type DemoProjectDataContextValue = {
  store: Store;
  setCost: (projectId: string, update: (state: CostDemoState) => CostDemoState) => void;
  setProcurement: (
    projectId: string,
    update: (state: ProcurementDemoState) => ProcurementDemoState
  ) => void;
};

const DemoProjectDataContext = createContext<DemoProjectDataContextValue | null>(null);

export default function DemoProjectDataProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>({ cost: {}, procurement: {} });

  const setCost = useCallback(
    (projectId: string, update: (state: CostDemoState) => CostDemoState) => {
      setStore((current) => ({
        ...current,
        cost: {
          ...current.cost,
          [projectId]: update(current.cost[projectId] ?? createLockedCostState()),
        },
      }));
    },
    []
  );

  const setProcurement = useCallback(
    (projectId: string, update: (state: ProcurementDemoState) => ProcurementDemoState) => {
      setStore((current) => ({
        ...current,
        procurement: {
          ...current.procurement,
          [projectId]: update(current.procurement[projectId] ?? createProcurementState()),
        },
      }));
    },
    []
  );

  const value = useMemo(() => ({ store, setCost, setProcurement }), [store, setCost, setProcurement]);

  return <DemoProjectDataContext.Provider value={value}>{children}</DemoProjectDataContext.Provider>;
}

function useDemoProjectData() {
  const context = useContext(DemoProjectDataContext);

  if (!context) {
    throw new Error("Demo project data hooks must be used within DemoProjectDataProvider.");
  }

  return context;
}

/* CostTrace demo state of one project (starts at the locked baseline). */
export function useCostDemo(projectId: string) {
  const { store, setCost } = useDemoProjectData();

  const state = useMemo(
    () => store.cost[projectId] ?? createLockedCostState(),
    [store.cost, projectId]
  );

  const update = useCallback(
    (change: (current: CostDemoState) => CostDemoState) => setCost(projectId, change),
    [setCost, projectId]
  );

  const showDraftStage = useCallback(() => setCost(projectId, () => createDraftCostState()), [setCost, projectId]);
  const resetToBaseline = useCallback(() => setCost(projectId, () => createLockedCostState()), [setCost, projectId]);

  return { state, update, showDraftStage, resetToBaseline };
}

/* Procurement demo state of one project. */
export function useProcurementDemo(projectId: string) {
  const { store, setProcurement } = useDemoProjectData();

  const state = useMemo(
    () => store.procurement[projectId] ?? createProcurementState(),
    [store.procurement, projectId]
  );

  const update = useCallback(
    (change: (current: ProcurementDemoState) => ProcurementDemoState) => setProcurement(projectId, change),
    [setProcurement, projectId]
  );

  return { state, update };
}
