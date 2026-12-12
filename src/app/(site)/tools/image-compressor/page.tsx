"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import {
  Minimize2,
  UploadCloud,
  Download,
  Trash2,
  FileCheck2,
} from "lucide-react";

interface CompressedFile {
  id: string;
  originalName: string;
  originalSize: number;
  compressedSize: number;
  dataUrl: string;
  savingsPercent: number;
}

export default function ImageCompressorPage() {
  const [files, setFiles] = useState<CompressedFile[]>([]);
  const [quality, setQuality] = useState<number>(80);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const compressSingleImage = (
    file: File,
    compressionQuality: number
  ): Promise<CompressedFile> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject("Canvas not supported");

          ctx.drawImage(img, 0, 0);

          // WebP / JPEG client compression
          const mimeType = file.type === "image/png" ? "image/webp" : file.type;
          const dataUrl = canvas.toDataURL(mimeType, compressionQuality / 100);

          // Estimate byte size from base64
          const head = dataUrl.split(",")[0];
          const base64Str = dataUrl.split(",")[1];
          const compressedBytes = Math.round(
            (base64Str.length * 3) / 4 -
              (head.indexOf("=") > 0 ? head.split("=").length - 1 : 0)
          );

          const savings = Math.max(
            0,
            Math.round(((file.size - compressedBytes) / file.size) * 100)
          );

          resolve({
            id: Math.random().toString(36).substring(2, 9),
            originalName: file.name,
            originalSize: file.size,
            compressedSize: compressedBytes,
            dataUrl,
            savingsPercent: savings,
          });
        };
        img.onerror = () => reject("Failed to load image");
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploaded = e.target.files;
    if (!uploaded || uploaded.length === 0) return;

    setIsProcessing(true);
    const newResults: CompressedFile[] = [];

    for (let i = 0; i < uploaded.length; i++) {
      try {
        const result = await compressSingleImage(uploaded[i], quality);
        newResults.push(result);
      } catch (err) {
        console.error("Compression error:", err);
      }
    }

    setFiles((prev) => [...newResults, ...prev]);
    setIsProcessing(false);
  };

  const handleDownloadSingle = (file: CompressedFile) => {
    const link = document.createElement("a");
    link.href = file.dataUrl;
    link.download = `compressed-${file.originalName.replace(/\.[^/.]+$/, "")}.webp`;
    link.click();
  };

  const handleClearAll = () => {
    setFiles([]);
  };

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#878c8f] mb-6 font-mono">
          <Link href="/tools" className="hover:text-[#e40a2d] transition-colors">
            Tools
          </Link>
          <span>/</span>
          <span className="text-slate-200">Image Compressor</span>
        </div>

        {/* Page Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-800/80 text-emerald-400 text-xs font-semibold mb-3">
            <Minimize2 className="w-3.5 h-3.5" />
            <span>100% Client-Side In-Memory Engine</span>
          </div>
          <h1 className="font-heavy text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
            Free <span className="text-gradient-neon">Image Compressor</span>
          </h1>
          <p className="text-base text-[#b4b8bb] leading-relaxed">
            Compress JPG, PNG, and WebP images directly in your browser without uploading your files to any remote server.
          </p>
        </div>

        {/* Settings & Quality Slider */}
        <div className="workshop-panel p-6 rounded-2xl border border-white/10 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Compression Level ({quality}%)
              </span>
              <span className="text-xs text-emerald-400 font-mono font-bold">
                {quality >= 80 ? "High Quality" : quality >= 60 ? "Balanced" : "Max Compression"}
              </span>
            </div>
            <p className="text-xs text-[#878c8f]">
              Lower quality generates smaller file sizes.
            </p>
          </div>

          <div className="w-full md:w-72">
            <input
              type="range"
              min="20"
              max="95"
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full h-2 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
              <span>Smallest Size</span>
              <span>Highest Quality</span>
            </div>
          </div>
        </div>

        {/* Upload Dropzone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="workshop-panel p-12 sm:p-16 rounded-2xl border-2 border-dashed border-white/12 hover:border-[#e40a2d] flex flex-col items-center justify-center text-center cursor-pointer group transition-all mb-10"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/webp"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />
          <div className="w-16 h-16 rounded-2xl bg-[#e40a2d]/15 border border-[#e40a2d]/40 flex items-center justify-center text-[#e40a2d] mb-4 group-hover:scale-110 transition-transform">
            <UploadCloud className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-white mb-1">
            Drop images here or click to browse
          </h2>
          <p className="text-xs text-[#878c8f] max-w-sm mb-4">
            Supports PNG, JPEG, and WebP up to 50MB. Processed entirely on your CPU.
          </p>
          <span className="py-2 px-4 rounded-xl bg-[#e40a2d] group-hover:bg-[#ff1e42] text-white text-xs font-bold transition-colors">
            {isProcessing ? "Optimizing..." : "Select Images"}
          </span>
        </div>

        {/* Results List */}
        {files.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-400" />
                <span>Compressed Assets ({files.length})</span>
              </h3>
              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear List</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="workshop-card p-4 rounded-2xl border border-white/10 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {file.originalName}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      <span className="text-slate-500 line-through">
                        {formatBytes(file.originalSize)}
                      </span>
                      <span className="text-[#878c8f]">&rarr;</span>
                      <span className="text-emerald-400 font-bold">
                        {formatBytes(file.compressedSize)}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 text-[10px] border border-emerald-800">
                        -{file.savingsPercent}%
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(file)}
                    className="p-2.5 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white transition-colors cursor-pointer shrink-0"
                    title="Download compressed image"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
