import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import Dashboard from "@/components/Dashboard";
import EntryForm from "@/components/EntryForm";
import ExitForm from "@/components/ExitForm";
import ReportsView from "@/components/ReportsView";
import { LayoutDashboard, LogIn, LogOut, FileText, User, LogOut as LogoutIcon, Settings, Users } from "lucide-react";
import { toast } from "sonner";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import SettingsView from "@/components/Settings";
import { ThemeToggle } from "@/components/ThemeToggle";

const Index = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [userName, setUserName] = useState<string>("");
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    // Set up auth state listener first
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      
      if (!session) {
        navigate("/auth");
      }
    });

    // Then check for existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setUser(session?.user ?? null);
      
      if (!session) {
        navigate("/auth");
      } else {
        // Fetch user name from metadata
        const name = session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'User';
        setUserName(name);
        
        // Check if user is admin
        const { data: roleData } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .single();
        
        setIsAdmin(roleData?.role === "admin");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast.success("Signed out successfully");
      navigate("/auth");
    } catch (error) {
      toast.error("Error signing out");
    }
  };

  if (!user) {
    return null; // Will redirect to auth
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm shadow-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                ParkBay
              </h1>
              <p className="text-sm text-muted-foreground">Real-time parking monitoring system</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">{userName}</span>
              </div>
              <ThemeToggle />
              {isAdmin && (
                <Button variant="outline" size="sm" onClick={() => navigate("/users")}>
                  <Users className="mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">Users</span>
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogoutIcon className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5 shadow-card">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="entry" className="flex items-center gap-2">
              <LogIn className="h-4 w-4" />
              <span className="hidden sm:inline">Entry</span>
            </TabsTrigger>
            <TabsTrigger value="exit" className="flex items-center gap-2">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Exit</span>
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Reports</span>
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-4">
            <Dashboard />
          </TabsContent>

          <TabsContent value="entry" className="space-y-4">
            <div className="grid gap-6 md:grid-cols-2">
              <EntryForm />
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">Entry Instructions</h2>
                <div className="rounded-lg border bg-card p-4 shadow-card space-y-3 text-sm">
                  <p className="flex items-start gap-2">
                    <span className="font-semibold text-primary">1.</span>
                    Enter the truck registration number
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-semibold text-primary">2.</span>
                    Select the product category
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-semibold text-primary">3.</span>
                    Generate entry slip - a unique token will be assigned
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-semibold text-primary">4.</span>
                    Entry time is recorded automatically
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="exit" className="space-y-4">
            <div className="grid gap-6 md:grid-cols-2">
              <ExitForm />
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">Exit Instructions</h2>
                <div className="rounded-lg border bg-card p-4 shadow-card space-y-3 text-sm">
                  <p className="flex items-start gap-2">
                    <span className="font-semibold text-primary">1.</span>
                    Search for the truck by number or token
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-semibold text-primary">2.</span>
                    Select the truck from the dropdown
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-semibold text-primary">3.</span>
                    Generate exit slip
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-semibold text-primary">4.</span>
                    Parking duration is calculated automatically
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="reports" className="space-y-4">
            <ReportsView />
          </TabsContent>

          <TabsContent value="settings" className="space-y-4">
            <SettingsView />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
