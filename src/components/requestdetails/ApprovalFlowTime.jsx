import React from "react";
import { Badge } from "@/components/ui/badge";
import { Clock, AlertTriangle, CheckCircle2 } from "lucide-react";

// Calculate time difference in a human-readable format
function calculateDuration(startDate, endDate = null) {
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : new Date();
  
  const diffMs = end - start;
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  
  if (diffDays > 0) {
    const remainingHours = diffHours % 24;
    return { text: `${diffDays} يوم${remainingHours > 0 ? ` و ${remainingHours} ساعة` : ''}`, minutes: diffMinutes };
  }
  
  if (diffHours > 0) {
    const remainingMinutes = diffMinutes % 60;
    return { text: `${diffHours} ساعة${remainingMinutes > 0 ? ` و ${remainingMinutes} دقيقة` : ''}`, minutes: diffMinutes };
  }
  
  return { text: `${diffMinutes} دقيقة`, minutes: diffMinutes };
}

export default function ApprovalFlowTime({ approval, levelSettings }) {
  if (!approval?.start_date) {
    return null;
  }

  const duration = calculateDuration(approval.start_date, approval.end_date);
  const isCompleted = approval.status !== 'pending';
  const timeLimit = levelSettings?.time_limit_minutes;
  
  // Check if time limit is exceeded
  const isOverdue = timeLimit && duration.minutes > timeLimit;
  
  return (
    <div className="flex items-center gap-2 text-sm">
      {isCompleted ? (
        <>
          <CheckCircle2 className="w-4 h-4 text-green-600" />
          <span className="text-gray-600">استغرق:</span>
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
            {duration.text}
          </Badge>
        </>
      ) : (
        <>
          <Clock className={`w-4 h-4 ${isOverdue ? 'text-red-600' : 'text-amber-600'}`} />
          <span className="text-gray-600">مضى:</span>
          <Badge 
            variant="outline" 
            className={isOverdue 
              ? 'bg-red-50 text-red-700 border-red-300' 
              : 'bg-amber-50 text-amber-700 border-amber-300'
            }
          >
            {duration.text}
          </Badge>
          
          {timeLimit && (
            <>
              <span className="text-gray-400">من</span>
              <Badge variant="outline" className="bg-gray-50 text-gray-600">
                {Math.floor(timeLimit / 60)} ساعة {timeLimit % 60 > 0 ? `و ${timeLimit % 60} دقيقة` : ''}
              </Badge>
              {isOverdue && (
                <div className="flex items-center gap-1 text-red-600 font-semibold">
                  <AlertTriangle className="w-4 h-4" />
                  <span>متأخر!</span>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}