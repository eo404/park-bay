import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { TruckIcon } from "lucide-react";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
type ProductCategory = Database["public"]["Enums"]["product_category"];

const PRODUCTS = [
  "LPG",
  "Propylene",
  "Bitumen Bulk",
  "ATF",
  "Container",
  "Chemical",
  "Sulphur",
];

const entrySchema = z.object({
  truck_number: z.string()
    .trim()
    .min(1, "Truck number is required")
    .max(50, "Truck number must be less than 50 characters")
    .regex(/^[A-Z0-9-]+$/i, "Truck number can only contain letters, numbers, and hyphens"),
  product: z.string().min(1, "Product is required")
});

export default function EntryForm() {
  const [truckNumber, setTruckNumber] = useState("");
  const [product, setProduct] = useState<ProductCategory | "">("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate inputs using Zod schema
    const validationResult = entrySchema.safeParse({
      truck_number: truckNumber,
      product: product,
    });

    if (!validationResult.success) {
      const errors = validationResult.error.errors;
      toast.error(errors[0].message);
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase
        .from("parking_entries")
        .insert([{
          truck_number: truckNumber.toUpperCase().trim(),
          product: product as ProductCategory,
        }])
        .select()
        .single();

      if (error) throw error;

      toast.success("Entry slip generated successfully", {
        description: `Token: ${data.token_number} | Truck: ${data.truck_number}`,
      });

      // Reset form
      setTruckNumber("");
      setProduct("");
      
      // Refetch data
      queryClient.invalidateQueries({ queryKey: ["current-entries"] });
      queryClient.invalidateQueries({ queryKey: ["parking-history"] });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      toast.error("Failed to generate entry slip", { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TruckIcon className="h-5 w-5 text-primary" />
          Truck Entry
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="truck-number">Truck Number</Label>
            <Input
              id="truck-number"
              placeholder="e.g., MH-12-AB-1234"
              value={truckNumber}
              onChange={(e) => setTruckNumber(e.target.value)}
              className="uppercase"
              maxLength={50}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product">Product Category</Label>
            <Select value={product} onValueChange={setProduct}>
              <SelectTrigger id="product">
                <SelectValue placeholder="Select product" />
              </SelectTrigger>
              <SelectContent>
                {PRODUCTS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button 
            type="submit" 
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Generating..." : "Generate Entry Slip"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
