import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import NotFound from "@/pages/not-found";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import CandidateDashboard from "@/pages/candidate/Dashboard";
import NewInterview from "@/pages/candidate/NewInterview";
import Interview from "@/pages/candidate/Interview";
import Sessions from "@/pages/candidate/Sessions";
import Report from "@/pages/candidate/Report";
import RecruiterDashboard from "@/pages/recruiter/Dashboard";
import Candidates from "@/pages/recruiter/Candidates";
import AdminUsers from "@/pages/admin/Users";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

function ProtectedRoute({
  component: Component,
  roles,
}: {
  component: React.ComponentType;
  roles?: string[];
}) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Redirect to="/login" />;
  if (roles && !roles.includes(user.role)) return <Redirect to="/" />;
  return <Component />;
}

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Redirect to="/login" />;
  if (user.role === "candidate") return <Redirect to="/candidate/dashboard" />;
  if (user.role === "recruiter") return <Redirect to="/recruiter/dashboard" />;
  if (user.role === "admin") return <Redirect to="/admin/users" />;
  return <Redirect to="/login" />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomeRedirect} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/candidate/dashboard">
        {() => <ProtectedRoute component={CandidateDashboard} roles={["candidate"]} />}
      </Route>
      <Route path="/candidate/new-interview">
        {() => <ProtectedRoute component={NewInterview} roles={["candidate"]} />}
      </Route>
      <Route path="/candidate/interview/:id">
        {() => <ProtectedRoute component={Interview} roles={["candidate"]} />}
      </Route>
      <Route path="/candidate/sessions">
        {() => <ProtectedRoute component={Sessions} roles={["candidate"]} />}
      </Route>
      <Route path="/candidate/report/:id">
        {() => <ProtectedRoute component={Report} roles={["candidate", "recruiter", "admin"]} />}
      </Route>
      <Route path="/recruiter/dashboard">
        {() => <ProtectedRoute component={RecruiterDashboard} roles={["recruiter", "admin"]} />}
      </Route>
      <Route path="/recruiter/candidates">
        {() => <ProtectedRoute component={Candidates} roles={["recruiter", "admin"]} />}
      </Route>
      <Route path="/admin/users">
        {() => <ProtectedRoute component={AdminUsers} roles={["admin"]} />}
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
