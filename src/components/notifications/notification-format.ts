/* "Today 10:42", "Yesterday", "16 Dec 2026" in Pakistan time. */

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  hour: "2-digit",
  minute: "2-digit",
});

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" });

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export function formatNotificationTime(value: string, now = new Date()) {
  const date = new Date(value);
  const day = dayFormat.format(date);
  const today = dayFormat.format(now);
  const yesterday = dayFormat.format(new Date(now.getTime() - 86_400_000));

  if (day === today) {
    return `Today ${timeFormat.format(date)}`;
  }

  if (day === yesterday) {
    return "Yesterday";
  }

  return dateFormat.format(date);
}
