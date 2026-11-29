import { getT } from "@/i18n/server";
import { TrackForm } from "@/components/AuthForms";

export default async function Track() {
  const t = await getT();
  return (
    <div className="container-x max-w-md py-8">
      <div className="card p-5"><h1 className="h-title mb-4">{t("nav.trackOrder")}</h1><TrackForm /></div>
    </div>
  );
}
