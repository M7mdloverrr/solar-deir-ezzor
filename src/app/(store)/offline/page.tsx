import { getT } from "@/i18n/server";
import { RetryButton } from "@/components/RetryButton";

export const dynamic = "force-static";

export default async function Offline() {
  const t = await getT();
  return (
    <div className="container-x py-20 text-center">
      <p className="text-5xl">📡</p>
      <h1 className="h-title mt-3">{t("off.title")}</h1>
      <p className="mt-2 text-muted">{t("off.body")}</p>
      <RetryButton label={t("off.retry")} />
    </div>
  );
}
