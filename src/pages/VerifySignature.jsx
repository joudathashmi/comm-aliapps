import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Shield, CheckCircle2, XCircle, Loader2, QrCode, Search, Camera } from 'lucide-react';

// Simple QR scanner using device camera via jsQR loaded from CDN dynamically
export default function VerifySignature() {
  const [hash, setHash] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const scanIntervalRef = useRef(null);

  // Check if hash is in URL on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const h = params.get('hash');
    if (h) {
      setHash(h);
      verify(h);
    }
  }, []);

  const verify = async (hashVal) => {
    const h = hashVal || hash;
    if (!h.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke('verifySignature', { hash: h.trim() });
      setResult(res.data);
    } catch (err) {
      setResult({ valid: false, message: 'خطأ في الاتصال: ' + err.message });
    }
    setLoading(false);
  };

  const startCamera = async () => {
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }

      // Load jsQR dynamically
      if (!window.jsQR) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
          s.onload = resolve;
          s.onerror = reject;
          document.head.appendChild(s);
        });
      }

      scanIntervalRef.current = setInterval(() => {
        if (!videoRef.current || !canvasRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (video.readyState !== video.HAVE_ENOUGH_DATA) return;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = window.jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          stopCamera();
          // Extract hash from URL or raw hash
          try {
            const url = new URL(code.data);
            const h = url.searchParams.get('hash') || code.data;
            setHash(h);
            verify(h);
          } catch {
            setHash(code.data);
            verify(code.data);
          }
        }
      }, 300);
    } catch (err) {
      setScanning(false);
      alert('تعذر الوصول إلى الكاميرا: ' + err.message);
    }
  };

  const stopCamera = () => {
    clearInterval(scanIntervalRef.current);
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  };

  useEffect(() => () => stopCamera(), []);

  const formatDate = (ts) => {
    if (!ts) return '—';
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const hours = d.getHours();
    const minutes = pad(d.getMinutes());
    const seconds = pad(d.getSeconds());
    const ampm = hours >= 12 ? 'م' : 'ص';
    const h12 = hours % 12 || 12;
    return `${year}/${month}/${day} - ${pad(h12)}:${minutes}:${seconds} ${ampm}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="bg-teal-700 text-white p-6">
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8" />
            <div>
              <h1 className="text-xl font-bold">التحقق من التوقيع</h1>
              <p className="text-teal-200 text-sm">امسح رمز QR أو أدخل رمز التحقق يدوياً</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Camera Scanner */}
          {scanning ? (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden bg-black aspect-square">
                <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
                <canvas ref={canvasRef} className="hidden" />
                {/* Scan frame overlay */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-48 h-48 border-4 border-teal-400 rounded-xl opacity-80 relative">
                    <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-teal-300 rounded-tl-lg"></div>
                    <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-teal-300 rounded-tr-lg"></div>
                    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-teal-300 rounded-bl-lg"></div>
                    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-teal-300 rounded-br-lg"></div>
                  </div>
                </div>
              </div>
              <Button onClick={stopCamera} variant="outline" className="w-full">
                <XCircle className="w-4 h-4 ml-2" /> إيقاف الكاميرا
              </Button>
            </div>
          ) : (
            <Button onClick={startCamera} className="w-full h-14 btn-primary text-white text-base">
              <Camera className="w-5 h-5 ml-2" />
              مسح رمز QR بالكاميرا
            </Button>
          )}

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-sm text-gray-400">أو</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          {/* Manual Input */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-700">رمز التحقق (Hash) يدوياً</label>
            <div className="flex gap-2">
              <Input
                value={hash}
                onChange={e => setHash(e.target.value)}
                placeholder="أدخل رمز التحقق هنا..."
                className="font-mono text-sm"
                onKeyDown={e => e.key === 'Enter' && verify()}
              />
              <Button onClick={() => verify()} disabled={loading || !hash.trim()} className="btn-primary text-white px-4">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Result */}
          {result && (
            <div className={`rounded-xl border-2 p-5 space-y-4 ${result.valid ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'}`}>
              <div className="flex items-center gap-3">
                {result.valid ? (
                  <CheckCircle2 className="w-8 h-8 text-green-600" />
                ) : (
                  <XCircle className="w-8 h-8 text-red-600" />
                )}
                <div>
                  <p className={`text-lg font-bold ${result.valid ? 'text-green-800' : 'text-red-800'}`}>
                    {result.message}
                  </p>
                  {result.status && (
                    <Badge className={result.valid ? 'bg-green-600 text-white mt-1' : 'bg-red-600 text-white mt-1'}>
                      {result.status === 'signed' ? 'موقّع ومعتمد' : 'ملغى'}
                    </Badge>
                  )}
                </div>
              </div>

              {result.valid && (
                <div className="bg-white rounded-lg p-4 space-y-2 border border-green-200 text-sm">
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-gray-500">الموقّع</span>
                    <span className="font-semibold">{result.signer_name}</span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-gray-500">البريد</span>
                    <span className="font-semibold text-xs">{result.signer_email}</span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-gray-500">تاريخ التوقيع</span>
                    <span className="font-semibold">{formatDate(result.sign_timestamp)}</span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-gray-500">الملف</span>
                    <span className="font-semibold truncate max-w-40">{result.file_name}</span>
                  </div>
                  {result.related_request_number && (
                    <div className="flex justify-between border-b pb-2">
                      <span className="text-gray-500">رقم الطلب</span>
                      <span className="font-semibold">{result.related_request_number}</span>
                    </div>
                  )}
                  {result.notes && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">ملاحظات</span>
                      <span className="font-semibold text-xs max-w-48">{result.notes}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1">
                    <span className="text-gray-400 text-xs">رمز التحقق</span>
                    <span className="font-mono text-xs text-gray-600">{result.hash}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}