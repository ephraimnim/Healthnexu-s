import { useMemo } from "react";

interface HealthMeterProps {
  score: number; // 0-100
  size?: number;
}

export default function HealthMeter({ score, size = 200 }: HealthMeterProps) {
  const normalizedScore = Math.max(0, Math.min(100, score));
  
  // Calculate health status and color with more granular levels
  const healthStatus = useMemo(() => {
    if (normalizedScore >= 85) return { label: "Excellent", color: "#10b981", bgColor: "#d1fae5", description: "Outstanding health metrics!" };
    if (normalizedScore >= 70) return { label: "Very Good", color: "#14b8a6", bgColor: "#ccfbf1", description: "Great health progress" };
    if (normalizedScore >= 55) return { label: "Good", color: "#3b82f6", bgColor: "#dbeafe", description: "Healthy lifestyle maintained" };
    if (normalizedScore >= 40) return { label: "Fair", color: "#f59e0b", bgColor: "#fef3c7", description: "Room for improvement" };
    if (normalizedScore >= 25) return { label: "Poor", color: "#ef4444", bgColor: "#fee2e2", description: "Needs attention" };
    return { label: "Critical", color: "#dc2626", bgColor: "#fecaca", description: "Immediate action needed" };
  }, [normalizedScore]);

  // Calculate level based on score
  const level = useMemo(() => {
    return Math.floor(normalizedScore / 10) + 1;
  }, [normalizedScore]);

  // SVG circle parameters
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (normalizedScore / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative" style={{ width: size, height: size }}>
        {/* Background circle */}
        <svg
          width={size}
          height={size}
          className="transform -rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#e5e7eb"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={healthStatus.color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
            style={{
              filter: `drop-shadow(0 0 8px ${healthStatus.color}40)`,
            }}
          />
        </svg>

        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div
            className="text-5xl font-bold mb-1"
            style={{ color: healthStatus.color }}
          >
            {normalizedScore}
          </div>
          <div className="text-sm text-gray-500 font-medium">Health Score</div>
          <div
            className="mt-2 px-3 py-1 rounded-full text-xs font-semibold"
            style={{
              backgroundColor: healthStatus.bgColor,
              color: healthStatus.color,
            }}
          >
            Level {level}
          </div>
        </div>
      </div>

      {/* Status label */}
      <div className="text-center">
        <div
          className="text-xl font-bold mb-1"
          style={{ color: healthStatus.color }}
        >
          {healthStatus.label}
        </div>
        <div className="text-sm text-gray-600 dark:text-gray-400 mb-2">
          {healthStatus.description}
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-500">
          {normalizedScore < 70 ? "Keep tracking to improve your health!" : "Maintain your healthy lifestyle!"}
        </div>
      </div>
    </div>
  );
}
