import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Truck, AlertCircle, Flame, Droplet, Package, Plane, Container, Beaker, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";

interface ParkingConfig {
  product: string;
  max_capacity: number;
}

interface ParkingEntry {
  id: string;
  token_number: number;
  truck_number: string;
  product: string;
  time_in: string;
  time_out: string | null;
}

interface NotificationSettings {
  overtime_threshold_hours: number;
  notification_message: string;
}

export default function Dashboard() {
  const [vehicleFilter, setVehicleFilter] = useState<"all" | "overstaying">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { data: config } = useQuery({
    queryKey: ["parking-config"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("parking_config")
        .select("*")
        .order("product");
      if (error) throw error;
      return data as ParkingConfig[];
    },
  });

  const { data: currentEntries } = useQuery({
    queryKey: ["current-entries"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("parking_entries")
        .select("*")
        .is("time_out", null);
      if (error) throw error;
      return data as ParkingEntry[];
    },
    refetchInterval: 30000, // Reduced from 5s to 30s for better performance
  });

  const { data: notificationSettings } = useQuery({
    queryKey: ["notification-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notification_settings")
        .select("*")
        .single();
      if (error) throw error;
      return data as NotificationSettings;
    },
  });

  const getOccupancyData = () => {
    if (!config || !currentEntries) return [];
    
    return config.map((c) => {
      const occupied = currentEntries.filter((e) => e.product === c.product).length;
      const percentage = (occupied / c.max_capacity) * 100;
      const status = percentage >= 90 ? "critical" : percentage >= 70 ? "warning" : "available";
      
      return {
        product: c.product,
        occupied,
        capacity: c.max_capacity,
        available: c.max_capacity - occupied,
        percentage,
        status,
      };
    });
  };

  const occupancyData = getOccupancyData();
  const totalOccupied = currentEntries?.length || 0;
  const totalCapacity = config?.reduce((sum, c) => sum + c.max_capacity, 0) || 0;

  const isOverstaying = (timeIn: string) => {
    if (!notificationSettings) return false;
    const hoursParked = (new Date().getTime() - new Date(timeIn).getTime()) / (1000 * 60 * 60);
    return hoursParked > notificationSettings.overtime_threshold_hours;
  };

  const overstayingVehicles = currentEntries?.filter(entry => isOverstaying(entry.time_in)) || [];
  const allVehicles = vehicleFilter === "all" ? currentEntries : overstayingVehicles;
  
  const totalPages = Math.ceil((allVehicles?.length || 0) / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const displayedVehicles = allVehicles?.slice(startIndex, endIndex);

  const getProductIcon = (product: string) => {
    switch (product.toLowerCase()) {
      case "lpg":
        return <Flame className="h-5 w-5 text-muted-foreground" />;
      case "propylene":
        return <Droplet className="h-5 w-5 text-muted-foreground" />;
      case "bitumen bulk":
        return <Package className="h-5 w-5 text-muted-foreground" />;
      case "atf":
        return <Plane className="h-5 w-5 text-muted-foreground" />;
      case "container":
        return <Container className="h-5 w-5 text-muted-foreground" />;
      case "chemical":
        return <Beaker className="h-5 w-5 text-muted-foreground" />;
      case "sulphur":
        return <Sparkles className="h-5 w-5 text-muted-foreground" />;
      default:
        return <Truck className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const handleMarkExit = async (entryId: string) => {
    const { error } = await supabase
      .from("parking_entries")
      .update({ time_out: new Date().toISOString() })
      .eq("id", entryId);
    
    if (error) {
      console.error("Error marking exit:", error);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Currently Parked Vehicles</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={vehicleFilter} onValueChange={(v) => setVehicleFilter(v as "all" | "overstaying")}>
            <TabsList className="mb-4">
              <TabsTrigger value="all">
                All Vehicles ({currentEntries?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="overstaying" className="text-destructive">
                Overstaying ({overstayingVehicles.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value={vehicleFilter}>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Token No.</TableHead>
                      <TableHead>Truck No.</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Time In</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayedVehicles && displayedVehicles.length > 0 ? (
                      displayedVehicles.map((entry) => {
                        const isOverstay = isOverstaying(entry.time_in);
                        return (
                          <TableRow 
                            key={entry.id}
                            className={isOverstay ? "bg-destructive/10" : ""}
                          >
                            <TableCell className="font-medium">TKN{String(entry.token_number).padStart(3, '0')}</TableCell>
                            <TableCell>{entry.truck_number}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{entry.product}</Badge>
                            </TableCell>
                            <TableCell className="text-sm">
                              {new Date(entry.time_in).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true
                              })}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="text-sm">
                                  {formatDistanceToNow(new Date(entry.time_in), { addSuffix: true })}
                                </span>
                                {isOverstay && (
                                  <Badge variant="destructive" className="text-xs">
                                    Overstay
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => handleMarkExit(entry.id)}
                              >
                                Exit
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          No vehicles found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              
              {allVehicles && allVehicles.length > itemsPerPage && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground">
                    Showing {startIndex + 1} to {Math.min(endIndex, allVehicles.length)} of {allVehicles.length} entries
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-sm">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-medium">Total Vehicles</CardTitle>
            <Truck className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-3xl font-bold">{totalOccupied}</div>
            <p className="text-sm text-muted-foreground">{totalCapacity} total slots</p>
          </CardContent>
        </Card>

        {occupancyData.map((item) => (
          <Card key={item.product} className="shadow-card hover:shadow-elevated transition-all">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base font-medium">{item.product}</CardTitle>
              {getProductIcon(item.product)}
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-3xl font-bold">
                {item.occupied} / {item.capacity}
              </div>
              <p className="text-sm text-muted-foreground">{item.available} slots available</p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${Math.min(item.percentage, 100)}%` }}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
