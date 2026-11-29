import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Layout } from '@/components/layout';
import Home from '@/pages/home';
import Work from '@/pages/work';
import Writing from '@/pages/writing';
import Tools from '@/pages/tools';
import Software from '@/pages/software';
import Resume from '@/pages/resume';
import Contact from '@/pages/contact';
import NotFound from '@/pages/not-found';
import { usePageMeta } from '@/hooks/use-page-meta';
import type { PORTFOLIO_METADATA } from '@/data/site';

// Each tool carries copied qc_platform or JAWN code and its rule files, so it loads in its own chunk when a
// visitor opens it, and the other pages stay small.
const TaxCreditsAndBenefitsScreening = lazy(() => import('@/pages/tax-credits-and-benefits-screening'));
const MultiProgramScreen = lazy(() => import('@/pages/multi-program-screen'));
const SnapPaymentAccuracyCheck = lazy(() => import('@/pages/snap-payment-accuracy-check'));
const StateCostShare = lazy(() => import('@/pages/state-cost-share'));

type PublicPath = keyof typeof PORTFOLIO_METADATA.pages;

const pages = {
  '/': Home,
  '/work': Work,
  '/tools': Tools,
  '/tools/tax-credits-and-benefits-screening': TaxCreditsAndBenefitsScreening,
  '/tools/multi-program-screen': MultiProgramScreen,
  '/tools/snap-payment-accuracy-check': SnapPaymentAccuracyCheck,
  '/tools/state-cost-share': StateCostShare,
  '/software': Software,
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
