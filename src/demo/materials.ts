/* ========================================
   DEMO DATA: SHARED MATERIAL CATALOGUE
   One list of materials and Rate Log prices used by both the
   BOQ (rate analysis) and Procurement (stock, requests).
   Replace with the Material and RateLog models later.
======================================== */

export type DemoMaterial = {
  id: string;
  name: string;
  unit: string;
  category: string;
  // Latest Rate Log entry and the one before it (PKR per unit).
  rate: number;
  previousRate: number;
  rateDate: string;
};

export const demoMaterials: readonly DemoMaterial[] = [
  { id: "cement", name: "OPC Cement", unit: "bags", category: "Binders", rate: 1420, previousRate: 1400, rateDate: "01 Dec 2026" },
  { id: "sand", name: "Sand", unit: "cft", category: "Aggregates", rate: 95, previousRate: 95, rateDate: "01 Dec 2026" },
  { id: "crush", name: "Crush 3/4\"", unit: "cft", category: "Aggregates", rate: 140, previousRate: 138, rateDate: "01 Dec 2026" },
  { id: "steel-12", name: "Steel Bars 12 mm", unit: "kg", category: "Steel", rate: 275, previousRate: 268, rateDate: "01 Dec 2026" },
  { id: "steel-16", name: "Steel Bars 16 mm", unit: "kg", category: "Steel", rate: 272, previousRate: 266, rateDate: "01 Dec 2026" },
  { id: "bricks", name: "Bricks", unit: "nos", category: "Masonry", rate: 16, previousRate: 15, rateDate: "08 Dec 2026" },
  { id: "bitumen", name: "Bitumen", unit: "kg", category: "Waterproofing", rate: 260, previousRate: 255, rateDate: "01 Dec 2026" },
];

export function getDemoMaterial(id: string) {
  return demoMaterials.find((material) => material.id === id);
}

export function getDemoMaterialByName(name: string) {
  return demoMaterials.find((material) => material.name === name);
}
