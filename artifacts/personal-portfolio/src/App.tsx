import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Layout } from '@/components/layout';
import Home from '@/pages/home';
import Work from '@/pages/work';
import Writing from '@/pages/writing';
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
const SnapMedicalExemptionFormChecker = lazy(() => import('@/pages/snap-medical-exemption-form-checker'));
// The glossary carries its engine and 142 terms with their sources, so it also loads in its own chunk.
const PlainLanguagePublicBenefitsGlossary = lazy(() => import('@/pages/plain-language-public-benefits-glossary'));

type PublicPath = keyof typeof PORTFOLIO_METADATA.pages;

const pages = {
  '/': Home,
  '/work': Work,
  '/tools': Tools,
  '/tools/tax-credits-and-benefits-screening': TaxCreditsAndBenefitsScreening,
  '/tools/benefits-by-immigration-status': BenefitsByImmigrationStatus,
  '/tools/snap-medical-exemption-form-checker': SnapMedicalExemptionFormChecker,
  '/tools/plain-language-public-benefits-glossary': PlainLanguagePublicBenefitsGlossary,
  '/writing': Writing,
  '/resume': Resume,
  '/contact': Contact,
} satisfies Record<PublicPath, ComponentType>;

function PageMetadata({ path }: { path: PublicPath | null }) {
  usePageMeta(path);
  return null;
}

function Router() {
  return (
    <Layout>
      <RoutedErrorBoundary>
        <Suspense fallback={<p role="status">Loading the page.</p>}>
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
