import { useState, useEffect, useMemo } from "react";
import { useAccount, useWalletClient } from "wagmi";
import { Activity, TrendingUp, Calendar, BarChart3, Heart, Footprints, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";
import { uploadToIrys } from "@/config/irys";
import HealthMeter from "@/components/HealthMeter";
import {
  requestMotionPermission,
  requestLocationPermission,
  hasMotionPermission,
  hasLocationPermission,
  startMotionTracking,
  startLocationTracking,
  calculateHealthMetrics,
  calculateHealthScore,
  type MotionData,
  type HealthMetrics,
} from "@/utils/healthTracking";

interface HealthEntry {
  id: string;
  metric: string;
  value: number;
  date: string;
  irysId?: string; // Irys transaction ID
  irysUrl?: string; // Gateway URL
}

export default function Tracker() {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { toast } = useToast();
  const [metric, setMetric] = useState("");
  const [value, setValue] = useState("");
  const [entries, setEntries] = useState<HealthEntry[]>([]);
  const [logging, setLogging] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState({
    motion: false,
    location: false,
  });
  const [currentMetrics, setCurrentMetrics] = useState<HealthMetrics | null>(null);
  const [motionData, setMotionData] = useState<MotionData | null>(null);

  // Load entries from localStorage when address changes
  useEffect(() => {
    if (address) {
      const saved = localStorage.getItem(`health-nexus-tracker-${address}`);
      if (saved) {
        setEntries(JSON.parse(saved));
      } else {
        setEntries([]);
      }
    }
  }, [address]);

  // Request permissions on mount
  useEffect(() => {
    const checkPermissions = async () => {
      setPermissionsGranted({
        motion: hasMotionPermission(),
        location: hasLocationPermission(),
      });
    };
    checkPermissions();
  }, []);

  // Start tracking when permissions are granted
  useEffect(() => {
    let stopMotion: (() => void) | null = null;
    let stopLocation: (() => void) | null = null;

    if (permissionsGranted.motion) {
      stopMotion = startMotionTracking((data) => {
        setMotionData(data);
      });
    }

    if (permissionsGranted.location) {
      stopLocation = startLocationTracking((data) => {
        // Location data received
      });
    }

    return () => {
      if (stopMotion) stopMotion();
      if (stopLocation) stopLocation();
    };
  }, [permissionsGranted]);

  // Update health metrics periodically
  useEffect(() => {
    if (permissionsGranted.motion || permissionsGranted.location) {
      const interval = setInterval(() => {
        const metrics = calculateHealthMetrics(60);
        setCurrentMetrics(metrics);
      }, 5000); // Update every 5 seconds

      return () => clearInterval(interval);
    }
  }, [permissionsGranted]);

  // Handle permission requests
  const handleRequestPermissions = async () => {
    const motionGranted = await requestMotionPermission();
    const locationGranted = await requestLocationPermission();

    setPermissionsGranted({
      motion: motionGranted,
      location: locationGranted,
    });

    if (motionGranted && locationGranted) {
      toast({
        title: "Permissions Granted",
        description: "Motion and location tracking enabled for health monitoring.",
      });
    } else if (!motionGranted && !locationGranted) {
      toast({
        title: "Permissions Denied",
        description: "Cannot track health data without motion and location permissions.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "Partial Permissions",
        description: "Some permissions granted. Full tracking requires both motion and location access.",
      });
    }
  };

  // Save entries to localStorage whenever they change
  useEffect(() => {
    if (address) {
      localStorage.setItem(`health-nexus-tracker-${address}`, JSON.stringify(entries));
    }
  }, [entries, address]);

  const handleLogEntry = async () => {
    if (!metric || !value) {
      toast({
        title: "Missing Information",
        description: "Please select a metric and enter a value.",
        variant: "destructive",
      });
      return;
    }

    const numValue = parseFloat(value);
    if (isNaN(numValue)) {
      toast({
        title: "Invalid Value",
        description: "Please enter a valid number.",
        variant: "destructive",
      });
      return;
    }

    if (!address) {
      toast({
        title: "Not Signed In",
        description: "Please sign in with your wallet to log entries.",
        variant: "destructive",
      });
      return;
    }

    if (!walletClient) {
      toast({
        title: "Wallet Not Ready",
        description: "Please ensure your wallet is connected.",
        variant: "destructive",
      });
      return;
    }

    setLogging(true);
    try {
      // Create health entry data
      const entryData = {
        metric,
        value: numValue,
        date: new Date().toISOString(),
        address,
      };

      // Upload to Irys datachain
      const tags = [
        { name: "Content-Type", value: "application/json" },
        { name: "App-Name", value: "HealthNexus" },
        { name: "Data-Type", value: "HealthEntry" },
        { name: "Metric", value: metric },
        { name: "Value", value: numValue.toString() },
        { name: "Upload-Date", value: new Date().toISOString() },
        { name: "Owner", value: address },
      ];

      const result = await uploadToIrys(walletClient, JSON.stringify(entryData), tags);

      const newEntry: HealthEntry = {
        id: result.id,
        metric,
        value: numValue,
        date: new Date().toLocaleString(),
        irysId: result.id,
        irysUrl: result.url,
      };

      setEntries([newEntry, ...entries]);
      setValue("");
      
      toast({
        title: "Entry Logged to Irys",
        description: "Your health data has been stored on the datachain.",
      });
    } catch (error) {
      console.error("Log entry error:", error);
      toast({
        title: "Failed to Log Entry",
        description: error instanceof Error ? error.message : "Failed to upload to Irys. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLogging(false);
    }
  };

  const handleDelete = (id: string) => {
    setEntries(entries.filter(e => e.id !== id));
    toast({
      title: "Entry Deleted",
      description: "The health entry has been removed.",
    });
  };

  const getMetricUnit = (metric: string) => {
    switch (metric) {
      case "weight": return "kg";
      case "height": return "cm";
      case "blood-pressure-systolic": return "mmHg";
      case "blood-pressure-diastolic": return "mmHg";
      case "heart-rate": return "bpm";
      case "blood-sugar": return "mg/dL";
      case "temperature": return "°C";
      case "steps": return "steps";
      default: return "";
    }
  };

  const getMetricLabel = (metric: string) => {
    switch (metric) {
      case "weight": return "Weight";
      case "height": return "Height";
      case "blood-pressure-systolic": return "Blood Pressure (Systolic)";
      case "blood-pressure-diastolic": return "Blood Pressure (Diastolic)";
      case "heart-rate": return "Heart Rate";
      case "blood-sugar": return "Blood Sugar";
      case "temperature": return "Temperature";
      case "steps": return "Steps";
      default: return metric;
    }
  };

  // Calculate overall health based on daily metrics
  const dailyHealthSummary = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const todayEntries = entries.filter(e => {
      const entryDate = new Date(e.date).toISOString().split('T')[0];
      return entryDate === today;
    });

    // Aggregate today's metrics
    const summary: Record<string, number[]> = {};
    todayEntries.forEach(entry => {
      if (!summary[entry.metric]) summary[entry.metric] = [];
      summary[entry.metric].push(entry.value);
    });

    // Calculate averages for each metric
    const averages: Record<string, number> = {};
    Object.keys(summary).forEach(metric => {
      const values = summary[metric];
      averages[metric] = values.reduce((a, b) => a + b, 0) / values.length;
    });

    return {
      todayEntries: todayEntries.length,
      metrics: averages,
      hasData: todayEntries.length > 0,
    };
  }, [entries]);

  // Load medical records count from localStorage
  const medicalRecordsCount = useMemo(() => {
    if (!address) return 0;
    const saved = localStorage.getItem(`health-nexus-records-${address}`);
    if (saved) {
      const records = JSON.parse(saved);
      return Array.isArray(records) ? records.length : 0;
    }
    return 0;
  }, [address]);

  // Calculate health score with enhanced logic
  const healthScore = useMemo(() => {
    if (!currentMetrics) return null;
    
    // Calculate consistency days (count unique dates in last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentEntries = entries.filter(e => new Date(e.date) >= thirtyDaysAgo);
    const uniqueDates = new Set(recentEntries.map(e => new Date(e.date).toDateString()));
    const consistencyDays = uniqueDates.size;
    
    // Pass manual entries and medical records count for accurate scoring
    return calculateHealthScore(
      currentMetrics, 
      entries.length, 
      consistencyDays,
      entries,
      medicalRecordsCount
    );
  }, [currentMetrics, entries, medicalRecordsCount]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Health Tracker</h1>
          <p className="text-gray-600 dark:text-gray-300">Monitor your wellness with sensor data and manual logging</p>
        </div>

        {!isConnected ? (
          <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
            <CardContent className="p-12 text-center">
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                Connect Your Wallet
              </h3>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                Please connect your wallet to access health tracking
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-8">
            {/* Permissions Card */}
            {(!permissionsGranted.motion || !permissionsGranted.location) && (
              <Card className="rounded-2xl shadow-sm border-2 border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-900/20">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <Activity className="w-6 h-6 text-teal-600 flex-shrink-0 mt-1" />
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                        Enable Sensor Tracking
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
                        Grant motion and location permissions to track steps, activity levels, and health metrics automatically.
                      </p>
                      <Button
                        onClick={handleRequestPermissions}
                        className="bg-teal-600 hover:bg-teal-700 text-white"
                      >
                        Grant Permissions
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Daily Health Summary */}
            {dailyHealthSummary.hasData && (
              <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-teal-600" />
                    Today's Health Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                      <p className="text-2xl font-bold text-teal-600">{dailyHealthSummary.todayEntries}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Entries Today</p>
                    </div>
                    {dailyHealthSummary.metrics['heart-rate'] && (
                      <div className="text-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                        <p className="text-2xl font-bold text-teal-600">{Math.round(dailyHealthSummary.metrics['heart-rate'])}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Avg Heart Rate</p>
                      </div>
                    )}
                    {dailyHealthSummary.metrics['blood-pressure-systolic'] && (
                      <div className="text-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                        <p className="text-2xl font-bold text-teal-600">{Math.round(dailyHealthSummary.metrics['blood-pressure-systolic'])}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Systolic BP</p>
                      </div>
                    )}
                    {dailyHealthSummary.metrics['steps'] && (
                      <div className="text-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                        <p className="text-2xl font-bold text-teal-600">{Math.round(dailyHealthSummary.metrics['steps'])}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Steps Logged</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Health Score & Metrics */}
            {currentMetrics && healthScore && (
              <div className="grid md:grid-cols-2 gap-6">
                <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-teal-600" />
                      Health Score
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <HealthMeter score={healthScore.overall} />
                    <div className="grid grid-cols-2 gap-3 mt-6">
                      <div className="text-center p-3 bg-teal-50 dark:bg-teal-900/20 rounded-lg">
                        <p className="text-xl font-bold text-teal-600">{healthScore.activity}/30</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Activity</p>
                      </div>
                      <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                        <p className="text-xl font-bold text-blue-600">{healthScore.cardiovascular}/25</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Cardiovascular</p>
                      </div>
                      <div className="text-center p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                        <p className="text-xl font-bold text-purple-600">{healthScore.consistency}/15</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Consistency</p>
                      </div>
                      <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                        <p className="text-xl font-bold text-green-600">{medicalRecordsCount > 0 ? Math.min(10, medicalRecordsCount >= 10 ? 10 : medicalRecordsCount >= 5 ? 7 : medicalRecordsCount >= 3 ? 5 : 3) : 0}/10</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Records</p>
                      </div>
                    </div>
                    <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-400">Medical Records:</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{medicalRecordsCount} uploaded</span>
                      </div>
                      <div className="flex items-center justify-between text-sm mt-2">
                        <span className="text-gray-600 dark:text-gray-400">Tracking Days:</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{entries.filter((e, i, arr) => arr.findIndex(x => new Date(x.date).toDateString() === new Date(e.date).toDateString()) === i).length} days</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="w-5 h-5 text-teal-600" />
                      Live Metrics
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Footprints className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                        <span className="text-sm text-gray-600 dark:text-gray-300">Steps</span>
                      </div>
                      <span className="font-semibold text-gray-900 dark:text-white">{currentMetrics.steps}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Heart className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                        <span className="text-sm text-gray-600 dark:text-gray-300">Heart Rate</span>
                      </div>
                      <span className="font-semibold text-gray-900 dark:text-white">{currentMetrics.heartRate} bpm</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                        <span className="text-sm text-gray-600 dark:text-gray-300">Activity</span>
                      </div>
                      <span className="font-semibold text-gray-900 dark:text-white capitalize">{currentMetrics.activityLevel}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                        <span className="text-sm text-gray-600 dark:text-gray-300">Calories</span>
                      </div>
                      <span className="font-semibold text-gray-900 dark:text-white">{Math.round(currentMetrics.caloriesBurned)}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="grid lg:grid-cols-3 gap-8">
              {/* Log Entry Section */}
              <div className="lg:col-span-1">
                <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-teal-600" />
                      Log Entry
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="metric">Health Metric</Label>
                      <Select value={metric} onValueChange={setMetric}>
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Select metric" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="weight">Weight</SelectItem>
                          <SelectItem value="height">Height</SelectItem>
                          <SelectItem value="blood-pressure-systolic">Blood Pressure (Systolic)</SelectItem>
                          <SelectItem value="blood-pressure-diastolic">Blood Pressure (Diastolic)</SelectItem>
                          <SelectItem value="heart-rate">Heart Rate</SelectItem>
                          <SelectItem value="blood-sugar">Blood Sugar</SelectItem>
                          <SelectItem value="temperature">Temperature</SelectItem>
                          <SelectItem value="steps">Steps</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="value">Value {metric && `(${getMetricUnit(metric)})`}</Label>
                      <Input
                        id="value"
                        type="number"
                        placeholder="Enter value"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        className="mt-1"
                      />
                    </div>

                    <Button
                      onClick={handleLogEntry}
                      disabled={logging || !metric || !value}
                      className="w-full bg-teal-600 hover:bg-teal-700 text-white rounded-lg"
                    >
                      <Activity className="w-4 h-4 mr-2" />
                      Log Entry
                    </Button>
                  </CardContent>
                </Card>
              </div>

              {/* Entries List */}
              <div className="lg:col-span-2">
                <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-teal-600" />
                      Health History ({entries.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {entries.length === 0 ? (
                      <div className="text-center py-12">
                        <Activity className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                        <p className="text-gray-500 dark:text-gray-400">No entries logged yet</p>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-96 overflow-y-auto">
                        {entries.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                          >
                            <div className="flex-1">
                              <h4 className="font-semibold text-gray-900 dark:text-white">
                                {getMetricLabel(entry.metric)}
                              </h4>
                              <p className="text-sm text-gray-500 dark:text-gray-400">
                                {entry.value} {getMetricUnit(entry.metric)} • {entry.date}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDelete(entry.id)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
