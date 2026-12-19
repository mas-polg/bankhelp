import type { CaseEvent } from "./case-events";
import { readCaseEvents } from "./case-store";

type CaseJourney = Partial<Record<"case_submitted" | "draft_generated" | "draft_copied" | "case_completed", Date>>;

function median(values: number[]): number | null {
  if (values.length === 0) return null;

  values.sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

function mondayOf(date: Date) {
  const monday = new Date(date);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

function sundayOf(weekStart: string) {
  const sunday = new Date(weekStart);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  return sunday.toISOString().slice(0, 10);
}

function emptyWeek() {
  const events: Record<CaseEvent, Set<string>> = {
    draft_copied: new Set(), case_completed: new Set(), handoff_marked: new Set(),
  };
  return { events, generated: 0, adopted: 0, effective: 0, handlingTimes: [] as number[] };
}

export async function getWeeklyPilotStats(now = new Date()) {
  const currentWeek = mondayOf(now);
  const weeks = new Map([[currentWeek, emptyWeek()]]);
  const journeys = new Map<string, CaseJourney>();

  function weekFor(date: Date) {
    const start = mondayOf(date);
    const week = weeks.get(start) ?? emptyWeek();
    weeks.set(start, week);
    return week;
  }

  for await (const record of readCaseEvents()) {
    const { case_id, event, recorded_at } = record;
    const date = new Date(recorded_at);
    if (date > now) continue;

    if (event !== "draft_generated" && event !== "case_submitted") {
      weekFor(date).events[event].add(case_id);
    }

    if (event === "handoff_marked") continue;
    if (record.event !== "case_submitted" && record.risk_level !== "low" && record.risk_level !== "medium") continue;

    const journey = journeys.get(case_id) ?? {};
    const first = journey[event];
    if (!first || date < first) journey[event] = date;
    journeys.set(case_id, journey);
  }

  for (const journey of journeys.values()) {
    const { case_submitted: submitted, draft_generated: generated, draft_copied: copied, case_completed: completed } = journey;
    if (completed) {
      const week = weekFor(completed);
      if (copied && copied <= completed) week.effective += 1;
      if (submitted && submitted <= completed) {
        week.handlingTimes.push(completed.getTime() - submitted.getTime());
      }
    }

    if (generated) {
      const week = weekFor(generated);
      week.generated += 1;
      if (copied && completed && generated <= copied && copied <= completed) week.adopted += 1;
    }
  }

  return [...weeks].sort(([first], [second]) => second.localeCompare(first)).map(([start, week]) => ({
    start,
    end: sundayOf(start),
    current: start === currentWeek,
    copied: week.events.draft_copied.size,
    completed: week.events.case_completed.size,
    handoff: week.events.handoff_marked.size,
    generated: week.generated,
    adopted: week.adopted,
    effective: week.effective,
    medianHandlingMs: median(week.handlingTimes),
    handlingSamples: week.handlingTimes.length,
  }));
}
