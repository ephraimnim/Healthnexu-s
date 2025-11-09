// Health tracking utilities using device motion and location sensors

export interface MotionData {
  steps: number;
  distance: number; // in meters
  calories: number;
  timestamp: string;
}

export interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
}

export interface HealthMetrics {
  steps: number;
  heartRate: number; // estimated BPM
  bloodPressure: {
    systolic: number;
    diastolic: number;
  };
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'vigorous';
  caloriesBurned: number;
  distanceTraveled: number;
}

export interface HealthScore {
  overall: number; // 0-100
  cardiovascular: number;
  activity: number;
  consistency: number;
  quality: 'poor' | 'fair' | 'good' | 'excellent';
}

// Permission states
let motionPermissionGranted = false;
let locationPermissionGranted = false;

// Sensor data storage
let stepCount = 0;
let lastPosition: GeolocationPosition | null = null;
let totalDistance = 0;
let activityHistory: MotionData[] = [];
let lastResetDate = new Date().toISOString().split('T')[0];

// Load persistent step count from localStorage
const loadStepCount = () => {
  const saved = localStorage.getItem('health-nexus-steps');
  if (saved) {
    const data = JSON.parse(saved);
    const today = new Date().toISOString().split('T')[0];
    
    // Check if we need to reset (new day)
    if (data.date !== today) {
      stepCount = 0;
      lastResetDate = today;
      saveStepCount();
    } else {
      stepCount = data.count || 0;
      lastResetDate = data.date;
    }
  }
};

// Save step count to localStorage
const saveStepCount = () => {
  localStorage.setItem('health-nexus-steps', JSON.stringify({
    count: stepCount,
    date: lastResetDate,
  }));
};

// Initialize step count on load
loadStepCount();

// Check for daily reset every minute
setInterval(() => {
  const today = new Date().toISOString().split('T')[0];
  if (lastResetDate !== today) {
    stepCount = 0;
    lastResetDate = today;
    saveStepCount();
  }
}, 60000);

// Request motion permission (for iOS 13+)
export const requestMotionPermission = async (): Promise<boolean> => {
  try {
    if (typeof (DeviceMotionEvent as any).requestPermission === 'function') {
      const permission = await (DeviceMotionEvent as any).requestPermission();
      motionPermissionGranted = permission === 'granted';
      return motionPermissionGranted;
    } else {
      // Android or older iOS - permission not required
      motionPermissionGranted = true;
      return true;
    }
  } catch (error) {
    console.error('Motion permission error:', error);
    return false;
  }
};

// Request location permission
export const requestLocationPermission = async (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      () => {
        locationPermissionGranted = true;
        resolve(true);
      },
      (error) => {
        console.error('Location permission error:', error);
        locationPermissionGranted = false;
        resolve(false);
      }
    );
  });
};

// Check if permissions are granted
export const hasMotionPermission = () => motionPermissionGranted;
export const hasLocationPermission = () => locationPermissionGranted;

// Start motion tracking
export const startMotionTracking = (callback: (data: MotionData) => void) => {
  if (!motionPermissionGranted) {
    console.warn('Motion permission not granted');
    return null;
  }

  let lastAcceleration = { x: 0, y: 0, z: 0 };
  let stepThreshold = 1.2; // Acceleration threshold for step detection
  let lastStepTime = 0;
  const minStepInterval = 400; // Minimum ms between steps (slowed down to 2 for 1)

  const handleMotion = (event: DeviceMotionEvent) => {
    const acc = event.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

    // Calculate total acceleration magnitude
    const totalAcc = Math.sqrt(acc.x ** 2 + acc.y ** 2 + acc.z ** 2);
    const lastTotalAcc = Math.sqrt(
      lastAcceleration.x ** 2 + lastAcceleration.y ** 2 + lastAcceleration.z ** 2
    );

    // Detect step (significant change in acceleration)
    const accChange = Math.abs(totalAcc - lastTotalAcc);
    const now = Date.now();

    if (accChange > stepThreshold && now - lastStepTime > minStepInterval) {
      stepCount++;
      lastStepTime = now;
      saveStepCount(); // Persist step count

      // Estimate distance (average step length ~0.75m)
      const stepLength = 0.75;
      totalDistance += stepLength;

      // Estimate calories (rough approximation: 0.04 cal per step)
      const calories = stepCount * 0.04;

      const motionData: MotionData = {
        steps: stepCount,
        distance: totalDistance,
        calories,
        timestamp: new Date().toISOString(),
      };

      activityHistory.push(motionData);
      callback(motionData);
    }

    lastAcceleration = { x: acc.x, y: acc.y, z: acc.z };
  };

  window.addEventListener('devicemotion', handleMotion);

  return () => {
    window.removeEventListener('devicemotion', handleMotion);
  };
};

// Start location tracking
export const startLocationTracking = (callback: (data: LocationData) => void) => {
  if (!locationPermissionGranted) {
    console.warn('Location permission not granted');
    return null;
  }

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      const locationData: LocationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: new Date().toISOString(),
      };

      // Calculate distance traveled
      if (lastPosition) {
        const distance = calculateDistance(
          lastPosition.coords.latitude,
          lastPosition.coords.longitude,
          position.coords.latitude,
          position.coords.longitude
        );
        totalDistance += distance;
      }

      lastPosition = position;
      callback(locationData);
    },
    (error) => {
      console.error('Location tracking error:', error);
    },
    {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 5000,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
};

// Calculate distance between two coordinates (Haversine formula)
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
};

// Estimate heart rate based on activity level and step cadence
const estimateHeartRate = (steps: number, timeWindowMinutes: number): number => {
  const stepsPerMinute = steps / timeWindowMinutes;
  
  // Resting heart rate baseline
  const restingHR = 60;
  
  // Calculate step cadence (steps per minute in recent activity)
  const recentSteps = activityHistory.slice(-10);
  let cadence = stepsPerMinute;
  
  if (recentSteps.length >= 2) {
    const timeDiff = (new Date(recentSteps[recentSteps.length - 1].timestamp).getTime() - 
                     new Date(recentSteps[0].timestamp).getTime()) / 60000; // minutes
    const stepDiff = recentSteps[recentSteps.length - 1].steps - recentSteps[0].steps;
    cadence = timeDiff > 0 ? stepDiff / timeDiff : stepsPerMinute;
  }
  
  // Realistic heart rate increase based on jogging speed (gradual increase)
  if (cadence < 10) return restingHR; // Sedentary
  if (cadence < 30) return restingHR + Math.floor(cadence * 0.5); // Slow walking (60-75 bpm)
  if (cadence < 60) return restingHR + 15 + Math.floor((cadence - 30) * 0.3); // Walking (75-84 bpm)
  if (cadence < 90) return restingHR + 24 + Math.floor((cadence - 60) * 0.5); // Brisk walking (84-99 bpm)
  if (cadence < 120) return restingHR + 39 + Math.floor((cadence - 90) * 0.7); // Light jogging (99-120 bpm)
  if (cadence < 150) return restingHR + 60 + Math.floor((cadence - 120) * 0.8); // Jogging (120-144 bpm)
  return restingHR + 84 + Math.floor((cadence - 150) * 0.6); // Running (144+ bpm)
};

// Estimate blood pressure based on activity and heart rate
const estimateBloodPressure = (heartRate: number, activityLevel: string) => {
  // Normal resting BP baseline
  let systolic = 120;
  let diastolic = 80;

  // Adjust based on heart rate and activity
  if (activityLevel === 'vigorous') {
    systolic += 20;
    diastolic += 10;
  } else if (activityLevel === 'moderate') {
    systolic += 10;
    diastolic += 5;
  } else if (activityLevel === 'light') {
    systolic += 5;
    diastolic += 2;
  }

  return { systolic, diastolic };
};

// Determine activity level based on steps
const getActivityLevel = (stepsPerMinute: number): HealthMetrics['activityLevel'] => {
  if (stepsPerMinute < 20) return 'sedentary';
  if (stepsPerMinute < 60) return 'light';
  if (stepsPerMinute < 100) return 'moderate';
  return 'vigorous';
};

// Calculate comprehensive health metrics
export const calculateHealthMetrics = (timeWindowMinutes: number = 60): HealthMetrics => {
  const recentActivity = activityHistory.slice(-10);
  const totalSteps = recentActivity.reduce((sum, a) => sum + a.steps, 0) || stepCount;
  const stepsPerMinute = totalSteps / timeWindowMinutes;
  
  const activityLevel = getActivityLevel(stepsPerMinute);
  const heartRate = estimateHeartRate(totalSteps, timeWindowMinutes);
  const bloodPressure = estimateBloodPressure(heartRate, activityLevel);

  return {
    steps: stepCount,
    heartRate,
    bloodPressure,
    activityLevel,
    caloriesBurned: stepCount * 0.04,
    distanceTraveled: totalDistance,
  };
};

// Enhanced health score calculation with manual entries and medical records
export const calculateHealthScore = (
  metrics: HealthMetrics,
  uploadCount: number,
  consistencyDays: number,
  manualEntries?: { metric: string; value: number; date: string }[],
  medicalRecordsCount?: number
): HealthScore => {
  // Activity score (0-30 points) - reduced weight to make room for other factors
  let activityScore = 0;
  if (metrics.steps >= 10000) activityScore = 30;
  else if (metrics.steps >= 7000) activityScore = 22;
  else if (metrics.steps >= 5000) activityScore = 15;
  else if (metrics.steps >= 3000) activityScore = 8;

  // Get recent manual entries (last 7 days)
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentEntries = manualEntries?.filter(e => new Date(e.date) >= sevenDaysAgo) || [];

  // Extract actual measured values from manual entries
  const heartRateEntries = recentEntries.filter(e => e.metric === 'heart-rate');
  const systolicEntries = recentEntries.filter(e => e.metric === 'blood-pressure-systolic');
  const diastolicEntries = recentEntries.filter(e => e.metric === 'blood-pressure-diastolic');
  const bloodSugarEntries = recentEntries.filter(e => e.metric === 'blood-sugar');
  const weightEntries = recentEntries.filter(e => e.metric === 'weight');
  const temperatureEntries = recentEntries.filter(e => e.metric === 'temperature');

  // Calculate averages for manual entries
  const avgHeartRate = heartRateEntries.length > 0
    ? heartRateEntries.reduce((sum, e) => sum + e.value, 0) / heartRateEntries.length
    : metrics.heartRate; // fallback to estimated

  const avgSystolic = systolicEntries.length > 0
    ? systolicEntries.reduce((sum, e) => sum + e.value, 0) / systolicEntries.length
    : metrics.bloodPressure.systolic; // fallback to estimated

  const avgDiastolic = diastolicEntries.length > 0
    ? diastolicEntries.reduce((sum, e) => sum + e.value, 0) / diastolicEntries.length
    : metrics.bloodPressure.diastolic; // fallback to estimated

  // Cardiovascular score (0-25 points) - using actual or estimated values
  let cardiovascularScore = 0;

  // Blood Pressure scoring (0-12 points)
  if (avgSystolic >= 90 && avgSystolic <= 120 && avgDiastolic >= 60 && avgDiastolic <= 80) {
    cardiovascularScore += 12; // Optimal BP
  } else if (avgSystolic <= 130 && avgDiastolic <= 85) {
    cardiovascularScore += 9; // Normal BP
  } else if (avgSystolic <= 140 && avgDiastolic <= 90) {
    cardiovascularScore += 6; // Elevated BP
  } else if (avgSystolic <= 160 && avgDiastolic <= 100) {
    cardiovascularScore += 3; // High BP
  }

  // Heart Rate scoring (0-13 points)
  if (avgHeartRate >= 60 && avgHeartRate <= 100) {
    cardiovascularScore += 13; // Optimal HR
  } else if (avgHeartRate >= 50 && avgHeartRate <= 110) {
    cardiovascularScore += 10; // Good HR
  } else if (avgHeartRate >= 40 && avgHeartRate <= 120) {
    cardiovascularScore += 6; // Acceptable HR
  } else {
    cardiovascularScore += 2; // Concerning HR
  }

  // Metabolic health score (0-20 points) - blood sugar, weight, temperature
  let metabolicScore = 0;

  // Blood Sugar scoring (0-10 points)
  if (bloodSugarEntries.length > 0) {
    const avgBloodSugar = bloodSugarEntries.reduce((sum, e) => sum + e.value, 0) / bloodSugarEntries.length;
    if (avgBloodSugar >= 70 && avgBloodSugar <= 100) {
      metabolicScore += 10; // Optimal fasting glucose
    } else if (avgBloodSugar >= 100 && avgBloodSugar <= 125) {
      metabolicScore += 7; // Prediabetic range
    } else if (avgBloodSugar >= 60 && avgBloodSugar <= 140) {
      metabolicScore += 4; // Acceptable range
    } else {
      metabolicScore += 1; // Concerning levels
    }
  } else {
    metabolicScore += 5; // Neutral score if no data
  }

  // Weight tracking (0-5 points) - bonus for tracking weight
  if (weightEntries.length > 0) {
    metabolicScore += 5;
  }

  // Temperature (0-5 points)
  if (temperatureEntries.length > 0) {
    const avgTemp = temperatureEntries.reduce((sum, e) => sum + e.value, 0) / temperatureEntries.length;
    if (avgTemp >= 36.5 && avgTemp <= 37.5) {
      metabolicScore += 5; // Normal temperature
    } else if (avgTemp >= 36 && avgTemp <= 38) {
      metabolicScore += 3; // Slightly off
    } else {
      metabolicScore += 1; // Concerning temperature
    }
  }

  // Consistency score (0-15 points) - tracking frequency
  let consistencyScore = 0;
  if (consistencyDays >= 30) consistencyScore = 15;
  else if (consistencyDays >= 21) consistencyScore = 12;
  else if (consistencyDays >= 14) consistencyScore = 10;
  else if (consistencyDays >= 7) consistencyScore = 7;
  else if (consistencyDays >= 3) consistencyScore = 4;
  else if (uploadCount > 0) consistencyScore = 2;

  // Medical records score (0-10 points) - bonus for maintaining medical records
  let medicalRecordsScore = 0;
  if (medicalRecordsCount && medicalRecordsCount > 0) {
    if (medicalRecordsCount >= 10) medicalRecordsScore = 10;
    else if (medicalRecordsCount >= 5) medicalRecordsScore = 7;
    else if (medicalRecordsCount >= 3) medicalRecordsScore = 5;
    else medicalRecordsScore = 3;
  }

  // Total: Activity(30) + Cardiovascular(25) + Metabolic(20) + Consistency(15) + Records(10) = 100
  const overall = Math.min(100, activityScore + cardiovascularScore + metabolicScore + consistencyScore + medicalRecordsScore);

  let quality: HealthScore['quality'];
  if (overall >= 80) quality = 'excellent';
  else if (overall >= 60) quality = 'good';
  else if (overall >= 40) quality = 'fair';
  else quality = 'poor';

  return {
    overall,
    cardiovascular: cardiovascularScore,
    activity: activityScore,
    consistency: consistencyScore,
    quality,
  };
};

// Reset tracking data
export const resetTracking = () => {
  stepCount = 0;
  totalDistance = 0;
  lastPosition = null;
  activityHistory = [];
};

// Get current step count
export const getStepCount = () => stepCount;

// Get total distance
export const getTotalDistance = () => totalDistance;
