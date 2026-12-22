"use client";

import { useState, type ReactNode } from "react";

import Tabs from "@/components/ui/tabs";

/* P6 Task Details as tabs. Live sections are rendered on the server
   and passed in unchanged; demo tabs are marked in their label. */

export default function TaskTabs({ tabs }: { tabs: { key: string; label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0]?.key ?? "");
  const current = tabs.find((tab) => tab.key === active) ?? tabs[0];

  return (
    <Tabs label="Task sections" tabs={tabs.map(({ key, label }) => ({ key, label }))} active={current?.key ?? ""} onChange={setActive}>
      <div className="space-y-6 desktop:space-y-8">{current?.content}</div>
    </Tabs>
  );
}
