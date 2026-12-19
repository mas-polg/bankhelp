import { riskLabels, type RiskAssessment } from "../lib/risk";

const badgeStyles = {
  low: "bg-accent-soft text-accent",
  medium: "bg-amber-100 text-amber-900",
  high: "bg-red-100 text-red-900",
  review: "bg-amber-100 text-amber-900",
};

const nextStep = {
  low: "",
  medium: "请核实争议事项和相关记录，再审核回复。",
  high: "已暂停普通回复，请按行内客诉流程转人工处理。",
  review: "请按行内客诉流程人工核实后决定如何处理。",
};

export default function RiskSummary({ risk }: { risk: RiskAssessment }) {
  return (
    <section className="border-t border-line px-5 py-4 sm:px-6" aria-labelledby="risk-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="risk-title" className="text-sm font-semibold">客诉风险</h3>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badgeStyles[risk.level]}`}>
          {riskLabels[risk.level]}
        </span>
      </div>
      <ul aria-label="风险判断依据" className="mt-2 space-y-2 text-sm leading-relaxed">
        {risk.evidence.map(({ reason, quote }, index) => (
          <li key={`${reason}-${index}`} className="quote">
            <strong>{reason}</strong>
            {quote && <span>「{quote}」</span>}
          </li>
        ))}
      </ul>
      {nextStep[risk.level] && <p className="mt-3 text-sm text-muted">{nextStep[risk.level]}</p>}
    </section>
  );
}
