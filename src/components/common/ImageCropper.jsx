import React, { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ZoomIn, ZoomOut, RotateCw, Check, X } from "lucide-react";

export default function ImageCropper({ 
  open, 
  onClose, 
  imageSrc, 
  onCropComplete,
  aspectRatio = 1,
  cropShape = "round"
}) {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const containerRef = useRef(null);
  
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });

  // Reset state when dialog opens with new image
  useEffect(() => {
    if (open && imageSrc) {
      setZoom(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
      setImageLoaded(false);
    }
  }, [open, imageSrc]);

  const handleImageLoad = useCallback((e) => {
    const img = e.target;
    setImageDimensions({
      width: img.naturalWidth,
      height: img.naturalHeight
    });
    setImageLoaded(true);
    setZoom(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
  }, []);

  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e) => {
    const touch = e.touches[0];
    setIsDragging(true);
    setDragStart({
      x: touch.clientX - position.x,
      y: touch.clientY - position.y
    });
  };

  const handleTouchMove = (e) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    setPosition({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  const getCroppedImage = async () => {
    if (!imageRef.current || !canvasRef.current) return null;

    const image = imageRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    // High quality output size
    const outputSize = 400;
    canvas.width = outputSize;
    canvas.height = outputSize;

    // Clear canvas
    ctx.clearRect(0, 0, outputSize, outputSize);

    // Container and crop dimensions
    const containerSize = 350;
    const cropSize = 280;
    
    const naturalWidth = image.naturalWidth;
    const naturalHeight = image.naturalHeight;
    
    // Calculate display scale to fit image in container
    const displayScale = Math.min(containerSize / naturalWidth, containerSize / naturalHeight);
    const displayWidth = naturalWidth * displayScale * zoom;
    const displayHeight = naturalHeight * displayScale * zoom;
    
    // Calculate crop area in natural image coordinates
    const cropCenterX = (containerSize / 2 - position.x);
    const cropCenterY = (containerSize / 2 - position.y);
    
    const naturalCropX = (cropCenterX - cropSize / 2) / (displayScale * zoom);
    const naturalCropY = (cropCenterY - cropSize / 2) / (displayScale * zoom);
    const naturalCropSize = cropSize / (displayScale * zoom);

    // Apply rotation
    ctx.save();
    ctx.translate(outputSize / 2, outputSize / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.translate(-outputSize / 2, -outputSize / 2);

    // Enable high quality rendering
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Draw the cropped portion
    ctx.drawImage(
      image,
      Math.max(0, naturalCropX),
      Math.max(0, naturalCropY),
      Math.min(naturalCropSize, naturalWidth),
      Math.min(naturalCropSize, naturalHeight),
      0,
      0,
      outputSize,
      outputSize
    );

    ctx.restore();

    // Convert to high quality JPEG
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob);
      }, 'image/jpeg', 0.95);
    });
  };

  const handleCrop = async () => {
    const croppedBlob = await getCroppedImage();
    if (croppedBlob) {
      const file = new File([croppedBlob], 'profile-image.jpg', { type: 'image/jpeg' });
      onCropComplete(file);
    }
    onClose();
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-center text-lg">قص صورة الملف الشخصي</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Crop Area */}
          <div 
            ref={containerRef}
            className="relative w-[350px] h-[350px] mx-auto bg-gray-900 overflow-hidden rounded-xl cursor-move border-2 border-gray-700"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Image */}
            {imageSrc && (
              <img
                ref={imageRef}
                src={imageSrc}
                alt="Crop preview"
                onLoad={handleImageLoad}
                className="absolute select-none pointer-events-none"
                style={{
                  transform: `translate(${position.x}px, ${position.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                  transformOrigin: 'center',
                  left: '50%',
                  top: '50%',
                  marginLeft: '-50%',
                  marginTop: '-50%',
                  maxWidth: 'none',
                  maxHeight: 'none',
                  width: '350px',
                  height: 'auto',
                }}
                draggable={false}
              />
            )}

            {/* Overlay with crop area */}
            <div className="absolute inset-0 pointer-events-none">
              {/* Crop circle/rect cutout */}
              <div 
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] border-4 border-white"
                style={{
                  borderRadius: cropShape === "round" ? "50%" : "12px",
                  boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.6)",
                }}
              />

              {/* Grid lines */}
              <div 
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] pointer-events-none"
                style={{
                  borderRadius: cropShape === "round" ? "50%" : "12px",
                  overflow: "hidden",
                }}
              >
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {[...Array(9)].map((_, i) => (
                    <div key={i} className="border border-white/20" />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Instructions */}
          <p className="text-center text-sm text-gray-500">
            اسحب الصورة لتحديد موضع القص
          </p>

          {/* Controls */}
          <div className="space-y-4 bg-gray-50 p-4 rounded-lg">
            {/* Zoom */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">التكبير</label>
              <div className="flex items-center gap-3">
                <ZoomOut className="w-5 h-5 text-gray-500" />
                <Slider
                  value={[zoom]}
                  onValueChange={(val) => setZoom(val[0])}
                  min={0.5}
                  max={3}
                  step={0.05}
                  className="flex-1"
                />
                <ZoomIn className="w-5 h-5 text-gray-500" />
              </div>
            </div>

            {/* Rotate */}
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={handleRotate}
                className="gap-2"
              >
                <RotateCw className="w-4 h-4" />
                تدوير 90°
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="flex gap-3 sm:gap-3 mt-2">
          <Button variant="outline" onClick={onClose} className="flex-1">
            <X className="w-4 h-4 ml-2" />
            إلغاء
          </Button>
          <Button onClick={handleCrop} className="bg-teal-600 hover:bg-teal-700 flex-1">
            <Check className="w-4 h-4 ml-2" />
            حفظ الصورة
          </Button>
        </DialogFooter>

        {/* Hidden canvas for cropping */}
        <canvas ref={canvasRef} className="hidden" />
      </DialogContent>
    </Dialog>
  );
}