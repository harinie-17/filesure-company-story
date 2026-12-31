import { AppShell } from '@/components/layout/AppShell';
import { StateMessage } from '@/components/common/StateMessage';
import { CompanyHero } from '@/components/sections/CompanyHero';
import { KeyInsights } from '@/components/sections/KeyInsights';
import { FinancialPerformance } from '@/components/sections/FinancialPerformance';
import { CompanyJourney } from '@/components/sections/CompanyJourney';
import { DataQualityCentre } from '@/components/sections/DataQualityCentre';
import { FilingExplorer } from '@/components/sections/FilingExplorer';
import { useFilingsData } from '@/hooks/useFilingsData';

export default function App() {
  const { story, loading, error, reload } = useFilingsData();

  if (loading) {
    return (
      <AppShell showNavigation={false}>
        <StateMessage
          variant="loading"
          title="Loading Company Intelligence"
          description="Fetching corporate filings from /data/filings.json and running normalization and data-quality checks."
        />
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell showNavigation={false}>
        <StateMessage
          variant="error"
          title="Unable to Load Filings Dataset"
          description={error}
          onRetry={reload}
        />
      </AppShell>
    );
  }

  if (!story || !story.isValid) {
    return (
      <AppShell showNavigation={false}>
        <StateMessage
          variant="error"
          title="Dataset Validation Failed"
          description="The source filings dataset failed structural or financial record validation."
          details={story?.validation?.errors ?? []}
          onRetry={reload}
        />
      </AppShell>
    );
  }

  if (story.rawCount === 0) {
    return (
      <AppShell showNavigation={false}>
        <StateMessage
          variant="empty"
          title="No Filings Found"
          description={`The dataset for ${story.company} contains zero filing records.`}
          onRetry={reload}
        />
      </AppShell>
    );
  }

  return (
    <AppShell showNavigation>
      <CompanyHero story={story} />
      <KeyInsights story={story} />
      <FinancialPerformance story={story} />
      <CompanyJourney story={story} />
      <DataQualityCentre story={story} />
      <FilingExplorer story={story} />
    </AppShell>
  );
}
