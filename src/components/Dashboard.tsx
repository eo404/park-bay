import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Truck, AlertCircle } from "lucide-react";

interface ParkingConfig {
  product: string;
  max_capacity: number;
}

interface ParkingEntry {
  product: string;
}

export default function Dashboard() {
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
        .select("product")
        .is("time_out", null);
      if (error) throw error;
      return data as ParkingEntry[];
    },
    refetchInterval: 5000,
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case "critical":
        return "bg-destructive text-destructive-foreground";
      case "warning":
        return "bg-warning text-warning-foreground";
      default:
        return "bg-success text-success-foreground";
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Capacity</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCapacity}</div>
            <p className="text-xs text-muted-foreground">parking slots</p>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Currently Parked</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{totalOccupied}</div>
            <p className="text-xs text-muted-foreground">trucks inside</p>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{totalCapacity - totalOccupied}</div>
            <p className="text-xs text-muted-foreground">slots free</p>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Occupancy Rate</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0}%
            </div>
            <p className="text-xs text-muted-foreground">overall usage</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {occupancyData.map((item) => (
          <Card key={item.product} className="shadow-card hover:shadow-elevated transition-all">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">{item.product}</CardTitle>
                <Badge variant="outline" className={getStatusColor(item.status)}>
                  {item.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Occupied:</span>
                <span className="font-semibold">{item.occupied}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Available:</span>
                <span className="font-semibold text-success">{item.available}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Capacity:</span>
                <span className="font-semibold">{item.capacity}</span>
              </div>
              
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Utilization</span>
                  <span>{Math.round(item.percentage)}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full transition-all ${
                      item.status === "critical"
                        ? "bg-destructive"
                        : item.status === "warning"
                        ? "bg-warning"
                        : "bg-primary"
                    }`}
                    style={{ width: `${Math.min(item.percentage, 100)}%` }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
