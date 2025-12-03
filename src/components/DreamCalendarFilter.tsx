import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar, X } from "lucide-react";
import { startOfDay, startOfWeek, startOfMonth, subDays, endOfDay, endOfWeek, endOfMonth } from "date-fns";

export interface DateFilter {
  startDate: Date | null;
  endDate: Date | null;
  preset: string | null;
}

interface DreamCalendarFilterProps {
  filter: DateFilter;
  onChange: (filter: DateFilter) => void;
  isActive: boolean;
}

const QUICK_PRESETS = [
  { value: "today", label: "Today" },
  { value: "this-week", label: "This Week" },
  { value: "this-month", label: "This Month" },
  { value: "last-30-days", label: "Last 30 Days" },
];

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const getYearOptions = () => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let i = currentYear; i >= currentYear - 10; i--) {
    years.push(i);
  }
  return years;
};

const getDateRangeFromPreset = (preset: string): { start: Date; end: Date } => {
  const now = new Date();
  switch (preset) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now) };
    case "this-week":
      return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
    case "this-month":
      return { start: startOfMonth(now), end: endOfMonth(now) };
    case "last-30-days":
      return { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
    default:
      return { start: startOfDay(now), end: endOfDay(now) };
  }
};

export const getDateRangeFromMonthYear = (month: number, year: number): { start: Date; end: Date } => {
  const start = new Date(year, month, 1);
  const end = endOfMonth(start);
  return { start, end };
};

export const DreamCalendarFilter = ({ filter, onChange, isActive }: DreamCalendarFilterProps) => {
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("");

  const handlePresetClick = (preset: string) => {
    const { start, end } = getDateRangeFromPreset(preset);
    setSelectedMonth("");
    setSelectedYear("");
    onChange({ startDate: start, endDate: end, preset });
  };

  const handleMonthYearChange = (month: string, year: string) => {
    if (month && year) {
      const { start, end } = getDateRangeFromMonthYear(parseInt(month), parseInt(year));
      onChange({ startDate: start, endDate: end, preset: `${MONTHS[parseInt(month)]} ${year}` });
    }
  };

  const handleMonthChange = (month: string) => {
    setSelectedMonth(month);
    if (selectedYear) {
      handleMonthYearChange(month, selectedYear);
    }
  };

  const handleYearChange = (year: string) => {
    setSelectedYear(year);
    if (selectedMonth) {
      handleMonthYearChange(selectedMonth, year);
    }
  };

  const clearFilter = () => {
    setSelectedMonth("");
    setSelectedYear("");
    onChange({ startDate: null, endDate: null, preset: null });
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="relative w-full sm:w-auto h-9">
          <Calendar className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">
            {isActive && filter.preset ? filter.preset : "Calendar"}
          </span>
          {isActive && (
            <span className="absolute -top-1 -right-1 h-2 w-2 bg-primary rounded-full" />
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-auto max-h-[70vh]">
        <SheetHeader className="flex flex-row items-center justify-between">
          <SheetTitle>Filter by Date</SheetTitle>
          {isActive && (
            <Button variant="ghost" size="sm" onClick={clearFilter}>
              <X className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
        </SheetHeader>
        
        <div className="space-y-6 py-4">
          {/* Quick Presets */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Quick Select</Label>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_PRESETS.map(preset => (
                <Button
                  key={preset.value}
                  variant={filter.preset === preset.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => handlePresetClick(preset.value)}
                  className="w-full"
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Month/Year Picker */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Or Select Month & Year</Label>
            <div className="flex gap-2">
              <Select value={selectedMonth} onValueChange={handleMonthChange}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((month, index) => (
                    <SelectItem key={month} value={index.toString()}>
                      {month}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedYear} onValueChange={handleYearChange}>
                <SelectTrigger className="w-[100px]">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  {getYearOptions().map(year => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
