import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Redirect, Route, Switch, useLocation, useParams, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Layout } from '@/components/layout';
import Home from '@/pages/home';
import Work from '@/pages/work';
import Publications from '@/pages/publications';
import Tools from '@/pages/tools';
import Resume from '@/pages/resume';
import Contact from '@/pages/contact';
import NotFound from '@/pages/not-found';
import { usePageMeta } from '@/hooks/use-page-meta';
import type { PORTFOLIO_METADATA } from '@/data/site';

// The screening carries copied qc_platform code and its rule files, so it loads in its own chunk when a
// visitor opens it, and the other pages stay small.
const TaxCreditsAndBenefitsScreening = lazy(() => import('@/pages/tax-credits-and-benefits-screening'));
// The status crosswalk carries its data and sample image, so it also loads in its own chunk.
const BenefitsByImmigrationStatus = lazy(() => import('@/pages/benefits-by-immigration-status'));
const MedicalExemptionFormChecker = lazy(() => import('@/pages/medical-exemption-form-checker'));
// The glossary carries its engine and 267 terms with their sources, so it also loads in its own chunk.
const PlainLanguagePublicBenefitsGlossary = lazy(() => import('@/pages/plain-language-public-benefits-glossary'));
const TaxRefundAssetShield = lazy(() => import('@/pages/tax-refund-asset-shield'));
const BenefitCliffExplorer = lazy(() => import('@/pages/benefit-cliff-explorer'));
const DenialCureAndFairHearingCalculator = lazy(() => import('@/pages/denial-cure-and-fair-hearing-calculator'));
const SourceChanges = lazy(() => import('@/pages/source-changes'));
const RulesApiGuide = lazy(() => import('@/pages/rules-api-guide'));
const AccessibilityStatement = lazy(() => import('@/pages/accessibility-statement'));
const PrivacyStatement = lazy(() => import('@/pages/privacy-statement'));
// Each note loads in its own small chunk.
const WhereAiTouchesABenefitsCase = lazy(() => import('@/pages/notes/where-ai-touches-a-benefits-case'));
const FiveQuestionsBeforeAnAiTool = lazy(() => import('@/pages/notes/five-questions-before-an-ai-tool-touches-a-benefits-case'));
const MissingIsNotNo = lazy(() => import('@/pages/notes/missing-is-not-no'));
const DidTheErrorRateMove = lazy(() => import('@/pages/notes/did-the-error-rate-move-or-did-the-ruler'));
const FilingSeason2027AndTd10064 = lazy(() => import('@/pages/notes/filing-season-2027-and-td-10064'));
const PreReleaseTaxAndBenefitsContinuity = lazy(() => import('@/pages/notes/pre-release-tax-and-benefits-continuity'));
const ChecksToWriteIntoAVendorContract = lazy(() => import('@/pages/notes/checks-to-write-into-a-vendor-contract'));
const TestCasesForMissingWages = lazy(() => import('@/pages/notes/test-cases-for-missing-wages-in-snap-and-medicaid'));
const InternationalLessons = lazy(() => import('@/pages/notes/international-lessons-on-benefits-ai-and-data-security'));
const ElectronicTaxAdministrationAndFedStateData = lazy(() => import('@/pages/notes/electronic-tax-administration-and-fed-state-data'));
const AiOversightAndReviewCapacityInTaxFiling = lazy(() => import('@/pages/notes/ai-oversight-and-review-capacity-in-tax-filing'));
const SnapCostShiftsSamplingNoiseAndAssetTests = lazy(() => import('@/pages/notes/snap-cost-shifts-sampling-noise-and-asset-tests'));
const SnapPaperworkAndFairHearingRights = lazy(() => import('@/pages/notes/snap-paperwork-and-fair-hearing-rights'));

type PublicPath = keyof typeof PORTFOLIO_METADATA.pages;

/** Retired addresses, and where each now leads. Dec 26, 2026: Graham asked that the immigration lookup's old address open the tool. */
const OLD_ADDRESSES = [
  ['/writing', '/publications'],
  ['/writing/', '/publications'],
  ['/articles', '/publications#notes'],
  ['/articles/', '/publications#notes'],
  ['/tools/look-up-benefits-by-immigration-status', '/tools/benefits-by-immigration-status'],
  ['/tools/look-up-benefits-by-immigration-status/', '/tools/benefits-by-immigration-status'],
  ['/notes/ai-oversight-and-shared-infrastructure-in-tax-filing', '/notes/ai-oversight-and-review-capacity-in-tax-filing'],
  ['/notes/ai-oversight-and-shared-infrastructure-in-tax-filing/', '/notes/ai-oversight-and-review-capacity-in-tax-filing'],
  ['/notes/snap-paperwork-error-rates-and-fair-hearing-rights', '/notes/snap-paperwork-and-fair-hearing-rights'],
  ['/notes/snap-paperwork-error-rates-and-fair-hearing-rights/', '/notes/snap-paperwork-and-fair-hearing-rights'],
] as const;

/** An old /articles or /writing address for a note leads to the note's own page. */
function ToNote() {
  const { slug } = useParams<{ slug: string }>();
  return <Redirect to={`/notes/${slug}`} replace />;
}

const pages = {
  '/': Home,
  '/work': Work,
  '/tools': Tools,
  '/tools/tax-credits-and-benefits-screening': TaxCreditsAndBenefitsScreening,
  '/tools/benefits-by-immigration-status': BenefitsByImmigrationStatus,
  '/tools/medical-exemption-form-checker': MedicalExemptionFormChecker,
  '/tools/plain-language-public-benefits-glossary': PlainLanguagePublicBenefitsGlossary,
  '/tools/tax-refund-asset-shield': TaxRefundAssetShield,
  '/tools/benefit-cliff-explorer': BenefitCliffExplorer,
  '/tools/denial-cure-and-fair-hearing-calculator': DenialCureAndFairHearingCalculator,
  '/tools/source-changes': SourceChanges,
  '/tools/rules-api-guide': RulesApiGuide,
  '/notes/where-ai-touches-a-benefits-case': WhereAiTouchesABenefitsCase,
  '/notes/five-questions-before-an-ai-tool-touches-a-benefits-case': FiveQuestionsBeforeAnAiTool,
  '/notes/missing-is-not-no': MissingIsNotNo,
  '/notes/did-the-error-rate-move-or-did-the-ruler': DidTheErrorRateMove,
  '/notes/filing-season-2027-and-td-10064': FilingSeason2027AndTd10064,
  '/notes/pre-release-tax-and-benefits-continuity': PreReleaseTaxAndBenefitsContinuity,
  '/notes/electronic-tax-administration-and-fed-state-data': ElectronicTaxAdministrationAndFedStateData,
  '/notes/checks-to-write-into-a-vendor-contract': ChecksToWriteIntoAVendorContract,
  '/notes/test-cases-for-missing-wages-in-snap-and-medicaid': TestCasesForMissingWages,
  '/notes/international-lessons-on-benefits-ai-and-data-security': InternationalLessons,
  '/notes/ai-oversight-and-review-capacity-in-tax-filing': AiOversightAndReviewCapacityInTaxFiling,
  '/notes/snap-cost-shifts-sampling-noise-and-asset-tests': SnapCostShiftsSamplingNoiseAndAssetTests,
  '/notes/snap-paperwork-and-fair-hearing-rights': SnapPaperworkAndFairHearingRights,
  '/publications': Publications,
  '/resume': Resume,
  '/contact': Contact,
  '/accessibility': AccessibilityStatement,
  '/privacy': PrivacyStatement,
} satisfies Record<PublicPath, ComponentType>;

function PageMetadata({ path }: { path: PublicPath | null }) {
  usePageMeta(path);
  return null;
}

function Router() {
  return (
    <Layout>
      <RoutedErrorBoundary>
        <Suspense fallback={<p role="status" data-page-loading>Loading the page.</p>}>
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
