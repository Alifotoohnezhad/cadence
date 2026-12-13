"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface AvatarUploadProps {
  name: string;
  image: string | null;
  busy?: boolean;
  labels: {
    upload: string;
    replace: string;
    remove: string;
    cropTitle: string;
    cropDesc: string;
    savePhoto: string;
    cancel: string;
    hint: string;
  };
  onInvalidType: () => void;
  onTooLarge: () => void;
  onSaveCropped: (dataUrl: string) => Promise<void>;
  onRemove: () => Promise<void>;
}

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_RAW_BYTES = 4 * 1024 * 1024; // 4 MB raw before client-side crop to 256x256

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/**
 * Professional Profile Avatar Manager with client-side validation,
 * interactive drag-to-pan + zoom circular canvas cropper, progress indicator,
 * and initials monogram fallback.
 */
export function AvatarUpload({
  name,
  image,
  busy = false,
  labels,
  onInvalidType,
  onTooLarge,
  onSaveCropped,
  onRemove,
}: AvatarUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const drawPreview = () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 256;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#140B31";
    ctx.fillRect(0, 0, size, size);

    const baseScale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
    const drawW = img.naturalWidth * baseScale * zoom;
    const drawH = img.naturalHeight * baseScale * zoom;
    const dx = (size - drawW) / 2 + offset.x;
    const dy = (size - drawH) / 2 + offset.y;

    ctx.drawImage(img, dx, dy, drawW, drawH);
  };

  useEffect(() => {
    if (!sourceUrl) return;
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      drawPreview();
    };
    img.src = sourceUrl;
  }, [sourceUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (sourceUrl && imgRef.current) {
      drawPreview();
    }
  }, [zoom, offset, sourceUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      onInvalidType();
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      onTooLarge();
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setZoom(1.1);
        setOffset({ x: 0, y: 0 });
        setSourceUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleConfirmCrop() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setUploading(true);
    setProgress(35);
    try {
      const dataUrl = canvas.toDataURL("image/webp", 0.86);
      setProgress(70);
      await onSaveCropped(dataUrl);
      setProgress(100);
      setSourceUrl(null);
    } finally {
      setTimeout(() => {
        setUploading(false);
        setProgress(0);
      }, 250);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-amethyst-400/50 bg-gradient-to-br from-amethyst-600 to-amethyst-800 shadow-amethyst-glow">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xl font-bold text-white">
            {getInitials(name)}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelected}
            className="hidden"
          />
          <Button
            type="button"
            variant="glass"
            size="sm"
            disabled={busy || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera className="h-3.5 w-3.5 text-amethyst-400" />
            <span>{image ? labels.replace : labels.upload}</span>
          </Button>
          {image ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy || uploading}
              onClick={onRemove}
              className="text-red-400 hover:bg-red-500/10 hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{labels.remove}</span>
            </Button>
          ) : null}
        </div>
        <p className="text-[11px] text-muted-foreground">{labels.hint}</p>
      </div>

      <Modal
        open={sourceUrl !== null}
        onClose={() => (!uploading ? setSourceUrl(null) : undefined)}
        title={labels.cropTitle}
        description={labels.cropDesc}
        size="sm"
        closeLabel={labels.cancel}
        footer={
          <>
            <Button
              type="button"
              variant="glass"
              size="sm"
              disabled={uploading}
              onClick={() => setSourceUrl(null)}
            >
              {labels.cancel}
            </Button>
            <Button type="button" size="sm" disabled={uploading} onClick={handleConfirmCrop}>
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              <span>{labels.savePhoto}</span>
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center gap-4">
          <div
            onPointerDown={(e) => {
              setDragging(true);
              dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
            }}
            onPointerMove={(e) => {
              if (!dragging || !dragStartRef.current) return;
              setOffset({
                x: Math.max(-110, Math.min(110, dragStartRef.current.ox + (e.clientX - dragStartRef.current.x))),
                y: Math.max(-110, Math.min(110, dragStartRef.current.oy + (e.clientY - dragStartRef.current.y))),
              });
            }}
            onPointerUp={() => {
              setDragging(false);
              dragStartRef.current = null;
            }}
            onPointerLeave={() => {
              setDragging(false);
              dragStartRef.current = null;
            }}
            className="relative h-64 w-64 cursor-move touch-none overflow-hidden rounded-full border-2 border-amethyst-400/70 shadow-amethyst-glow"
          >
            <canvas ref={canvasRef} width={256} height={256} className="h-full w-full" />
          </div>

          <div className="flex w-full max-w-xs items-center gap-3">
            <ZoomOut className="h-4 w-4 text-muted-foreground" />
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 accent-amethyst-600"
            />
            <ZoomIn className="h-4 w-4 text-muted-foreground" />
          </div>

          {uploading ? (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-amethyst-500/20">
              <div
                className="h-full rounded-full bg-amethyst-500 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
