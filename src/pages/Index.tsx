import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Dashboard from "@/components/Dashboard";
import EntryForm from "@/components/EntryForm";
import ExitForm from "@/components/ExitForm";
import ReportsView from "@/components/ReportsView";
import { LayoutDashboard, LogIn, LogOut, FileText } from "lucide-react";

const Index = () => {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm shadow-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                PCL KR Parking Management
              </h1>
              <p className="text-sm text-muted-foreground">Real-time parking monitoring system</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-[600px] shadow-card">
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
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
