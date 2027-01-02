import { createElement, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Redirect, Route, Switch, useLocation, useParams, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Layout } from '@/components/layout';
import Home from '@/pages/home';
import { usePageMeta } from '@/hooks/use-page-meta';
import type { PORTFOLIO_METADATA } from '@/data/site';

type PreloadablePage = ComponentType & { preload?: () => Promise<unknown> };

function lazyPage(loader: () => Promise<{ default: ComponentType }>): PreloadablePage {
  let Loaded: ComponentType | null = null;
  let pending: Promise<{ default: ComponentType }> | null = null;
  const load = () => {
    pending ??= loader().then((mod) => {
      Loaded = mod.default;
      return mod;
    });
    return pending;
  };
  const Lazy = lazy(load);
  const Component: PreloadablePage = () => (Loaded ? createElement(Loaded) : createElement(Lazy));
  Component.preload = load;
  return Component;
}

const Work = lazyPage(() => import('@/pages/work'));
const Publications = lazyPage(() => import('@/pages/publications'));
const Tools = lazyPage(() => import('@/pages/tools'));
const Resume = lazyPage(() => import('@/pages/resume'));
const Contact = lazyPage(() => import('@/pages/contact'));
const NotFound = lazyPage(() => import('@/pages/not-found'));

// The screening carries copied qc_platform code and its rule files, so it loads in its own chunk when a
// visitor opens it, and the other pages stay small.
const TaxCreditsAndBenefitsScreening = lazyPage(() => import('@/pages/tax-credits-and-benefits-screening'));
// The status crosswalk carries its data and sample image, so it also loads in its own chunk.
const BenefitsByImmigrationStatus = lazyPage(() => import('@/pages/benefits-by-immigration-status'));
const MedicalExemptionFormChecker = lazyPage(() => import('@/pages/medical-exemption-form-checker'));
// The glossary carries its engine and 267 terms with their sources, so it also loads in its own chunk.
const PlainLanguagePublicBenefitsGlossary = lazyPage(() => import('@/pages/plain-language-public-benefits-glossary'));
const BenefitCliffExplorer = lazyPage(() => import('@/pages/benefit-cliff-explorer'));
const DenialCureAndFairHearingCalculator = lazyPage(() => import('@/pages/denial-cure-and-fair-hearing-calculator'));
const MedicaidTimeline = lazyPage(() => import('@/pages/medicaid-timeline'));
const CrossEnrollmentPathwayPlanner = lazyPage(() => import('@/pages/cross-enrollment-pathway-planner'));
const SourceChanges = lazyPage(() => import('@/pages/source-changes'));
const RulesApiGuide = lazyPage(() => import('@/pages/rules-api-guide'));
const AccessibilityStatement = lazyPage(() => import('@/pages/accessibility-statement'));
const PrivacyStatement = lazyPage(() => import('@/pages/privacy-statement'));
// Each note loads in its own small chunk.
const WhereAiTouchesABenefitsCase = lazyPage(() => import('@/pages/notes/where-ai-touches-a-benefits-case'));
const MissingIsNotNo = lazyPage(() => import('@/pages/notes/missing-is-not-no'));
const DidTheErrorRateMove = lazyPage(() => import('@/pages/notes/did-the-error-rate-move-or-did-the-ruler'));
const FilingSeason2027AndTd10064 = lazyPage(() => import('@/pages/notes/filing-season-2027-and-td-10064'));
const PreReleaseTaxAndBenefitsContinuity = lazyPage(() => import('@/pages/notes/pre-release-tax-and-benefits-continuity'));
const ChecksToWriteIntoAVendorContract = lazyPage(() => import('@/pages/notes/checks-to-write-into-a-vendor-contract'));
const TestCasesForMissingWages = lazyPage(() => import('@/pages/notes/test-cases-for-missing-wages-in-snap-and-medicaid'));
const InternationalLessons = lazyPage(() => import('@/pages/notes/international-lessons-on-benefits-ai-and-data-security'));
const ElectronicTaxAdministrationAndFedStateData = lazyPage(() => import('@/pages/notes/electronic-tax-administration-and-fed-state-data'));
const SnapCostShiftsSamplingNoiseAndAssetTests = lazyPage(() => import('@/pages/notes/snap-cost-shifts-sampling-noise-and-asset-tests'));
const CrossProgramScreeningInsideTaxPrivacyRules = lazyPage(() => import('@/pages/notes/cross-program-screening-inside-tax-privacy-rules'));
const TaxChangesAtBenefitIntake = lazyPage(() => import('@/pages/notes/2026-tax-changes-at-benefit-intake'));
const MedicaidToAcaChurn = lazyPage(() => import('@/pages/notes/medicaid-to-aca-churn-and-2027-ptc-rules'));
const TaxpayerAssistanceAndServiceAct = lazyPage(() => import('@/pages/notes/taxpayer-assistance-and-service-act-for-low-income-filers'));
const SharedRulesInfrastructureAndBenefitsOutreach = lazyPage(() => import('@/pages/notes/shared-rules-infrastructure-and-benefits-outreach'));

type PublicPath = keyof typeof PORTFOLIO_METADATA.pages;

/** Retired addresses, and where each now leads. Dec 26, 2026: Graham asked that the immigration lookup's old address open the tool. */
const OLD_ADDRESSES = [
  ['/tools/tax-refund-asset-shield', '/tools/tax-credits-and-benefits-screening'],
  ['/tools/tax-refund-asset-shield/', '/tools/tax-credits-and-benefits-screening'],
  ['/writing', '/publications'],
  ['/writing/', '/publications'],
  ['/articles', '/publications#notes'],
  ['/articles/', '/publications#notes'],
  ['/notes', '/publications#notes'],
  ['/notes/', '/publications#notes'],
  ['/tools/look-up-benefits-by-immigration-status', '/tools/benefits-by-immigration-status'],
  ['/tools/look-up-benefits-by-immigration-status/', '/tools/benefits-by-immigration-status'],
  ['/notes/ai-oversight-and-shared-infrastructure-in-tax-filing', '/notes/electronic-tax-administration-and-fed-state-data'],
  ['/notes/ai-oversight-and-shared-infrastructure-in-tax-filing/', '/notes/electronic-tax-administration-and-fed-state-data'],
  ['/notes/snap-paperwork-error-rates-and-fair-hearing-rights', '/tools/denial-cure-and-fair-hearing-calculator'],
  ['/notes/snap-paperwork-error-rates-and-fair-hearing-rights/', '/tools/denial-cure-and-fair-hearing-calculator'],
  ['/notes/five-questions-before-an-ai-tool-touches-a-benefits-case', '/notes/where-ai-touches-a-benefits-case'],
  ['/notes/five-questions-before-an-ai-tool-touches-a-benefits-case/', '/notes/where-ai-touches-a-benefits-case'],
  ['/writing/five-questions-before-an-ai-tool-touches-a-benefits-case', '/notes/where-ai-touches-a-benefits-case'],
  ['/writing/five-questions-before-an-ai-tool-touches-a-benefits-case/', '/notes/where-ai-touches-a-benefits-case'],
  ['/articles/five-questions-before-an-ai-tool-touches-a-benefits-case', '/notes/where-ai-touches-a-benefits-case'],
  ['/articles/five-questions-before-an-ai-tool-touches-a-benefits-case/', '/notes/where-ai-touches-a-benefits-case'],
  ['/notes/ai-oversight-and-review-capacity-in-tax-filing', '/notes/electronic-tax-administration-and-fed-state-data'],
  ['/notes/ai-oversight-and-review-capacity-in-tax-filing/', '/notes/electronic-tax-administration-and-fed-state-data'],
  ['/writing/ai-oversight-and-review-capacity-in-tax-filing', '/notes/electronic-tax-administration-and-fed-state-data'],
  ['/writing/ai-oversight-and-review-capacity-in-tax-filing/', '/notes/electronic-tax-administration-and-fed-state-data'],
  ['/articles/ai-oversight-and-review-capacity-in-tax-filing', '/notes/electronic-tax-administration-and-fed-state-data'],
  ['/articles/ai-oversight-and-review-capacity-in-tax-filing/', '/notes/electronic-tax-administration-and-fed-state-data'],
  ['/notes/snap-paperwork-and-fair-hearing-rights', '/tools/denial-cure-and-fair-hearing-calculator'],
  ['/notes/snap-paperwork-and-fair-hearing-rights/', '/tools/denial-cure-and-fair-hearing-calculator'],
  ['/writing/snap-paperwork-and-fair-hearing-rights', '/tools/denial-cure-and-fair-hearing-calculator'],
  ['/writing/snap-paperwork-and-fair-hearing-rights/', '/tools/denial-cure-and-fair-hearing-calculator'],
  ['/articles/snap-paperwork-and-fair-hearing-rights', '/tools/denial-cure-and-fair-hearing-calculator'],
  ['/articles/snap-paperwork-and-fair-hearing-rights/', '/tools/denial-cure-and-fair-hearing-calculator'],
  ['/notes/screen-inside-the-wall-consent-at-the-handoff', '/notes/cross-program-screening-inside-tax-privacy-rules'],
  ['/notes/screen-inside-the-wall-consent-at-the-handoff/', '/notes/cross-program-screening-inside-tax-privacy-rules'],
  ['/writing/screen-inside-the-wall-consent-at-the-handoff', '/notes/cross-program-screening-inside-tax-privacy-rules'],
  ['/writing/screen-inside-the-wall-consent-at-the-handoff/', '/notes/cross-program-screening-inside-tax-privacy-rules'],
  ['/articles/screen-inside-the-wall-consent-at-the-handoff', '/notes/cross-program-screening-inside-tax-privacy-rules'],
  ['/articles/screen-inside-the-wall-consent-at-the-handoff/', '/notes/cross-program-screening-inside-tax-privacy-rules'],
  ['/notes/when-a-benefits-system-goes-down', '/notes/international-lessons-on-benefits-ai-and-data-security'],
  ['/notes/when-a-benefits-system-goes-down/', '/notes/international-lessons-on-benefits-ai-and-data-security'],
  ['/writing/when-a-benefits-system-goes-down', '/notes/international-lessons-on-benefits-ai-and-data-security'],
  ['/writing/when-a-benefits-system-goes-down/', '/notes/international-lessons-on-benefits-ai-and-data-security'],
  ['/articles/when-a-benefits-system-goes-down', '/notes/international-lessons-on-benefits-ai-and-data-security'],
  ['/articles/when-a-benefits-system-goes-down/', '/notes/international-lessons-on-benefits-ai-and-data-security'],
] as const;

/** An old /articles or /writing address for a note leads to the note's own page. */
function ToNote() {
  const { slug } = useParams<{ slug: string }>();
  return <Redirect to={`/notes/${slug}`} replace />;
}

const pages: Record<PublicPath, PreloadablePage> = {
  '/': Home,
  '/work': Work,
  '/tools': Tools,
  '/tools/tax-credits-and-benefits-screening': TaxCreditsAndBenefitsScreening,
  '/tools/benefits-by-immigration-status': BenefitsByImmigrationStatus,
  '/tools/medical-exemption-form-checker': MedicalExemptionFormChecker,
  '/tools/plain-language-public-benefits-glossary': PlainLanguagePublicBenefitsGlossary,
  '/tools/benefit-cliff-explorer': BenefitCliffExplorer,
  '/tools/denial-cure-and-fair-hearing-calculator': DenialCureAndFairHearingCalculator,
  '/tools/cross-enrollment-pathway-planner': CrossEnrollmentPathwayPlanner,
  '/tools/source-changes': SourceChanges,
  '/tools/rules-api-guide': RulesApiGuide,
  '/notes/where-ai-touches-a-benefits-case': WhereAiTouchesABenefitsCase,
  '/notes/missing-is-not-no': MissingIsNotNo,
  '/notes/did-the-error-rate-move-or-did-the-ruler': DidTheErrorRateMove,
  '/notes/filing-season-2027-and-td-10064': FilingSeason2027AndTd10064,
  '/notes/pre-release-tax-and-benefits-continuity': PreReleaseTaxAndBenefitsContinuity,
  '/notes/electronic-tax-administration-and-fed-state-data': ElectronicTaxAdministrationAndFedStateData,
  '/notes/checks-to-write-into-a-vendor-contract': ChecksToWriteIntoAVendorContract,
  '/notes/test-cases-for-missing-wages-in-snap-and-medicaid': TestCasesForMissingWages,
  '/notes/international-lessons-on-benefits-ai-and-data-security': InternationalLessons,
  '/notes/snap-cost-shifts-sampling-noise-and-asset-tests': SnapCostShiftsSamplingNoiseAndAssetTests,
  '/notes/cross-program-screening-inside-tax-privacy-rules': CrossProgramScreeningInsideTaxPrivacyRules,
  '/notes/2026-tax-changes-at-benefit-intake': TaxChangesAtBenefitIntake,
  '/notes/medicaid-to-aca-churn-and-2027-ptc-rules': MedicaidToAcaChurn,
  '/notes/taxpayer-assistance-and-service-act-for-low-income-filers': TaxpayerAssistanceAndServiceAct,
  '/notes/shared-rules-infrastructure-and-benefits-outreach': SharedRulesInfrastructureAndBenefitsOutreach,
  '/tools/medicaid-timeline': MedicaidTimeline,
  '/publications': Publications,
  '/resume': Resume,
  '/contact': Contact,
  '/accessibility': AccessibilityStatement,
  '/privacy': PrivacyStatement,
};

/** Resolve a route chunk before React replaces prerendered HTML, avoiding a loading flash and footer layout shift. */
export async function preloadRoute(pathname: string): Promise<void> {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const stripped = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  const trimmed = stripped.replace(/\/+$/, '').toLowerCase() || '/';
  const redirected = OLD_ADDRESSES.find(([from]) => from === trimmed)?.[1]?.split('#', 1)[0];
  const noteMatch = /^\/(?:articles|writing)\/([^/]+)$/.exec(trimmed);
  const resolved = redirected ?? (noteMatch ? `/notes/${noteMatch[1]}` : trimmed);
  const target: PreloadablePage = Object.hasOwn(pages, resolved) ? pages[resolved as PublicPath] : NotFound;
  try {
    await target.preload?.();
  } catch {
    // ErrorBoundary handles chunk load failures when the route renders.
  }
}

function PageMetadata({ path }: { path: PublicPath | null }) {
  usePageMeta(path);
  return null;
}

function Router() {
  return (
    <Layout>
      <RoutedErrorBoundary>
        <Suspense fallback={<p className="page-loading" role="status" data-page-loading>Loading the page.</p>}>
          <Switch>
            {(Object.keys(pages) as PublicPath[]).flatMap((path) => {
              const Page = pages[path];
              return (path === '/' ? [path] : [path, `${path}/`]).map((variant) => (
                <Route key={variant} path={variant}>
                  <PageMetadata path={path} />
                  <Page />
                </Route>
              ));
            })}
            {/* Dec 6, 2026: Writing became Publications and the articles became notes. The server redirects these
                old addresses too; these routes cover the same moves inside the app. */}
            {OLD_ADDRESSES.map(([from, to]) => (
              <Route key={from} path={from}><Redirect to={to} replace /></Route>
            ))}
            {['/articles/:slug', '/articles/:slug/', '/writing/:slug', '/writing/:slug/'].map((from) => (
              <Route key={from} path={from}><ToNote /></Route>
            ))}
            <Route>
              <PageMetadata path={null} />
              <NotFound />
            </Route>
          </Switch>
        </Suspense>
      </RoutedErrorBoundary>
    </Layout>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Router />
    </WouterRouter>
  );
}

export default App;
