import { useAuth } from "@/context/AuthContext";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  BrainCircuit,
  LayoutDashboard,
  ClipboardList,
  Users,
  BarChart3,
  LogOut,
  ChevronDown,
  PlusCircle,
  ShieldCheck,
} from "lucide-react";

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
}

const roleColor: Record<string, string> = {
  candidate: "bg-blue-100 text-blue-700",
  recruiter: "bg-purple-100 text-purple-700",
  admin: "bg-orange-100 text-orange-700",
};

export default function Layout({ children, title }: LayoutProps) {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navLinks = {
    candidate: [
      { label: "Dashboard", href: "/candidate/dashboard", icon: LayoutDashboard },
      { label: "New Interview", href: "/candidate/new-interview", icon: PlusCircle },
      { label: "My Sessions", href: "/candidate/sessions", icon: ClipboardList },
    ],
    recruiter: [
      { label: "Dashboard", href: "/recruiter/dashboard", icon: BarChart3 },
      { label: "Candidates", href: "/recruiter/candidates", icon: Users },
    ],
    admin: [
      { label: "Dashboard", href: "/recruiter/dashboard", icon: BarChart3 },
      { label: "Candidates", href: "/recruiter/candidates", icon: Users },
      { label: "User Management", href: "/admin/users", icon: ShieldCheck },
    ],
  };

  const links = user ? navLinks[user.role as keyof typeof navLinks] ?? [] : [];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b border-border bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <div className="flex items-center gap-6">
            <button
              onClick={() => navigate("/")}
              className="flex items-center gap-2 font-bold text-lg text-foreground hover:text-primary transition-colors"
            >
              <BrainCircuit className="w-6 h-6 text-primary" />
              <span className="hidden sm:block">AI Interviewer</span>
            </button>
            <nav className="hidden md:flex items-center gap-1">
              {links.map((link) => {
                const Icon = link.icon;
                return (
                  <button
                    key={link.href}
                    onClick={() => navigate(link.href)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  >
                    <Icon className="w-4 h-4" />
                    {link.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2 h-9">
                  <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden sm:block text-sm font-medium max-w-32 truncate">
                    {user.name}
                  </span>
                  <Badge
                    className={`hidden sm:flex text-xs capitalize ${roleColor[user.role] ?? ""}`}
                    variant="outline"
                  >
                    {user.role}
                  </Badge>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium">{user.name}</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                {links.map((link) => {
                  const Icon = link.icon;
                  return (
                    <DropdownMenuItem
                      key={link.href}
                      onClick={() => navigate(link.href)}
                    >
                      <Icon className="w-4 h-4 mr-2" />
                      {link.label}
                    </DropdownMenuItem>
                  );
                })}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={handleLogout}
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {title && (
          <h1 className="text-2xl font-bold text-foreground mb-6">{title}</h1>
        )}
        {children}
      </main>
    </div>
  );
}
