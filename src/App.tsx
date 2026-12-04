import { useEffect } from "react";
import { Layout } from "./components/Layout";
import { useRoute } from "./lib/router";
import { DashboardPage } from "./pages/DashboardPage";
import { AnalyzerPage } from "./pages/AnalyzerPage";
import { ComparePage } from "./pages/ComparePage";
import { PlanPage } from "./pages/PlanPage";
import { LearnPage } from "./pages/LearnPage";
import { SettingsPage } from "./pages/SettingsPage";

const TITLES: Record<string, string> = {
  dashboard: "ภาพรวมพอร์ต",
  deal: "วิเคราะห์ดีล",
  compare: "เปรียบเทียบดีล",
  plan: "แผน 90 วัน",
  learn: "ความรู้",
  settings: "ตั้งค่า",
};

export default function App() {
  const route = useRoute();

  useEffect(() => {
    document.title = `${TITLES[route.name] ?? "เศรษฐี"} · เศรษฐี Deal Desk`;
  }, [route.name]);

  return (
    <Layout route={route}>
      {route.name === "dashboard" && <DashboardPage />}
      {route.name === "deal" && <AnalyzerPage route={route} />}
      {route.name === "compare" && <ComparePage />}
      {route.name === "plan" && <PlanPage />}
      {route.name === "learn" && <LearnPage />}
      {route.name === "settings" && <SettingsPage />}
    </Layout>
  );
}
