export function getSeoulTodayDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function getSeoulYesterdayDate(date: Date = new Date()): string {
  const todayStr = getSeoulTodayDate(date);
  const [year, month, day] = todayStr.split("-").map(Number);
  const utcYesterday = new Date(Date.UTC(year, month - 1, day - 1));
  return utcYesterday.toISOString().slice(0, 10);
}
