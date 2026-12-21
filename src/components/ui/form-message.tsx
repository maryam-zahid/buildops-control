import type { ActionState } from "@/types/action.types";

/* Server response box used by forms (same style as the user forms). */

export default function FormMessage({ state }: { state: ActionState }) {
  if (!state.message) {
    return null;
  }

  return (
    <div
      role={state.success ? "status" : "alert"}
      className={
        state.success
          ? "rounded-lg border border-success/30 bg-success/10 p-4 text-sm text-success"
          : "rounded-lg border border-danger/30 bg-danger/10 p-4 text-sm text-danger"
      }
    >
      {state.message}
    </div>
  );
}
