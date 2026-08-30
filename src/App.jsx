import './App.css'
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import VisualEditAgent from '@/lib/VisualEditAgent'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import Notes from './pages/Notes';
import CardWallet from './pages/CardWallet';
import SignDocument from './pages/SignDocument';
import SignatureHistory from './pages/SignatureHistory';
import VerifySignature from './pages/VerifySignature';
import OutlookCallback from './pages/OutlookCallback';
import TemplatesList from './pages/TemplatesList';
import NewTemplate from './pages/NewTemplate';
import TemplateDetails from './pages/TemplateDetails';
import TemplateCategories from './pages/TemplateCategories';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { LanguageProvider } from '@/lib/i18n/LanguageContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import Login from '@/pages/Login';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, isAuthenticated } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError?.type === 'user_not_registered') {
    return <UserNotRegisteredError />;
  }

  if (!isAuthenticated || authError?.type === 'auth_required') {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/VerifySignature" element={<VerifySignature />} />
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={
        <LayoutWrapper currentPageName={mainPageKey}>
          <MainPage />
        </LayoutWrapper>
      } />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            <LayoutWrapper currentPageName={path}>
              <Page />
            </LayoutWrapper>
          }
        />
      ))}
      <Route path="/Notes" element={<LayoutWrapper currentPageName="Notes"><Notes /></LayoutWrapper>} />
      <Route path="/CardWallet" element={<LayoutWrapper currentPageName="CardWallet"><CardWallet /></LayoutWrapper>} />
      <Route path="/SignDocument" element={<LayoutWrapper currentPageName="SignDocument"><SignDocument /></LayoutWrapper>} />
      <Route path="/SignatureHistory" element={<LayoutWrapper currentPageName="SignatureHistory"><SignatureHistory /></LayoutWrapper>} />
      <Route path="/VerifySignature" element={<VerifySignature />} />
      <Route path="/OutlookCallback" element={<OutlookCallback />} />
      <Route path="/TemplatesList" element={<LayoutWrapper currentPageName="TemplatesList"><TemplatesList /></LayoutWrapper>} />
      <Route path="/NewTemplate" element={<LayoutWrapper currentPageName="NewTemplate"><NewTemplate /></LayoutWrapper>} />
      <Route path="/TemplateDetails" element={<LayoutWrapper currentPageName="TemplateDetails"><TemplateDetails /></LayoutWrapper>} />
      <Route path="/TemplateCategories" element={<LayoutWrapper currentPageName="TemplateCategories"><TemplateCategories /></LayoutWrapper>} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <LanguageProvider>
      <AuthProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <NavigationTracker />
            <AuthenticatedApp />
          </Router>
          <Toaster />
          <VisualEditAgent />
        </QueryClientProvider>
      </AuthProvider>
    </LanguageProvider>
  )
}

export default App