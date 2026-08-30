import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Clock, AlertTriangle, Shield } from "lucide-react";
import { formatDateTime } from "../utils/dateHelpers";
import { getUserDisplayName } from "../utils/userHelpers";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ConfirmerBox({ 
  request, 
  requestType, 
  confirmer, 
  confirmationTime, 
  isDelayed, 
  isException,
  exceptionInfo,
  onSetException,
  currentUser
}) {
  const [exceptionDialogOpen, setExceptionDialogOpen] = React.useState(false);
  const [exceptionReason, setExceptionReason] = React.useState("");

  const handleSetException = () => {
    if (!exceptionReason.trim()) return;
    
    onSetException({
      is_exception: true,
      reason: exceptionReason.trim(),
      exception_set_by: currentUser?.email || '',
      exception_set_by_name: getUserDisplayName(currentUser) || '',
      exception_set_date: new Date().toISOString()
    });
    
    setExceptionDialogOpen(false);
    setExceptionReason("");
  };

  const getStatusBadge = () => {
    if (request.status === 'automated_generated') {
      return (
        <Badge className="bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
          <Clock className="w-3 h-3" />
          قيد التأكيد
        </Badge>
      );
    }

    if (isException) {
      return (
        <Badge className="bg-purple-100 text-purple-800 border border-purple-300 flex items-center gap-1">
          <Shield className="w-3 h-3" />
          متأخر (مستثنى)
        </Badge>
      );
    }

    if (isDelayed) {
      return (
        <Badge className="bg-red-100 text-red-800 border border-red-300 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" />
          متأخر
        </Badge>
      );
    }

    return (
      <Badge className="bg-green-100 text-green-800 border border-green-300 flex items-center gap-1">
        <CheckCircle className="w-3 h-3" />
        في الوقت
      </Badge>
    );
  };

  const timeLimit = requestType?.automated_confirmation_time_limit_minutes || 0;

  return (
    <>
      <Card className={`border-2 ${
        request.status === 'automated_generated' 
          ? 'border-amber-300 bg-amber-50' 
          : isException
          ? 'border-purple-300 bg-purple-50'
          : isDelayed 
          ? 'border-red-300 bg-red-50' 
          : 'border-green-300 bg-green-50'
      }`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-700">مؤكد الطلب الآلي</p>
                <p className="text-xs text-gray-500">المسؤول عن تأكيد البيانات</p>
              </div>
            </div>
            {getStatusBadge()}
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-gray-200">
              <span className="text-gray-600">الاسم:</span>
              <span className="font-semibold text-gray-900">{confirmer ? getUserDisplayName(confirmer) : '-'}</span>
            </div>

            {request.status !== 'automated_generated' && request.submitted_date && (
              <>
                <div className="flex items-center justify-between py-2 border-b border-gray-200">
                  <span className="text-gray-600">وقت التأكيد:</span>
                  <span className="font-medium text-gray-900">{formatDateTime(request.submitted_date)}</span>
                </div>

                {confirmationTime && (
                  <>
                    <div className="flex items-center justify-between py-2 border-b border-gray-200">
                      <span className="text-gray-600">الوقت المستغرق:</span>
                      <span className={`font-mono font-semibold ${
                        isDelayed && !isException ? 'text-red-700' : 'text-green-700'
                      }`}>
                        {confirmationTime}
                      </span>
                    </div>

                    {timeLimit > 0 && (
                      <div className="flex items-center justify-between py-2 border-b border-gray-200">
                        <span className="text-gray-600">الحد الزمني:</span>
                        <span className="font-mono text-gray-900">
                          {Math.floor(timeLimit / 1440)}ي {Math.floor((timeLimit % 1440) / 60)}س {timeLimit % 60}د
                        </span>
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {isException && exceptionInfo && (
              <div className="mt-3 p-3 bg-purple-100 border border-purple-300 rounded-lg">
                <p className="text-xs font-semibold text-purple-900 mb-1">سبب الاستثناء:</p>
                <p className="text-xs text-purple-800">{exceptionInfo.reason}</p>
                <p className="text-xs text-purple-700 mt-2">
                  بواسطة: {exceptionInfo.exception_set_by_name} • {formatDateTime(exceptionInfo.exception_set_date)}
                </p>
              </div>
            )}

            {isDelayed && !isException && request.status !== 'automated_generated' && (
              <Button
                size="sm"
                onClick={() => setExceptionDialogOpen(true)}
                className="w-full mt-3 bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Shield className="w-4 h-4 ml-2" />
                استثناء من حساب التأخير
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={exceptionDialogOpen} onOpenChange={setExceptionDialogOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-purple-600" />
              استثناء مؤكد الطلب من حساب التأخير
            </DialogTitle>
            <DialogDescription>
              سيتم استثناء هذا التأكيد من إحصائيات التأخير في تقرير الأداء
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <Alert className="border-purple-300 bg-purple-50">
              <AlertTriangle className="h-4 w-4 text-purple-600" />
              <AlertDescription className="text-purple-800 text-sm">
                يُستخدم الاستثناء في الحالات الخاصة (إجازة، عطل فني، ظروف استثنائية)
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="exception_reason">سبب الاستثناء *</Label>
              <Textarea
                id="exception_reason"
                placeholder="مثال: كان المؤكد في إجازة رسمية، عطل فني في النظام..."
                value={exceptionReason}
                onChange={(e) => setExceptionReason(e.target.value)}
                className="min-h-24"
                dir="rtl"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setExceptionDialogOpen(false)}>
              إلغاء
            </Button>
            <Button 
              onClick={handleSetException}
              disabled={!exceptionReason.trim()}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              تأكيد الاستثناء
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}