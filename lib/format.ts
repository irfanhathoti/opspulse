const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export const money = (v: number | null) =>
  v === null ? "—" : dollars.format(v);
export const num = (v: number) => v.toLocaleString("en-US");
export const rate = (v: number | null) =>
  v === null ? "—" : v > 0 && v < 0.01 ? "<0.01%" : v.toFixed(2) + "%";
export const day = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export const short = (v: number) =>
  Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(v);
