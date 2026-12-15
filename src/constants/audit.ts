export const auditActionLabels: Record<
  string,
  string
> = {
  USER_CREATED: "User Created",

  USER_UPDATED: "User Updated",

  USER_ACTIVATED: "User Activated",

  USER_DEACTIVATED: "User Deactivated",
};

export function getAuditActionLabel(
  action: string
) {
  return (
    auditActionLabels[action] ??
    action
      .toLowerCase()
      .split("_")
      .map(
        (word) =>
          word.charAt(0).toUpperCase() +
          word.slice(1)
      )
      .join(" ")
  );
}

export function getAuditActionColor(
  action: string
) {
  switch (action) {
    case "USER_CREATED":
    case "USER_ACTIVATED":
      return "text-success";

    case "USER_DEACTIVATED":
      return "text-danger";

    case "USER_UPDATED":
      return "text-primary";

    default:
      return "text-foreground";
  }
}