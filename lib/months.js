// Months in Clearing can run payday to payday (the default) or by the calendar.
//
// A pay month is named after the month it pays for: salary landing on 30 Nov starts "December",
// which runs until the day before the next salary. Salary lands on the last working day of the
// month (Mon–Fri); when a Salary entry is logged within a week of that day, its real date is used,
// so an early or late salary moves the boundary with it.
//
// Every month is a key ("2026-12") plus an inclusive date range { start, end } ("YYYY-MM-DD").

const pad2 = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const addDays = (ds, n) => { const d = new Date(ds + "T00:00:00"); d.setDate(d.getDate() + n); return ymd(d); };
export const shiftMonthKey = (key, n) => { const [y, m] = key.split("-").map(Number); return ymd(new Date(y, m - 1 + n, 1)).slice(0, 7); };

function lastWorkingDay(key) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m, 0);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return ymd(d);
}

export function makeMonths({ incomes = [], mode = "payday" } = {}) {
  const pay = mode !== "calendar";
  const salaryDays = (incomes || []).filter(i => i && i.source === "Salary" && i.date).map(i => i.date).sort();
  // The day the salary for calendar month `key` landed (or is expected to land).
  const paydayOf = (key) => {
    const expected = lastWorkingDay(key);
    const lo = addDays(expected, -7), hi = addDays(expected, 5);
    return salaryDays.find(d => d >= lo && d <= hi) || expected;
  };
  const range = (key) => pay
    ? { start: paydayOf(shiftMonthKey(key, -1)), end: addDays(paydayOf(key), -1) }
    : { start: `${key}-01`, end: ymd(new Date(+key.slice(0, 4), +key.slice(5, 7), 0)) };
  const keyOf = (date) => {
    const k = date.slice(0, 7);
    if (!pay) return k;
    for (const c of [k, shiftMonthKey(k, 1), shiftMonthKey(k, -1)]) {
      const r = range(c);
      if (date >= r.start && date <= r.end) return c;
    }
    return k;
  };
  const fmt = (ds, o) => new Date(ds + "T00:00:00").toLocaleDateString("en-IN", o);
  // "December 2026"
  const name = (key) => fmt(`${key}-01`, { month: "long", year: "numeric" });
  // "30 Nov – 30 Dec" (with the year when asked, or when the month isn't this year)
  const span = (key, withYear = false) => {
    const { start, end } = range(key);
    const yr = withYear || end.slice(0, 4) !== ymd(new Date()).slice(0, 4) ? { year: "numeric" } : {};
    return `${fmt(start, { day: "numeric", month: "short", ...(start.slice(0, 4) !== end.slice(0, 4) ? { year: "numeric" } : {}) })} – ${fmt(end, { day: "numeric", month: "short", ...yr })}`;
  };
  // Days from the start of the month to `date`, counting both ends.
  const dayIndex = (date) => {
    const { start } = range(keyOf(date));
    return Math.round((new Date(date + "T00:00:00") - new Date(start + "T00:00:00")) / 86400000) + 1;
  };
  // The most recent payday on or before `today`, and whether a Salary entry has been logged for it.
  const lastPayday = (today) => {
    let key = today.slice(0, 7);
    if (paydayOf(key) > today) key = shiftMonthKey(key, -1);
    const expected = lastWorkingDay(key);
    const logged = salaryDays.some(d => d >= addDays(expected, -7) && d <= addDays(expected, 5));
    return { date: paydayOf(key), logged };
  };
  return { pay, keyOf, range, name, span, dayIndex, lastPayday, shift: shiftMonthKey, current: () => keyOf(ymd(new Date())) };
}

// Calendar months, for anything that's given no month setup.
export const CALENDAR_MONTHS = makeMonths({ mode: "calendar" });
