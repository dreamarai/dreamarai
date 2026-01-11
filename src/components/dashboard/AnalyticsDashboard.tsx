import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { motion } from "framer-motion";
import { 
  BarChart3, 
  Clock, 
  TrendingUp, 
  Percent, 
  Video, 
  Image, 
  Users,
  Sparkles
} from "lucide-react";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface AnalyticsDashboardProps {
  dateRange?: number; // days
}

const COLORS = ["hsl(var(--primary))", "hsl(var(--secondary))", "hsl(var(--accent))", "hsl(var(--muted))"];

export const AnalyticsDashboard = ({ dateRange = 7 }: AnalyticsDashboardProps) => {
  const [selectedTab, setSelectedTab] = useState("ads");

  const { data: analyticsData, isLoading } = useQuery({
    queryKey: ["analytics-dashboard", dateRange],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const startDate = subDays(new Date(), dateRange).toISOString();

      // Fetch all analytics events for the user
      const { data: events } = await supabase
        .from("dream_analytics")
        .select("*")
        .eq("user_id", user.id)
        .gte("created_at", startDate)
        .order("created_at", { ascending: false });

      return events || [];
    },
    staleTime: 60000,
  });

  // Process ad analytics
  const adMetrics = useMemo(() => {
    if (!analyticsData) return null;

    const adStarted = analyticsData.filter(e => e.event_type === "ad_started");
    const adCompleted = analyticsData.filter(e => e.event_type === "ad_completed");
    const adSkipped = analyticsData.filter(e => e.event_type === "ad_skipped");
    const adClosedEarly = analyticsData.filter(e => e.event_type === "ad_closed_early");

    const totalAds = adStarted.length;
    const completionRate = totalAds > 0 ? (adCompleted.length / totalAds) * 100 : 0;
    const skipRate = totalAds > 0 ? (adSkipped.length / totalAds) * 100 : 0;
    const earlyCloseRate = totalAds > 0 ? (adClosedEarly.length / totalAds) * 100 : 0;

    // Calculate average watch time
    const watchTimes = adCompleted
      .map(e => (e.event_data as { watchTimeSeconds?: number })?.watchTimeSeconds)
      .filter((t): t is number => typeof t === "number");
    const avgWatchTime = watchTimes.length > 0 
      ? watchTimes.reduce((a, b) => a + b, 0) / watchTimes.length 
      : 0;

    // Break down by ad type (basic vs face insertion)
    const basicAds = adStarted.filter(e => !(e.event_data as { hasFaceInsertion?: boolean })?.hasFaceInsertion);
    const faceAds = adStarted.filter(e => (e.event_data as { hasFaceInsertion?: boolean })?.hasFaceInsertion);
    
    const basicCompleted = adCompleted.filter(e => !(e.event_data as { hasFaceInsertion?: boolean })?.hasFaceInsertion);
    const faceCompleted = adCompleted.filter(e => (e.event_data as { hasFaceInsertion?: boolean })?.hasFaceInsertion);

    return {
      totalAds,
      completionRate,
      skipRate,
      earlyCloseRate,
      avgWatchTime,
      basicAds: {
        started: basicAds.length,
        completed: basicCompleted.length,
        rate: basicAds.length > 0 ? (basicCompleted.length / basicAds.length) * 100 : 0,
      },
      faceAds: {
        started: faceAds.length,
        completed: faceCompleted.length,
        rate: faceAds.length > 0 ? (faceCompleted.length / faceAds.length) * 100 : 0,
      },
    };
  }, [analyticsData]);

  // Process generation time analytics
  const generationMetrics = useMemo(() => {
    if (!analyticsData) return null;

    const genCompleted = analyticsData.filter(e => e.event_type === "generation_completed");
    
    const basicGens = genCompleted.filter(e => !(e.event_data as { hasFace?: boolean })?.hasFace);
    const faceGens = genCompleted.filter(e => (e.event_data as { hasFace?: boolean })?.hasFace);

    const getAvgTime = (events: typeof genCompleted) => {
      const times = events
        .map(e => (e.event_data as { durationMs?: number })?.durationMs)
        .filter((t): t is number => typeof t === "number");
      return times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length / 1000 : 0;
    };

    return {
      totalGenerations: genCompleted.length,
      avgBasicTime: getAvgTime(basicGens),
      avgFaceTime: getAvgTime(faceGens),
      basicCount: basicGens.length,
      faceCount: faceGens.length,
    };
  }, [analyticsData]);

  // Process bolt-on conversion analytics
  const boltOnMetrics = useMemo(() => {
    if (!analyticsData) return null;

    const viewed = analyticsData.filter(e => e.event_type === "bolt_on_viewed");
    const purchased = analyticsData.filter(e => e.event_type === "bolt_on_purchased");

    // Group by product type
    const productViews: Record<string, number> = {};
    const productPurchases: Record<string, number> = {};

    viewed.forEach(e => {
      const product = (e.event_data as { productType?: string })?.productType || "unknown";
      productViews[product] = (productViews[product] || 0) + 1;
    });

    purchased.forEach(e => {
      const product = (e.event_data as { productType?: string })?.productType || "unknown";
      productPurchases[product] = (productPurchases[product] || 0) + 1;
    });

    const conversionData = Object.keys(productViews).map(product => ({
      product,
      views: productViews[product],
      purchases: productPurchases[product] || 0,
      rate: productViews[product] > 0 
        ? ((productPurchases[product] || 0) / productViews[product]) * 100 
        : 0,
    }));

    const totalViews = viewed.length;
    const totalPurchases = purchased.length;
    const overallRate = totalViews > 0 ? (totalPurchases / totalViews) * 100 : 0;

    return {
      totalViews,
      totalPurchases,
      overallRate,
      byProduct: conversionData,
    };
  }, [analyticsData]);

  // Daily trend data
  const dailyTrends = useMemo(() => {
    if (!analyticsData) return [];

    const days = Array.from({ length: dateRange }, (_, i) => {
      const date = subDays(new Date(), dateRange - 1 - i);
      const dayStart = startOfDay(date);
      const dayEnd = endOfDay(date);

      const dayEvents = analyticsData.filter(e => {
        const eventDate = new Date(e.created_at);
        return eventDate >= dayStart && eventDate <= dayEnd;
      });

      const adStarted = dayEvents.filter(e => e.event_type === "ad_started").length;
      const adCompleted = dayEvents.filter(e => e.event_type === "ad_completed").length;
      const generations = dayEvents.filter(e => e.event_type === "generation_completed").length;
      const purchases = dayEvents.filter(e => e.event_type === "bolt_on_purchased").length;

      return {
        date: format(date, "MMM d"),
        adRate: adStarted > 0 ? Math.round((adCompleted / adStarted) * 100) : 0,
        generations,
        purchases,
      };
    });

    return days;
  }, [analyticsData, dateRange]);

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-48 bg-card/50 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="w-full grid grid-cols-3">
          <TabsTrigger value="ads" className="flex items-center gap-2">
            <Video className="h-4 w-4" />
            <span className="hidden sm:inline">Ads</span>
          </TabsTrigger>
          <TabsTrigger value="generation" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span className="hidden sm:inline">Generation</span>
          </TabsTrigger>
          <TabsTrigger value="conversions" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            <span className="hidden sm:inline">Conversions</span>
          </TabsTrigger>
        </TabsList>

        {/* Ad Analytics Tab */}
        <TabsContent value="ads" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-3">
            <MetricCard
              icon={<Video className="h-5 w-5 text-primary" />}
              label="Total Ads Shown"
              value={adMetrics?.totalAds || 0}
            />
            <MetricCard
              icon={<Percent className="h-5 w-5 text-green-400" />}
              label="Completion Rate"
              value={`${(adMetrics?.completionRate || 0).toFixed(1)}%`}
            />
            <MetricCard
              icon={<Clock className="h-5 w-5 text-secondary" />}
              label="Avg Watch Time"
              value={`${(adMetrics?.avgWatchTime || 0).toFixed(1)}s`}
            />
            <MetricCard
              icon={<TrendingUp className="h-5 w-5 text-accent" />}
              label="Skip Rate"
              value={`${(adMetrics?.skipRate || 0).toFixed(1)}%`}
            />
          </div>

          {/* Ad type breakdown */}
          <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/50">
            <h4 className="text-sm font-medium mb-3">Completion by Ad Type</h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Basic (20s)</span>
                <div className="flex items-center gap-2">
                  <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${adMetrics?.basicAds.rate || 0}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium w-12 text-right">
                    {(adMetrics?.basicAds.rate || 0).toFixed(0)}%
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Face Insert (30s)</span>
                <div className="flex items-center gap-2">
                  <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-secondary rounded-full"
                      style={{ width: `${adMetrics?.faceAds.rate || 0}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium w-12 text-right">
                    {(adMetrics?.faceAds.rate || 0).toFixed(0)}%
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* Daily trend chart */}
          {dailyTrends.length > 0 && (
            <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/50">
              <h4 className="text-sm font-medium mb-3">Ad Completion Trend</h4>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))", 
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="adRate" 
                      name="Completion %"
                      stroke="hsl(var(--primary))" 
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--primary))" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </TabsContent>

        {/* Generation Time Tab */}
        <TabsContent value="generation" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-3">
            <MetricCard
              icon={<Image className="h-5 w-5 text-primary" />}
              label="Total Generations"
              value={generationMetrics?.totalGenerations || 0}
            />
            <MetricCard
              icon={<Clock className="h-5 w-5 text-secondary" />}
              label="Avg Basic Time"
              value={`${(generationMetrics?.avgBasicTime || 0).toFixed(1)}s`}
            />
            <MetricCard
              icon={<Users className="h-5 w-5 text-accent" />}
              label="Avg Face Time"
              value={`${(generationMetrics?.avgFaceTime || 0).toFixed(1)}s`}
            />
            <MetricCard
              icon={<Sparkles className="h-5 w-5 text-green-400" />}
              label="Face Insertions"
              value={generationMetrics?.faceCount || 0}
            />
          </div>

          <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/50">
            <h4 className="text-sm font-medium mb-3">Generation Distribution</h4>
            <div className="h-40 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: "Basic", value: generationMetrics?.basicCount || 0 },
                      { name: "Face Insert", value: generationMetrics?.faceCount || 0 },
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={60}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {[0, 1].map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Daily generations chart */}
          {dailyTrends.length > 0 && (
            <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/50">
              <h4 className="text-sm font-medium mb-3">Daily Generations</h4>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))", 
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                    <Bar dataKey="generations" name="Generations" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </TabsContent>

        {/* Conversion Tab */}
        <TabsContent value="conversions" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-3">
            <MetricCard
              icon={<BarChart3 className="h-5 w-5 text-primary" />}
              label="Bolt-on Views"
              value={boltOnMetrics?.totalViews || 0}
            />
            <MetricCard
              icon={<TrendingUp className="h-5 w-5 text-green-400" />}
              label="Purchases"
              value={boltOnMetrics?.totalPurchases || 0}
            />
            <MetricCard
              icon={<Percent className="h-5 w-5 text-secondary" />}
              label="Conversion Rate"
              value={`${(boltOnMetrics?.overallRate || 0).toFixed(1)}%`}
            />
            <MetricCard
              icon={<Sparkles className="h-5 w-5 text-accent" />}
              label="Products"
              value={boltOnMetrics?.byProduct.length || 0}
            />
          </div>

          {/* Product breakdown */}
          {boltOnMetrics && boltOnMetrics.byProduct.length > 0 && (
            <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/50">
              <h4 className="text-sm font-medium mb-3">Conversion by Product</h4>
              <div className="space-y-3">
                {boltOnMetrics.byProduct.map((product) => (
                  <div key={product.product} className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground capitalize">
                      {product.product.replace(/_/g, " ")}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {product.purchases}/{product.views}
                      </span>
                      <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-green-500 rounded-full"
                          style={{ width: `${Math.min(product.rate, 100)}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium w-12 text-right">
                        {product.rate.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Daily purchases chart */}
          {dailyTrends.length > 0 && (
            <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/50">
              <h4 className="text-sm font-medium mb-3">Daily Purchases</h4>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))", 
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                    <Bar dataKey="purchases" name="Purchases" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

// Metric card component
const MetricCard = ({ 
  icon, 
  label, 
  value 
}: { 
  icon: React.ReactNode; 
  label: string; 
  value: string | number;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
  >
    <Card className="p-3 bg-card/60 backdrop-blur-sm border-border/50">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="text-xl font-bold">{value}</p>
    </Card>
  </motion.div>
);
