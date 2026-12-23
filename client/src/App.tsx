import { lazy, Suspense, type ComponentType } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

// Route-level code splitting: each page (or page group sharing a module)
// loads on demand instead of one monolithic bundle.
function lazyPage(
  loader: () => Promise<Record<string, unknown>>,
  name = "default"
) {
  return lazy(async () => ({
    default: (await loader())[name] as ComponentType,
  }));
}

const Home = lazyPage(() => import("./pages/Home"));
const Discover = lazyPage(() => import("./pages/Home"), "Discover");
const Library = lazyPage(() => import("./pages/Home"), "Library");
const BookDetail = lazyPage(() => import("./pages/Home"), "BookDetail");
const Reader = lazyPage(() => import("./pages/Home"), "Reader");
const NotFoundPage = lazyPage(() => import("./pages/Home"), "NotFoundPage");
const Community = lazyPage(() => import("./pages/Community"));
const AuthorPage = lazyPage(() => import("./pages/Community"), "AuthorPage");
const JournalPage = lazyPage(() => import("./pages/Community"), "JournalPage");
const Notifications = lazyPage(
  () => import("./pages/Community"),
  "Notifications"
);
const CommunityGuidelines = lazyPage(
  () => import("./pages/Community"),
  "CommunityGuidelines"
);
const WriterStudio = lazyPage(() => import("./pages/WriterStudio"));
const ProfilePage = lazyPage(() => import("./pages/ProfilePage"));
const BookStudio = lazyPage(() => import("./pages/BookStudio"));
const AdminBooks = lazyPage(() => import("./pages/AdminBooks"));
const AdminModeration = lazyPage(() => import("./pages/AdminModeration"));
const DeleteAccountPage = lazyPage(() => import("./pages/DeleteAccountPage"));
const PrivacyPage = lazyPage(() => import("./pages/LegalPages"), "PrivacyPage");
const TermsPage = lazyPage(() => import("./pages/LegalPages"), "TermsPage");
const PaymentReturnPage = lazyPage(
  () => import("./pages/PaymentReturn")
);
const CopyrightPage = lazyPage(
  () => import("./pages/LegalPages"),
  "CopyrightPage"
);

function RouteFallback() {
  return (
    <main className="container page-main" aria-busy="true">
      <p>Loading…</p>
    </main>
  );
}

function Router() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/discover" component={Discover} />
        <Route path="/library" component={Library} />
        <Route path="/create" component={WriterStudio} />
        <Route path="/write" component={WriterStudio} />
        <Route path="/studio/books" component={BookStudio} />
        <Route path="/admin/books" component={AdminBooks} />
        <Route path="/admin/moderation" component={AdminModeration} />
        <Route path="/profile" component={ProfilePage} />
        <Route path="/delete-account" component={DeleteAccountPage} />
        <Route path="/privacy" component={PrivacyPage} />
        <Route path="/terms" component={TermsPage} />
        <Route path="/copyright" component={CopyrightPage} />
        <Route path="/community" component={Community} />
        <Route path="/community-guidelines" component={CommunityGuidelines} />
        <Route path="/notifications" component={Notifications} />
        <Route path="/authors/:slug" component={AuthorPage} />
        <Route path="/journal/:slug" component={JournalPage} />
        <Route path="/payment/return" component={PaymentReturnPage} />
        <Route path="/book/:id" component={BookDetail} />
        <Route path="/read/:id" component={Reader} />
        <Route component={NotFoundPage} />
      </Switch>
    </Suspense>
  );
}
export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster position="bottom-right" />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
