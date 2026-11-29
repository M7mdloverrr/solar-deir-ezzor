import { getT } from "@/i18n/server";
import { SolarCalculator } from "@/components/SolarCalculator";

export default async function CalculatorPage() {
  const t = await getT();
  return (
    <div className="container-x py-5">
      <h1 className="h-title">{t("calc.title")}</h1>
      <p className="mt-1 text-muted">{t("calc.intro")}</p>
      <SolarCalculator />
    </div>
  );
}
