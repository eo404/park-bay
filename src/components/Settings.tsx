import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Settings as SettingsIcon, Save, AlertCircle } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type ProductCategory = Database["public"]["Enums"]["product_category"];

interface ParkingConfig {
  id: string;
  product: ProductCategory;
  max_capacity: number;
}

interface NotificationSettings {
  id: string;
  overtime_threshold_hours: number;
  notification_message: string;
}

export default function Settings() {
  const queryClient = useQueryClient();
  const [isAdmin, setIsAdmin] = useState(false);

  // Check if user is admin
  useEffect(() => {
    const checkAdminRole = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();

      setIsAdmin(!!data);
    };

    checkAdminRole();
  }, []);

  // Fetch parking configurations
  const { data: parkingConfigs } = useQuery({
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

  // Fetch notification settings
  const { data: notificationSettings } = useQuery({
    queryKey: ["notification-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notification_settings")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as NotificationSettings | null;
    },
  });

  // Update parking capacity
  const updateCapacity = useMutation({
    mutationFn: async ({ id, max_capacity }: { id: string; max_capacity: number }) => {
      const { error } = await supabase
        .from("parking_config")
        .update({ max_capacity })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parking-config"] });
      queryClient.invalidateQueries({ queryKey: ["current-entries"] });
      toast.success("Parking capacity updated successfully");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to update capacity";
      toast.error(message);
    },
  });

  // Update notification settings
  const updateNotification = useMutation({
    mutationFn: async (settings: Partial<NotificationSettings>) => {
      if (!notificationSettings?.id) {
        const { error } = await supabase
          .from("notification_settings")
          .insert(settings);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("notification_settings")
          .update(settings)
          .eq("id", notificationSettings.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-settings"] });
      toast.success("Notification settings updated successfully");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to update notification settings";
      toast.error(message);
    },
  });

  const handleCapacityUpdate = (id: string, value: string) => {
    const max_capacity = parseInt(value);
    if (isNaN(max_capacity) || max_capacity < 1) {
      toast.error("Please enter a valid capacity");
      return;
    }
    updateCapacity.mutate({ id, max_capacity });
  };

  const handleNotificationUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const overtime_threshold_hours = parseInt(formData.get("overtime_threshold_hours") as string);
    const notification_message = formData.get("notification_message") as string;

    if (isNaN(overtime_threshold_hours) || overtime_threshold_hours < 1) {
      toast.error("Please enter a valid overtime threshold");
      return;
    }

    if (!notification_message.trim()) {
      toast.error("Please enter a notification message");
      return;
    }

    updateNotification.mutate({
      overtime_threshold_hours,
      notification_message,
    });
  };

  if (!isAdmin) {
    return (
      <Card className="shadow-card">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="h-5 w-5" />
            <p>Only administrators can access settings.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <SettingsIcon className="h-6 w-6 text-primary" />
        <h2 className="text-2xl font-bold">System Settings</h2>
      </div>

      {/* Parking Capacity Settings */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Parking Capacity Management</CardTitle>
          <CardDescription>
            Configure maximum parking capacity for each product category
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {parkingConfigs?.map((config) => (
            <div key={config.id} className="flex items-end gap-4">
              <div className="flex-1">
                <Label htmlFor={`capacity-${config.product}`}>
                  {config.product} Capacity
                </Label>
                <Input
                  id={`capacity-${config.product}`}
                  type="number"
                  min="1"
                  defaultValue={config.max_capacity}
                  onBlur={(e) => {
                    if (parseInt(e.target.value) !== config.max_capacity) {
                      handleCapacityUpdate(config.id, e.target.value);
                    }
                  }}
                  className="mt-1"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const input = document.getElementById(`capacity-${config.product}`) as HTMLInputElement;
                  if (input) {
                    handleCapacityUpdate(config.id, input.value);
                  }
                }}
              >
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Overtime Notification Settings */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Overtime Stay Notifications</CardTitle>
          <CardDescription>
            Configure threshold and message for overtime parking alerts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleNotificationUpdate} className="space-y-4">
            <div>
              <Label htmlFor="overtime_threshold_hours">
                Overtime Threshold (hours)
              </Label>
              <Input
                id="overtime_threshold_hours"
                name="overtime_threshold_hours"
                type="number"
                min="1"
                defaultValue={notificationSettings?.overtime_threshold_hours || 24}
                className="mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Trucks parked longer than this will trigger an overtime alert
              </p>
            </div>

            <div>
              <Label htmlFor="notification_message">
                Notification Message
              </Label>
              <Textarea
                id="notification_message"
                name="notification_message"
                defaultValue={
                  notificationSettings?.notification_message ||
                  "Truck has exceeded parking time limit"
                }
                className="mt-1"
                rows={3}
              />
              <p className="text-xs text-muted-foreground mt-1">
                This message will be displayed for overtime vehicles
              </p>
            </div>

            <Button type="submit" className="w-full">
              <Save className="h-4 w-4 mr-2" />
              Save Notification Settings
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
