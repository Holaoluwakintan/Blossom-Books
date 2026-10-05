import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import Home from "./pages/Home";
import Discover from "./pages/Discover";
import BookPage from "./pages/Book";
import { DeleteAccount, Guidelines, NotFound, Privacy } from "./pages/Static";
import { SessionProvider } from "./components/session";
import { ToastProvider } from "./components/ui";

// Heavier, less-visited screens load on demand so the first paint stays light on low-end phones.
const Reader = lazy(() => import("./pages/Reader"));
const Library = lazy(() => import("./pages/Library"));
const Community = lazy(() => import("./pages/Community"));
const JournalPage = lazy(() => import("./pages/Community").then((m) => ({ default: m.JournalPage })));
const WriterPage = lazy(() => import("./pages/Writer"));
const Studio = lazy(() => import("./pages/Studio"));
const StudioBookPage = lazy(() => import("./pages/Studio").then((m) => ({ default: m.StudioBookPage })));
const ChapterEditor = lazy(() => import("./pages/Studio").then((m) => ({ default: m.ChapterEditor })));
const Profile = lazy(() => import("./pages/Profile"));
const Notifications = lazy(() => import("./pages/Profile").then((m) => ({ default: m.Notifications })));

export default function App() {
  return (
    <ToastProvider>
      <SessionProvider>
        <Suspense fallback={<div style={{ minHeight: "100vh" }} />}>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/discover" component={Discover} />
            <Route path="/book/:slug" component={BookPage} />
            <Route path="/read/:slug/:n" component={Reader} />
            <Route path="/library" component={Library} />
            <Route path="/community" component={Community} />
            <Route path="/journal/:slug" component={JournalPage} />
            <Route path="/writers/:handle" component={WriterPage} />
            <Route path="/studio" component={Studio} />
            <Route path="/studio/new" component={StudioBookPage} />
            <Route path="/studio/book/:id/write/:n" component={ChapterEditor} />
            <Route path="/studio/book/:id" component={StudioBookPage} />
            <Route path="/profile" component={Profile} />
            <Route path="/notifications" component={Notifications} />
            <Route path="/guidelines" component={Guidelines} />
            <Route path="/community-guidelines" component={Guidelines} />
            <Route path="/privacy" component={Privacy} />
            <Route path="/delete-account" component={DeleteAccount} />
            <Route component={NotFound} />
          </Switch>
        </Suspense>
      </SessionProvider>
    </ToastProvider>
  );
}
