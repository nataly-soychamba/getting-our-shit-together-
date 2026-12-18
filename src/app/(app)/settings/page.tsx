import { Suspense } from "react";
import { logout } from "@/app/actions";
import { FixedTemplates, GeneralSettings } from "@/components/settings-forms";
import { Loading, PageHeader, Section } from "@/components/ui";
import { getFixedTemplates, getSettings } from "@/lib/data";

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" back="/more" />
      <Suspense fallback={<Loading />}>
        <SettingsContent />
      </Suspense>
      <form action={logout}>
        <button className="btn-secondary w-full">Sign out</button>
      </form>
    </>
  );
}

async function SettingsContent() {
  const [settings, templates] = await Promise.all([getSettings(), getFixedTemplates()]);
  return (
    <>
      <Section title="Split & balance">
        <GeneralSettings {...settings} />
      </Section>
      <Section title="Fixed monthly expenses">
        <FixedTemplates templates={templates} defaultShare={settings.philipShare} />
      </Section>
    </>
  );
}
