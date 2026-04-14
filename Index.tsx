import { useMemo, useState } from "react";
import nfhsRaw from "@/data/nfhs5.json";
import { KPICard } from "@/components/dashboard/KPICard";
import { StateComparisonChart } from "@/components/dashboard/StateComparisonChart";
import { UrbanRuralRadar } from "@/components/dashboard/UrbanRuralRadar";
import { CorrelationScatter } from "@/components/dashboard/CorrelationScatter";
import { DistributionDonut } from "@/components/dashboard/DistributionDonut";
import { IndiaMap } from "@/components/dashboard/IndiaMap";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StateSearch } from "@/components/dashboard/StateSearch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Heart, Baby, GraduationCap, Droplets, Activity } from "lucide-react";

type NfhsEntry = Record<string, string | number | null>;
const nfhs = nfhsRaw as { data: NfhsEntry[]; categories: Record<string, string[]>; labels: Record<string, string> };

const ALL_INDICATORS = Object.keys(nfhs.labels).filter(k => k !== "state" && k !== "area");

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  "Demographics": <Users className="h-4 w-4" />,
  "Education & Digital": <GraduationCap className="h-4 w-4" />,
  "Infrastructure": <Activity className="h-4 w-4" />,
  "Marriage & Fertility": <Heart className="h-4 w-4" />,
  "Mortality": <Heart className="h-4 w-4" />,
  "Maternal & Child Health": <Baby className="h-4 w-4" />,
  "Nutrition": <Droplets className="h-4 w-4" />,
  "Anaemia": <Droplets className="h-4 w-4" />,
};

const Index = () => {
  const [category, setCategory] = useState("Demographics");
  const [selectedIndicator, setSelectedIndicator] = useState<string>(nfhs.categories["Demographics"][0]);
  const [selectedState, setSelectedState] = useState("India");
  const [scatterX, setScatterX] = useState("women_literacy");
  const [scatterY, setScatterY] = useState("infant_mortality");

  const states = useMemo(() => {
    const s = new Set<string>();
    nfhs.data.forEach((d) => s.add(d.state as string));
    return Array.from(s);
  }, []);

  const indicatorsForCategory = nfhs.categories[category] ?? [];

  // KPIs now reflect selected state
  const selectedTotal = useMemo(
    () => nfhs.data.find(d => d.state === selectedState && d.area === "Total"),
    [selectedState]
  );

  const stateChartData = useMemo(() => {
    const stateMap = new Map<string, { urban: number | null; rural: number | null; total: number | null }>();
    nfhs.data.forEach((d) => {
      const state = d.state as string;
      if (state === "India") return;
      const val = d[selectedIndicator] as number | null;
      const existing = stateMap.get(state) ?? { urban: null, rural: null, total: null };
      if (d.area === "Urban") existing.urban = val;
      else if (d.area === "Rural") existing.rural = val;
      else existing.total = val;
      stateMap.set(state, existing);
    });
    return Array.from(stateMap, ([state, v]) => ({ state, ...v }));
  }, [selectedIndicator]);

  // Map data: indicator value per state (Total only)
  const mapDataForIndicator = useMemo(() => {
    const m: Record<string, number | null> = {};
    nfhs.data.forEach(d => {
      if (d.area === "Total" && d.state !== "India") {
        m[d.state as string] = d[selectedIndicator] as number | null;
      }
    });
    return m;
  }, [selectedIndicator]);

  const scatterData = useMemo(() => {
    return nfhs.data
      .filter(d => d.area === "Total" && d.state !== "India")
      .map(d => ({
        state: d.state as string,
        x: d[scatterX] as number,
        y: d[scatterY] as number,
      }))
      .filter(d => d.x != null && d.y != null);
  }, [scatterX, scatterY]);

  const radarData = useMemo(() => {
    const radarIndicators = ["women_literacy", "electricity", "sanitation", "institutional_births", "fully_vaccinated", "birth_registration"];
    const urban = nfhs.data.find(d => d.state === selectedState && d.area === "Urban");
    const rural = nfhs.data.find(d => d.state === selectedState && d.area === "Rural");
    return radarIndicators
      .filter(k => nfhs.labels[k])
      .map(k => ({
        indicator: (nfhs.labels[k] ?? k).replace(/ \(%\)$/, "").slice(0, 20),
        urban: (urban?.[k] as number) ?? 0,
        rural: (rural?.[k] as number) ?? 0,
      }));
  }, [selectedState]);

  const donutData = useMemo(() => {
    if (!selectedTotal) return [];
    const stunting = (selectedTotal.stunting as number) ?? 0;
    const wasting = (selectedTotal.wasting as number) ?? 0;
    const underweight = (selectedTotal.underweight as number) ?? 0;
    const normal = Math.max(0, 100 - stunting - wasting);
    return [
      { name: "Stunting", value: stunting },
      { name: "Wasting", value: wasting },
      { name: "Underweight", value: underweight },
      { name: "Normal", value: normal },
    ];
  }, [selectedTotal]);

  const kpis = [
    { title: "Sex Ratio", value: selectedTotal?.sex_ratio ?? "—", icon: <Users className="h-5 w-5" />, subtitle: "Per 1000 males" },
    { title: "Infant Mortality", value: selectedTotal?.infant_mortality ?? "—", icon: <Heart className="h-5 w-5" />, subtitle: "Per 1000 live births", trend: "down" as const },
    { title: "Fully Vaccinated", value: `${selectedTotal?.fully_vaccinated ?? "—"}%`, icon: <Baby className="h-5 w-5" />, subtitle: "Children 12-23 months", trend: "up" as const },
    { title: "Women Literacy", value: `${selectedTotal?.women_literacy ?? "—"}%`, icon: <GraduationCap className="h-5 w-5" />, subtitle: "Age 15-49 years", trend: "up" as const },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card px-6 py-4">
        <div className="mx-auto max-w-7xl flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground">NFHS-5 Health Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              National Family Health Survey (2019-21) · <span className="font-medium text-primary">{selectedState}</span>
            </p>
          </div>
          <StateSearch states={states} value={selectedState} onValueChange={setSelectedState} />
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-6">
        {/* KPI Cards — now reflect selected state */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <KPICard key={kpi.title} {...kpi} />
          ))}
        </div>

        {/* Category Tabs */}
        <Tabs value={category} onValueChange={(v) => { setCategory(v); setSelectedIndicator(nfhs.categories[v]?.[0] ?? ""); }}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="h-auto flex-wrap">
              {Object.keys(nfhs.categories).map((cat) => (
                <TabsTrigger key={cat} value={cat} className="gap-1.5 text-xs">
                  {CATEGORY_ICONS[cat]}
                  {cat}
                </TabsTrigger>
              ))}
            </TabsList>
            <Select value={selectedIndicator} onValueChange={setSelectedIndicator}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Select indicator" />
              </SelectTrigger>
              <SelectContent>
                {indicatorsForCategory.map((ind) => (
                  <SelectItem key={ind} value={ind}>{nfhs.labels[ind] ?? ind}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {Object.keys(nfhs.categories).map((cat) => (
            <TabsContent key={cat} value={cat} className="space-y-6">
              {/* Map + Bar Chart */}
              <div className="grid gap-6 lg:grid-cols-2">
                <IndiaMap
                  dataMap={mapDataForIndicator}
                  label={nfhs.labels[selectedIndicator] ?? selectedIndicator}
                  onStateClick={setSelectedState}
                  selectedState={selectedState}
                />
                <StateComparisonChart
                  data={stateChartData}
                  indicator={selectedIndicator}
                  label={nfhs.labels[selectedIndicator] ?? selectedIndicator}
                />
              </div>

              {/* Radar + Donut */}
              <div className="grid gap-6 lg:grid-cols-2">
                <UrbanRuralRadar data={radarData} state={selectedState} />
                <DistributionDonut
                  data={donutData}
                  title={`Nutrition Status — ${selectedState}`}
                  subtitle="Under-5 children nutritional indicators"
                />
              </div>

              {/* Scatter Plot */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">X-Axis Indicator</label>
                    <Select value={scatterX} onValueChange={setScatterX}>
                      <SelectTrigger className="w-56">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ALL_INDICATORS.map((ind) => (
                          <SelectItem key={ind} value={ind}>{nfhs.labels[ind] ?? ind}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Y-Axis Indicator</label>
                    <Select value={scatterY} onValueChange={setScatterY}>
                      <SelectTrigger className="w-56">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ALL_INDICATORS.map((ind) => (
                          <SelectItem key={ind} value={ind}>{nfhs.labels[ind] ?? ind}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <CorrelationScatter
                  data={scatterData}
                  xLabel={nfhs.labels[scatterX] ?? scatterX}
                  yLabel={nfhs.labels[scatterY] ?? scatterY}
                />
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
