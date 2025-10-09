import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { FileText } from "lucide-react";

const PRODUCTS = [
  "All",
  "LPG",
  "Propylene",
  "Bitumen Bulk",
  "ATF",
  "Container",
  "Chemical",
  "Sulphur",
];

export default function ReportsView() {
  const [productFilter, setProductFilter] = useState("All");

  const { data: entries } = useQuery({
    queryKey: ["parking-history", productFilter],
    queryFn: async () => {
      let query = supabase
        .from("parking_entries")
        .select("*")
        .order("time_in", { ascending: false })
        .limit(100);

      if (productFilter !== "All") {
        query = query.eq("product", productFilter as any);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const formatDuration = (duration: string | null) => {
    if (!duration) return "-";
    
    const matches = duration.match(/(\d+):(\d+):(\d+)/);
    if (!matches) return duration;
    
    const [, hours, minutes] = matches;
    return `${hours}h ${minutes}m`;
  };

  const activeEntries = entries?.filter((e) => !e.time_out) || [];
  const completedEntries = entries?.filter((e) => e.time_out) || [];

  return (
    <div className="space-y-6">
      <Card className="shadow-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Parking Reports
            </CardTitle>
            <Select value={productFilter} onValueChange={setProductFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRODUCTS.map((product) => (
                  <SelectItem key={product} value={product}>
                    {product}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <div>
              <h3 className="mb-3 font-semibold">Currently Parked ({activeEntries.length})</h3>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Token</TableHead>
                      <TableHead>Truck Number</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Entry Time</TableHead>
                      <TableHead>Duration</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeEntries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground">
                          No trucks currently parked
                        </TableCell>
                      </TableRow>
                    ) : (
                      activeEntries.map((entry) => {
                        const duration = new Date().getTime() - new Date(entry.time_in).getTime();
                        const hours = Math.floor(duration / (1000 * 60 * 60));
                        const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
                        
                        return (
                          <TableRow key={entry.id}>
                            <TableCell className="font-medium">#{entry.token_number}</TableCell>
                            <TableCell className="font-mono">{entry.truck_number}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{entry.product}</Badge>
                            </TableCell>
                            <TableCell>{format(new Date(entry.time_in), "dd/MM/yyyy HH:mm")}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {hours}h {minutes}m
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div>
              <h3 className="mb-3 font-semibold">Recent Exits ({completedEntries.length})</h3>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Token</TableHead>
                      <TableHead>Truck Number</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Entry Time</TableHead>
                      <TableHead>Exit Time</TableHead>
                      <TableHead>Duration</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {completedEntries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          No exit records found
                        </TableCell>
                      </TableRow>
                    ) : (
                      completedEntries.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell className="font-medium">#{entry.token_number}</TableCell>
                          <TableCell className="font-mono">{entry.truck_number}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{entry.product}</Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {format(new Date(entry.time_in), "dd/MM HH:mm")}
                          </TableCell>
                          <TableCell className="text-sm">
                            {entry.time_out ? format(new Date(entry.time_out), "dd/MM HH:mm") : "-"}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {formatDuration(entry.parking_duration as string)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
