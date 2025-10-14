import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear } from "date-fns";
import { FileText, FileSpreadsheet, FileDown, CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
// CSV export replaces xlsx to avoid known vulnerabilities
import { cn } from "@/lib/utils";

const PRODUCTS = [
  "Select product",
  "All",
  "LPG",
  "Propylene",
  "Bitumen Bulk",
  "ATF",
  "Container",
  "Chemical",
  "Sulphur",
];

const YEARS = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i);
const MONTHS = [
  { value: 0, label: "January" },
  { value: 1, label: "February" },
  { value: 2, label: "March" },
  { value: 3, label: "April" },
  { value: 4, label: "May" },
  { value: 5, label: "June" },
  { value: 6, label: "July" },
  { value: 7, label: "August" },
  { value: 8, label: "September" },
  { value: 9, label: "October" },
  { value: 10, label: "November" },
  { value: 11, label: "December" },
];

export default function ReportsView() {
  const [productFilter, setProductFilter] = useState("Select product");
  const [dateFrom, setDateFrom] = useState<Date>();
  const [dateTo, setDateTo] = useState<Date>();
  const [filterType, setFilterType] = useState<"all" | "day" | "month" | "year">("all");
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportType, setExportType] = useState<"parked" | "exited">("parked");
  const [exportFormat, setExportFormat] = useState<"pdf" | "csv" | "word">("pdf");
  const [parkedPage, setParkedPage] = useState(1);
  const [exitedPage, setExitedPage] = useState(1);
  const itemsPerPage = 10;

  const { data: entries } = useQuery({
    queryKey: ["parking-history", productFilter, dateFrom, dateTo, filterType],
    queryFn: async () => {
      let query = supabase
        .from("parking_entries")
        .select("*")
        .order("time_in", { ascending: false });

      if (productFilter !== "Select product") {
        query = query.eq(
          "product",
          productFilter as unknown as import("@/integrations/supabase/types").Database["public"]["Enums"]["product_category"]
        );
      }

      // Apply date filters
      if (filterType === "day" && dateFrom) {
        const startOfDay = new Date(dateFrom);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(dateFrom);
        endOfDay.setHours(23, 59, 59, 999);
        query = query.gte("time_in", startOfDay.toISOString()).lte("time_in", endOfDay.toISOString());
      } else if (filterType === "month") {
        const start = new Date(selectedYear, selectedMonth, 1);
        const end = endOfMonth(start);
        query = query.gte("time_in", start.toISOString()).lte("time_in", end.toISOString());
      } else if (filterType === "year") {
        const start = new Date(selectedYear, 0, 1);
        const end = new Date(selectedYear, 11, 31, 23, 59, 59, 999);
        query = query.gte("time_in", start.toISOString()).lte("time_in", end.toISOString());
      } else if (dateFrom && dateTo) {
        query = query.gte("time_in", dateFrom.toISOString()).lte("time_in", dateTo.toISOString());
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

  // Pagination for parked vehicles
  const parkedTotalPages = Math.ceil(activeEntries.length / itemsPerPage);
  const parkedStartIndex = (parkedPage - 1) * itemsPerPage;
  const parkedEndIndex = parkedStartIndex + itemsPerPage;
  const displayedParkedEntries = activeEntries.slice(parkedStartIndex, parkedEndIndex);

  // Pagination for exited vehicles
  const exitedTotalPages = Math.ceil(completedEntries.length / itemsPerPage);
  const exitedStartIndex = (exitedPage - 1) * itemsPerPage;
  const exitedEndIndex = exitedStartIndex + itemsPerPage;
  const displayedExitedEntries = completedEntries.slice(exitedStartIndex, exitedEndIndex);

  const exportToPDF = (type: "parked" | "exited") => {
    const doc = new jsPDF();
    
    doc.setFontSize(20);
    doc.text("Truck Parking Management System", 14, 20);
    doc.setFontSize(11);
    doc.text(`Report Type: ${type === "parked" ? "Currently Parked" : "Exited Vehicles"}`, 14, 28);
    doc.text(`Filter: ${productFilter}`, 14, 34);
    doc.text(`Generated: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 14, 40);

    if (type === "parked") {
      const activeData = activeEntries.map((entry) => {
        const duration = new Date().getTime() - new Date(entry.time_in).getTime();
        const hours = Math.floor(duration / (1000 * 60 * 60));
        const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
        
        return [
          `#${entry.token_number}`,
          entry.truck_number,
          entry.product,
          format(new Date(entry.time_in), "dd/MM/yyyy HH:mm"),
          "-",
          format(new Date(entry.time_in), "dd-MM-yy"),
          `${hours}h ${minutes}m`
        ];
      });

      autoTable(doc, {
        startY: 48,
        head: [["Token", "Truck Number", "Product", "Entry Time", "Exit Time", "Date", "Duration"]],
        body: activeData.length > 0 ? activeData : [["No trucks currently parked", "", "", "", "", "", ""]],
      });
    } else {
      const completedData = completedEntries.map((entry) => [
        `#${entry.token_number}`,
        entry.truck_number,
        entry.product,
        format(new Date(entry.time_in), "dd/MM/yyyy HH:mm"),
        entry.time_out ? format(new Date(entry.time_out), "dd/MM/yyyy HH:mm") : "-",
        format(new Date(entry.time_in), "dd-MM-yy"),
        formatDuration(entry.parking_duration as string)
      ]);

      autoTable(doc, {
        startY: 48,
        head: [["Token", "Truck Number", "Product", "Entry Time", "Exit Time", "Date", "Duration"]],
        body: completedData.length > 0 ? completedData : [["No exit records found", "", "", "", "", "", ""]],
      });
    }

    doc.save(`${type}-vehicles-${format(new Date(), "yyyy-MM-dd")}.pdf`);
    toast.success("PDF report exported successfully");
  };

  const exportToCSV = (type: "parked" | "exited") => {
    const headers = [
      "Token",
      "Truck Number",
      "Product",
      "Entry Time",
      "Exit Time",
      "Date",
      "Duration",
    ];

    const rows = (type === "parked" ? activeEntries : completedEntries).map((entry) => {
      if (type === "parked") {
        const duration = new Date().getTime() - new Date(entry.time_in).getTime();
        const hours = Math.floor(duration / (1000 * 60 * 60));
        const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
        return [
          `#${entry.token_number}`,
          entry.truck_number,
          entry.product,
          format(new Date(entry.time_in), "dd/MM/yyyy HH:mm"),
          "-",
          format(new Date(entry.time_in), "dd-MM-yy"),
          `${hours}h ${minutes}m`,
        ];
      }
      return [
        `#${entry.token_number}`,
        entry.truck_number,
        entry.product,
        format(new Date(entry.time_in), "dd/MM/yyyy HH:mm"),
        entry.time_out ? format(new Date(entry.time_out), "dd/MM/yyyy HH:mm") : "-",
        format(new Date(entry.time_in), "dd-MM-yy"),
        formatDuration(entry.parking_duration as string),
      ];
    });

    const escapeCell = (cell: unknown) => {
      const s = String(cell ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}` + '"' : s;
    };

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCell).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${type}-vehicles-${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("CSV report exported successfully");
  };

  const exportToWord = (type: "parked" | "exited") => {
    const data = type === "parked" ? activeEntries : completedEntries;
    
    let htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>${type === "parked" ? "Currently Parked" : "Exited Vehicles"} Report</title>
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
          <h1>Truck Parking Management System</h1>
          <div class="meta">
            <p><strong>Report Type:</strong> ${type === "parked" ? "Currently Parked" : "Exited Vehicles"}</p>
            <p><strong>Filter:</strong> ${productFilter}</p>
            <p><strong>Generated:</strong> ${format(new Date(), "dd/MM/yyyy HH:mm")}</p>
          </div>
          
          <h2>${type === "parked" ? "Currently Parked" : "Exited Vehicles"} (${data.length})</h2>
          <table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Truck Number</th>
                <th>Product</th>
                <th>Entry Time</th>
                <th>Exit Time</th>
                <th>Date</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
    `;

    if (data.length === 0) {
      htmlContent += '<tr><td colspan="7">No records found</td></tr>';
    } else {
      data.forEach((entry) => {
        const duration = type === "parked" 
          ? new Date().getTime() - new Date(entry.time_in).getTime()
          : 0;
        const hours = Math.floor(duration / (1000 * 60 * 60));
        const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
        
        htmlContent += `
          <tr>
            <td>#${entry.token_number}</td>
            <td>${entry.truck_number}</td>
            <td>${entry.product}</td>
            <td>${format(new Date(entry.time_in), "dd/MM/yyyy HH:mm")}</td>
            <td>${entry.time_out ? format(new Date(entry.time_out), "dd/MM/yyyy HH:mm") : "-"}</td>
            <td>${format(new Date(entry.time_in), "dd-MM-yy")}</td>
            <td>${type === "parked" ? `${hours}h ${minutes}m` : formatDuration(entry.parking_duration as string)}</td>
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
    link.download = `${type}-vehicles-${format(new Date(), "yyyy-MM-dd")}.doc`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Word document exported successfully");
  };

  const handleExport = () => {
    if (exportFormat === "pdf") {
      exportToPDF(exportType);
    } else if (exportFormat === "csv") {
      exportToCSV(exportType);
    } else {
      exportToWord(exportType);
    }
    setExportDialogOpen(false);
  };

  return (
    <div className="space-y-6">
      <Card className="shadow-card">
        <CardHeader>
          <div className="flex flex-col gap-4">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Parking Reports
            </CardTitle>
            
            {/* Filters Row */}
            <div className="flex flex-wrap items-center gap-3">
              <Select value={productFilter} onValueChange={setProductFilter}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCTS.map((product) => (
                    <SelectItem key={product} value={product}>
                      {product}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterType} onValueChange={(val: "all" | "day" | "month" | "year") => setFilterType(val)}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Filter Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="day">By Day</SelectItem>
                  <SelectItem value="month">By Month</SelectItem>
                  <SelectItem value="year">By Year</SelectItem>
                </SelectContent>
              </Select>

              {filterType === "day" && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-[200px] justify-start text-left font-normal",
                        !dateFrom && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {dateFrom ? format(dateFrom, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={dateFrom}
                      onSelect={setDateFrom}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              )}

              {filterType === "month" && (
                <>
                  <Select value={selectedMonth.toString()} onValueChange={(val) => setSelectedMonth(parseInt(val))}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="Select month" />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map((month) => (
                        <SelectItem key={month.value} value={month.value.toString()}>
                          {month.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={selectedYear.toString()} onValueChange={(val) => setSelectedYear(parseInt(val))}>
                    <SelectTrigger className="w-[120px]">
                      <SelectValue placeholder="Select year" />
                    </SelectTrigger>
                    <SelectContent>
                      {YEARS.map((year) => (
                        <SelectItem key={year} value={year.toString()}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}

              {filterType === "year" && (
                <Select value={selectedYear.toString()} onValueChange={(val) => setSelectedYear(parseInt(val))}>
                  <SelectTrigger className="w-[120px]">
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {YEARS.map((year) => (
                      <SelectItem key={year} value={year.toString()}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {filterType === "all" && dateFrom && (
                <>
                  <span className="text-sm text-muted-foreground">to</span>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-[200px] justify-start text-left font-normal",
                          !dateTo && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dateTo ? format(dateTo, "PPP") : <span>Pick end date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={dateTo}
                        onSelect={setDateTo}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </>
              )}

              <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="default" className="gap-2 ml-auto">
                    <FileDown className="h-4 w-4" />
                    Export
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Export Report</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">What to export:</label>
                      <Select value={exportType} onValueChange={(val: "parked" | "exited") => setExportType(val)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="parked">Currently Parked ({activeEntries.length})</SelectItem>
                          <SelectItem value="exited">Exited Vehicles ({completedEntries.length})</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Format:</label>
                      <Select value={exportFormat} onValueChange={(val: "pdf" | "csv" | "word") => setExportFormat(val)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pdf">
                            <div className="flex items-center gap-2">
                              <FileDown className="h-4 w-4" />
                              PDF
                            </div>
                          </SelectItem>
                          <SelectItem value="csv">
                            <div className="flex items-center gap-2">
                              <FileSpreadsheet className="h-4 w-4" />
                              CSV
                            </div>
                          </SelectItem>
                          <SelectItem value="word">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4" />
                              Word
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={handleExport} className="w-full">
                      Export Report
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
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
                      displayedParkedEntries.map((entry) => {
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
              
              {activeEntries.length > itemsPerPage && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground">
                    Showing {parkedStartIndex + 1} to {Math.min(parkedEndIndex, activeEntries.length)} of {activeEntries.length} entries
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setParkedPage(p => Math.max(1, p - 1))}
                      disabled={parkedPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-sm">
                      Page {parkedPage} of {parkedTotalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setParkedPage(p => Math.min(parkedTotalPages, p + 1))}
                      disabled={parkedPage === parkedTotalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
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
                      displayedExitedEntries.map((entry) => (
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
              
              {completedEntries.length > itemsPerPage && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground">
                    Showing {exitedStartIndex + 1} to {Math.min(exitedEndIndex, completedEntries.length)} of {completedEntries.length} entries
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setExitedPage(p => Math.max(1, p - 1))}
                      disabled={exitedPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-sm">
                      Page {exitedPage} of {exitedTotalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setExitedPage(p => Math.min(exitedTotalPages, p + 1))}
                      disabled={exitedPage === exitedTotalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
