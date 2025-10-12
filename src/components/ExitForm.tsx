import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { format } from "date-fns";

export default function ExitForm() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEntry, setSelectedEntry] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();

  const { data: activeEntries } = useQuery({
    queryKey: ["active-entries", searchTerm],
    queryFn: async () => {
      let query = supabase
        .from("parking_entries")
        .select("*")
        .is("time_out", null)
        .order("time_in", { ascending: false });

      if (searchTerm) {
        query = query.or(`truck_number.ilike.%${searchTerm}%,token_number.eq.${searchTerm}`);
      }

      const { data, error } = await query.limit(10);
      if (error) throw error;
      return data;
    },
  });

  const handleExit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedEntry) {
      toast.error("Please select a truck");
      return;
    }

    setIsSubmitting(true);

    try {
      const entry = activeEntries?.find((e) => e.id === selectedEntry);
      if (!entry) throw new Error("Entry not found");

      const { error } = await supabase
        .from("parking_entries")
        .update({ time_out: new Date().toISOString() })
        .eq("id", selectedEntry);

      if (error) throw error;

      toast.success("Exit slip generated successfully", {
        description: `Token: ${entry.token_number} | Truck: ${entry.truck_number}`,
      });

      setSearchTerm("");
      setSelectedEntry("");
      queryClient.invalidateQueries({ queryKey: ["current-entries"] });
      queryClient.invalidateQueries({ queryKey: ["active-entries"] });
      queryClient.invalidateQueries({ queryKey: ["parking-history"] });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      toast.error("Failed to generate exit slip", { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LogOut className="h-5 w-5 text-primary" />
          Truck Exit
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleExit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="search">Search by Truck Number or Token</Label>
            <Input
              id="search"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="truck">Select Truck</Label>
            <Select value={selectedEntry} onValueChange={setSelectedEntry}>
              <SelectTrigger id="truck">
                <SelectValue placeholder="Select truck" />
              </SelectTrigger>
              <SelectContent>
                {activeEntries?.map((entry) => (
                  <SelectItem key={entry.id} value={entry.id}>
                    #{entry.token_number} - {entry.truck_number} - {entry.product} 
                    {" "}(In: {format(new Date(entry.time_in), "HH:mm")})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={isSubmitting || !selectedEntry}
          >
            {isSubmitting ? "Processing..." : "Generate Exit Slip"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
