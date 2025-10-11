import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { FileText, FileSpreadsheet, FileDown } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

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

  const exportToPDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text("Parking Report", 14, 20);
    doc.setFontSize(11);
    doc.text(`Filter: ${productFilter}`, 14, 28);
    doc.text(`Generated: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 14, 34);

    // Currently Parked Section
    doc.setFontSize(14);
    doc.text(`Currently Parked (${activeEntries.length})`, 14, 45);
    
    const activeData = activeEntries.map((entry) => {
      const duration = new Date().getTime() - new Date(entry.time_in).getTime();
      const hours = Math.floor(duration / (1000 * 60 * 60));
      const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
      
      return [
        `#${entry.token_number}`,
        entry.truck_number,
        entry.product,
        format(new Date(entry.time_in), "dd/MM/yyyy HH:mm"),
        `${hours}h ${minutes}m`
      ];
    });

    autoTable(doc, {
      startY: 50,
      head: [["Token", "Truck Number", "Product", "Entry Time", "Duration"]],
      body: activeData.length > 0 ? activeData : [["No trucks currently parked", "", "", "", ""]],
    });

    // Recent Exits Section
    const finalY = (doc as any).lastAutoTable.finalY || 50;
    doc.setFontSize(14);
    doc.text(`Recent Exits (${completedEntries.length})`, 14, finalY + 15);

    const completedData = completedEntries.map((entry) => [
      `#${entry.token_number}`,
      entry.truck_number,
      entry.product,
      format(new Date(entry.time_in), "dd/MM HH:mm"),
      entry.time_out ? format(new Date(entry.time_out), "dd/MM HH:mm") : "-",
      formatDuration(entry.parking_duration as string)
    ]);

    autoTable(doc, {
      startY: finalY + 20,
      head: [["Token", "Truck Number", "Product", "Entry Time", "Exit Time", "Duration"]],
      body: completedData.length > 0 ? completedData : [["No exit records found", "", "", "", "", ""]],
    });

    doc.save(`parking-report-${format(new Date(), "yyyy-MM-dd")}.pdf`);
    toast.success("PDF report exported successfully");
  };

  const exportToExcel = () => {
    const wb = XLSX.utils.book_new();

    // Currently Parked Sheet
    const activeData = activeEntries.map((entry) => {
      const duration = new Date().getTime() - new Date(entry.time_in).getTime();
      const hours = Math.floor(duration / (1000 * 60 * 60));
      const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
      
      return {
        "Token": `#${entry.token_number}`,
        "Truck Number": entry.truck_number,
        "Product": entry.product,
        "Entry Time": format(new Date(entry.time_in), "dd/MM/yyyy HH:mm"),
        "Duration": `${hours}h ${minutes}m`
      };
    });

    const activeSheet = XLSX.utils.json_to_sheet(activeData);
    XLSX.utils.book_append_sheet(wb, activeSheet, "Currently Parked");

    // Recent Exits Sheet
    const completedData = completedEntries.map((entry) => ({
      "Token": `#${entry.token_number}`,
      "Truck Number": entry.truck_number,
      "Product": entry.product,
      "Entry Time": format(new Date(entry.time_in), "dd/MM/yyyy HH:mm"),
      "Exit Time": entry.time_out ? format(new Date(entry.time_out), "dd/MM/yyyy HH:mm") : "-",
      "Duration": formatDuration(entry.parking_duration as string)
    }));

    const completedSheet = XLSX.utils.json_to_sheet(completedData);
    XLSX.utils.book_append_sheet(wb, completedSheet, "Recent Exits");

    XLSX.writeFile(wb, `parking-report-${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    toast.success("Excel report exported successfully");
  };

  const exportToWord = () => {
    let htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Parking Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { color: #333; }
            h2 { color: #666; margin-top: 30px; }
            table { border-collapse: collapse; width: 100%; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
            .meta { color: #666; font-size: 14px; margin-bottom: 20px; }
          </style>
        </head>
        <body>
          <h1>Parking Report</h1>
          <div class="meta">
            <p><strong>Filter:</strong> ${productFilter}</p>
            <p><strong>Generated:</strong> ${format(new Date(), "dd/MM/yyyy HH:mm")}</p>
          </div>
          
          <h2>Currently Parked (${activeEntries.length})</h2>
          <table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Truck Number</th>
                <th>Product</th>
                <th>Entry Time</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
    `;

    if (activeEntries.length === 0) {
      htmlContent += '<tr><td colspan="5">No trucks currently parked</td></tr>';
    } else {
      activeEntries.forEach((entry) => {
        const duration = new Date().getTime() - new Date(entry.time_in).getTime();
        const hours = Math.floor(duration / (1000 * 60 * 60));
        const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
        
        htmlContent += `
          <tr>
            <td>#${entry.token_number}</td>
            <td>${entry.truck_number}</td>
            <td>${entry.product}</td>
            <td>${format(new Date(entry.time_in), "dd/MM/yyyy HH:mm")}</td>
            <td>${hours}h ${minutes}m</td>
          </tr>
        `;
      });
    }

    htmlContent += `
            </tbody>
          </table>
          
          <h2>Recent Exits (${completedEntries.length})</h2>
          <table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Truck Number</th>
                <th>Product</th>
                <th>Entry Time</th>
                <th>Exit Time</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
    `;

    if (completedEntries.length === 0) {
      htmlContent += '<tr><td colspan="6">No exit records found</td></tr>';
    } else {
      completedEntries.forEach((entry) => {
        htmlContent += `
          <tr>
            <td>#${entry.token_number}</td>
            <td>${entry.truck_number}</td>
            <td>${entry.product}</td>
            <td>${format(new Date(entry.time_in), "dd/MM/yyyy HH:mm")}</td>
            <td>${entry.time_out ? format(new Date(entry.time_out), "dd/MM/yyyy HH:mm") : "-"}</td>
            <td>${formatDuration(entry.parking_duration as string)}</td>
          </tr>
        `;
      });
    }

    htmlContent += `
            </tbody>
          </table>
        </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `parking-report-${format(new Date(), "yyyy-MM-dd")}.doc`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Word document exported successfully");
  };

  return (
    <div className="space-y-6">
      <Card className="shadow-card">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Parking Reports
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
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
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={exportToPDF}
                  className="gap-2"
                >
                  <FileDown className="h-4 w-4" />
                  PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={exportToExcel}
                  className="gap-2"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={exportToWord}
                  className="gap-2"
                >
                  <FileText className="h-4 w-4" />
                  Word
                </Button>
              </div>
            </div>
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
