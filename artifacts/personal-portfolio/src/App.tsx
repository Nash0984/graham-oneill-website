import { type ReactNode } from 'react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Layout } from '@/components/layout';
import Home from '@/pages/home';
import Work from '@/pages/work';
import Writing from '@/pages/writing';
import Resume from '@/pages/resume';
import Contact from '@/pages/contact';
import NotFound from '@/pages/not-found';

function Router() {
  return (
    <Layout>
      <RoutedErrorBoundary>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/work" component={Work} />
          <Route path="/work/" component={Work} />
          <Route path="/writing" component={Writing} />
          <Route path="/writing/" component={Writing} />
          <Route path="/resume" component={Resume} />
          <Route path="/resume/" component={Resume} />
          <Route path="/contact" component={Contact} />
          <Route path="/contact/" component={Contact} />
          <Route component={NotFound} />
        </Switch>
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
