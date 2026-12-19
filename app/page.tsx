import { getAnalysisConfig } from "../lib/analysis-config";
import Workbench from "./workbench";

export const dynamic = "force-dynamic";

export default function Home() {
  return <Workbench mode={getAnalysisConfig().mode} />;
}
