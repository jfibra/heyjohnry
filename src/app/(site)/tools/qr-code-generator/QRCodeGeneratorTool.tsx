"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  QrCode,
  Download,
  Copy,
  Check,
  Globe,
  FileText,
  Wifi,
  User,
  Mail,
  Phone,
  Sparkles,
  ArrowRight,
  ImagePlus,
  X,
} from "lucide-react";
import { CONTACT } from "@/config/social";

const DEFAULT_PHONE = CONTACT.phoneHref.replace(/^tel:/, "");

type QRType = "url" | "text" | "wifi" | "vcard" | "email" | "phone";

/** Share of the QR code's width covered by the logo (with its backing square). */
const LOGO_SHARE = 0.22;
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

interface Logo {
  /** data: URL, so it can also be embedded in the downloaded SVG. */
  src: string;
  img: HTMLImageElement;
}

/** Fits a w×h image inside a box×box square: [x offset, y offset, width, height]. */
function containIn(w: number, h: number, box: number): [number, number, number, number] {
  const scale = Math.min(box / w, box / h);
  const dw = w * scale;
  const dh = h * scale;
  return [(box - dw) / 2, (box - dh) / 2, dw, dh];
}

/** Adds the logo, on a square in the background color, to the centre of an SVG QR code. */
function svgWithLogo(svg: string, logo: Logo, bgColor: string): string {
  const viewBox = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  if (!viewBox) return svg;
  const size = Number(viewBox[1]);
  const box = size * LOGO_SHARE;
  const pad = box * 0.1;
  const at = (size - box) / 2;
  const [dx, dy, dw, dh] = containIn(logo.img.naturalWidth, logo.img.naturalHeight, box - pad * 2);
  const extra =
    `<rect x="${at}" y="${at}" width="${box}" height="${box}" rx="${box * 0.12}" fill="${bgColor}"/>` +
    `<image href="${logo.src}" x="${at + pad + dx}" y="${at + pad + dy}" width="${dw}" height="${dh}" preserveAspectRatio="xMidYMid meet"/>`;
  return svg.replace(/<\/svg>\s*$/, `${extra}</svg>`);
}

export default function QRCodeGeneratorTool({ breadcrumb, heading }: ToolChromeProps) {
  const [qrType, setQrType] = useState<QRType>("url");
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Form states
  const [urlInput, setUrlInput] = useState("https://heyjohnry.com");
  const [textInput, setTextInput] = useState("Hello from HeyJohnry Developer Studio!");
  const [wifiSsid, setWifiSsid] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [wifiEncryption] = useState("WPA");
  const [wifiHidden, setWifiHidden] = useState(false);

  // vCard
  const [vcardName, setVcardName] = useState("Johnry Fibra");
  const [vcardOrg, setVcardOrg] = useState("HeyJohnry");
  const [vcardPhone, setVcardPhone] = useState(DEFAULT_PHONE);
  const [vcardEmail, setVcardEmail] = useState(CONTACT.email);
  const [vcardUrl] = useState("https://heyjohnry.com");

  // Email
  const [emailTo, setEmailTo] = useState(CONTACT.email);
  const [emailSubject, setEmailSubject] = useState("Project Inquiry");
  const [emailBody, setEmailBody] = useState("Hey Johnry, I'd like to discuss a new web project.");

  // Phone
  const [phoneNumber, setPhoneNumber] = useState(DEFAULT_PHONE);

  // Customization Options
  const [fgColor, setFgColor] = useState("#000000");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [qrSize, setQrSize] = useState(300);
  const [errorCorrection, setErrorCorrection] = useState<"L" | "M" | "Q" | "H">("M");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [svgDataUrl, setSvgDataUrl] = useState<string>("");
  const [logo, setLogo] = useState<Logo | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // A link passed in the address (?url=…), e.g. from the link shortener's
  // "QR code" button, fills the URL field.
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get("url");
    if (!shared || !/^https?:\/\//i.test(shared)) return;
    const frame = requestAnimationFrame(() => {
      setQrType("url");
      setUrlInput(shared);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const handleLogo = (file: File | undefined) => {
    setLogoError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setLogoError("Choose an image file (PNG, JPG, SVG or WebP).");
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      setLogoError("Choose a logo under 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        setLogo({ src, img });
        // The logo hides the centre modules; level H restores up to 30%.
        setErrorCorrection("H");
      };
      img.onerror = () => setLogoError("This image could not be read.");
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const getPayload = useCallback((): string => {
    switch (qrType) {
      case "url":
        return urlInput.startsWith("http") ? urlInput : `https://${urlInput}`;
      case "text":
        return textInput || " ";
      case "wifi":
        return `WIFI:T:${wifiEncryption};S:${wifiSsid};P:${wifiPassword};H:${wifiHidden ? "true" : "false"};;`;
      case "vcard":
        return `BEGIN:VCARD\nVERSION:3.0\nN:${vcardName}\nORG:${vcardOrg}\nTEL:${vcardPhone}\nEMAIL:${vcardEmail}\nURL:${vcardUrl}\nEND:VCARD`;
      case "email":
        return `mailto:${emailTo}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
      case "phone":
        return `tel:${phoneNumber}`;
      default:
        return urlInput;
    }
  }, [
    qrType,
    urlInput,
    textInput,
    wifiEncryption,
    wifiSsid,
    wifiPassword,
    wifiHidden,
    vcardName,
    vcardOrg,
    vcardPhone,
    vcardEmail,
    vcardUrl,
    emailTo,
    emailSubject,
    emailBody,
    phoneNumber,
  ]);

  // Render QR Code
  useEffect(() => {
    const payload = getPayload();
    if (!payload.trim()) return;

    if (canvasRef.current) {
      const canvas = canvasRef.current;
      QRCode.toCanvas(canvas, payload, {
        width: qrSize,
        margin: 2,
        color: {
          dark: fgColor,
          light: bgColor,
        },
        errorCorrectionLevel: errorCorrection,
      })
        .then(() => {
          if (!logo) return;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          const size = canvas.width;
          const box = size * LOGO_SHARE;
          const pad = box * 0.1;
          const at = (size - box) / 2;
          ctx.fillStyle = bgColor;
          ctx.beginPath();
          ctx.roundRect(at, at, box, box, box * 0.12);
          ctx.fill();
          const [dx, dy, dw, dh] = containIn(logo.img.naturalWidth, logo.img.naturalHeight, box - pad * 2);
          ctx.drawImage(logo.img, at + pad + dx, at + pad + dy, dw, dh);
        })
        .catch((err) => console.error("QR canvas render error:", err));
    }

    QRCode.toString(payload, {
      type: "svg",
      margin: 2,
      color: {
        dark: fgColor,
        light: bgColor,
      },
      errorCorrectionLevel: errorCorrection,
    })
      .then((svgString) => {
        const svg = logo ? svgWithLogo(svgString, logo, bgColor) : svgString;
        const encoded = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
        setSvgDataUrl(encoded);
      })
      .catch((err) => console.error("QR SVG error:", err));
  }, [getPayload, fgColor, bgColor, qrSize, errorCorrection, logo]);

  // Download PNG
  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    setDownloading(true);
    const link = document.createElement("a");
    link.download = `heyjohnry-qrcode-${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL("image/png");
    link.click();
    setTimeout(() => setDownloading(false), 800);
  };

  // Download SVG
  const handleDownloadSvg = () => {
    if (!svgDataUrl) return;
    const link = document.createElement("a");
    link.download = `heyjohnry-qrcode-${Date.now()}.svg`;
    link.href = svgDataUrl;
    link.click();
  };

  // Copy PNG to Clipboard
  const handleCopyImage = async () => {
    if (!canvasRef.current) return;
    try {
      canvasRef.current.toBlob(async (blob) => {
        if (blob) {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        }
      });
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {breadcrumb}

        {/* Page Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[#f52b47] text-xs font-semibold mb-3">
            <QrCode className="w-3.5 h-3.5" />
            <span>High-Resolution &amp; Vector Engine</span>
          </div>
          {heading}
        </div>

        {/* Main Tool Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls Form */}
          <div className="lg:col-span-7 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
            {/* Type Selector Tabs */}
            <div>
              <div id="qr-type-label" className="block text-xs font-bold text-[#b4b8bb] uppercase tracking-wider mb-2.5">
                Select QR Code Type
              </div>
              <div role="group" aria-labelledby="qr-type-label" className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[
                  { type: "url" as QRType, label: "URL", icon: Globe },
                  { type: "text" as QRType, label: "Text", icon: FileText },
                  { type: "wifi" as QRType, label: "Wi-Fi", icon: Wifi },
                  { type: "vcard" as QRType, label: "vCard", icon: User },
                  { type: "email" as QRType, label: "Email", icon: Mail },
                  { type: "phone" as QRType, label: "Phone", icon: Phone },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = qrType === item.type;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => setQrType(item.type)}
                      className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#e40a2d] text-white border-[#e40a2d] shadow-md shadow-[#e40a2d]/30"
                          : "bg-[#191919] text-[#878c8f] border-white/10 hover:text-slate-200 hover:bg-[#222222]"
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-1" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Input Fields */}
            <div className="space-y-4 pt-2">
              {qrType === "url" && (
                <div>
                  <label htmlFor="qr-url" className="block text-xs font-semibold text-[#b4b8bb] mb-1.5">
                    Website URL
                  </label>
                  <input
                    id="qr-url"
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#191919] border border-white/12 text-sm text-white placeholder-slate-500 focus:border-[#e40a2d] focus:outline-none font-mono"
                  />
                  <p className="mt-2 text-[11px] text-[#878c8f] leading-relaxed">
                    Google Form? In the form editor, click <strong className="text-[#b4b8bb]">Send</strong>, pick the
                    link tab, tick <strong className="text-[#b4b8bb]">Shorten URL</strong>, then copy the
                    forms.gle link and paste it here.
                  </p>
                </div>
              )}

              {qrType === "text" && (
                <div>
                  <label htmlFor="qr-text" className="block text-xs font-semibold text-[#b4b8bb] mb-1.5">
                    Plain Text Message
                  </label>
                  <textarea id="qr-text"
                    rows={4}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Enter any text or notes..."
                    className="w-full px-4 py-2.5 rounded-xl bg-[#191919] border border-white/12 text-sm text-white placeholder-slate-500 focus:border-[#e40a2d] focus:outline-none"
                  />
                </div>
              )}

              {qrType === "wifi" && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="qr-ssid" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Network Name (SSID)
                    </label>
                    <input id="qr-ssid"
                      type="text"
                      value={wifiSsid}
                      onChange={(e) => setWifiSsid(e.target.value)}
                      placeholder="e.g. Studio_WiFi_5G"
                      className="w-full px-4 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-wifi-password" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Wi-Fi Password
                    </label>
                    <input id="qr-wifi-password"
                      type="text"
                      value={wifiPassword}
                      onChange={(e) => setWifiPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full px-4 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="text-xs text-[#878c8f] flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wifiHidden}
                        onChange={(e) => setWifiHidden(e.target.checked)}
                        className="rounded border-white/12 bg-[#191919] text-blue-600 focus:ring-0"
                      />
                      <span>Hidden Network</span>
                    </label>
                  </div>
                </div>
              )}

              {qrType === "vcard" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="qr-vcard-name" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Full Name
                    </label>
                    <input id="qr-vcard-name"
                      type="text"
                      value={vcardName}
                      onChange={(e) => setVcardName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-vcard-company" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Company / Organization
                    </label>
                    <input id="qr-vcard-company"
                      type="text"
                      value={vcardOrg}
                      onChange={(e) => setVcardOrg(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-vcard-phone" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Phone Number
                    </label>
                    <input id="qr-vcard-phone"
                      type="tel"
                      value={vcardPhone}
                      onChange={(e) => setVcardPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-vcard-email" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Email Address
                    </label>
                    <input id="qr-vcard-email"
                      type="email"
                      value={vcardEmail}
                      onChange={(e) => setVcardEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
                    />
                  </div>
                </div>
              )}

              {qrType === "email" && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="qr-email-to" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Recipient Email
                    </label>
                    <input id="qr-email-to"
                      type="email"
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-email-subject" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Subject
                    </label>
                    <input id="qr-email-subject"
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-email-body" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Body Message
                    </label>
                    <textarea id="qr-email-body"
                      rows={3}
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {qrType === "phone" && (
                <div>
                  <label htmlFor="qr-phone" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                    Phone Number
                  </label>
                  <input id="qr-phone"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder={DEFAULT_PHONE}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Design & Color Customizer */}
            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="text-xs font-bold text-[#b4b8bb] uppercase tracking-wider">
                Style &amp; Appearance
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="qr-fg" className="block text-[11px] text-[#878c8f] mb-1">
                    Foreground Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input id="qr-fg"
                      type="color"
                      value={fgColor}
                      onChange={(e) => setFgColor(e.target.value)}
                      className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer"
                    />
                    <span className="text-xs text-[#b4b8bb] font-mono">{fgColor}</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="qr-bg" className="block text-[11px] text-[#878c8f] mb-1">
                    Background Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input id="qr-bg"
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer"
                    />
                    <span className="text-xs text-[#b4b8bb] font-mono">{bgColor}</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="qr-size" className="block text-[11px] text-[#878c8f] mb-1">
                    Resolution Size ({qrSize}px)
                  </label>
                  <select id="qr-size"
                    value={qrSize}
                    onChange={(e) => setQrSize(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg bg-[#191919] border border-white/12 text-xs text-white"
                  >
                    <option value={200}>200 x 200 (Standard)</option>
                    <option value={300}>300 x 300 (Crisp)</option>
                    <option value={500}>500 x 500 (HD Print)</option>
                    <option value={800}>800 x 800 (Ultra HD)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="qr-ecc" className="block text-[11px] text-[#878c8f] mb-1">
                    Error Correction
                  </label>
                  <select id="qr-ecc"
                    value={errorCorrection}
                    disabled={!!logo}
                    onChange={(e) => setErrorCorrection(e.target.value as "L" | "M" | "Q" | "H")}
                    className="w-full px-2 py-1.5 rounded-lg bg-[#191919] border border-white/12 text-xs text-white disabled:opacity-70"
                  >
                    <option value="L">Low (7%)</option>
                    <option value="M">Medium (15%)</option>
                    <option value="Q">Quartile (25%)</option>
                    <option value="H">High (30% - Best for logos)</option>
                  </select>
                </div>
              </div>

              {/* Centre logo */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/webp, image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      handleLogo(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#191919] border border-white/12 hover:border-[#e40a2d]/60 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-[#e40a2d]" />
                    <span>{logo ? "Change logo" : "Add a logo in the centre"}</span>
                  </button>
                  {logo && (
                    <button
                      type="button"
                      onClick={() => setLogo(null)}
                      className="inline-flex items-center gap-1 text-xs text-[#878c8f] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remove logo</span>
                    </button>
                  )}
                </div>
                {logoError && <p className="text-xs text-rose-300">{logoError}</p>}
                {logo && (
                  <p className="text-xs text-amber-300 leading-relaxed">
                    The logo covers part of the code, so error correction is locked to High (H), which can
                    rebuild up to 30% of it. Keep strong contrast and test-scan with two phones before printing.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* QR Preview & Action Panel */}
          <div className="lg:col-span-5 space-y-6">
            <div className="workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 flex flex-col items-center justify-center text-center shadow-xl">
              <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider mb-4">
                Real-Time Live Preview
              </div>

              {/* QR Container */}
              <div
                className="p-4 rounded-2xl shadow-xl transition-all duration-300 max-w-[280px] sm:max-w-[320px] aspect-square flex items-center justify-center border border-white/12"
                style={{ backgroundColor: bgColor }}
              >
                <canvas ref={canvasRef} className="max-w-full h-auto rounded-lg" />
              </div>

              {/* Action Buttons */}
              <div className="w-full grid grid-cols-2 gap-3 mt-6">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={downloading}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-[#e40a2d]/30 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-2 border border-white/12 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Vector SVG</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyImage}
                className="w-full mt-3 py-2 px-4 rounded-xl bg-[#191919] hover:bg-[#222222] text-[#b4b8bb] hover:text-white text-xs font-semibold flex items-center justify-center gap-2 border border-white/10 transition-all cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-400 font-bold">Copied to Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#878c8f]" />
                    <span>Copy to Clipboard</span>
                  </>
                )}
              </button>
            </div>

            {/* Need Custom Web Application? */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-950/80 via-slate-900 to-blue-950/80 border border-[#e40a2d]/40 text-left space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#f52b47] uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" /> Need Something Custom?
              </div>
              <h2 className="text-base font-bold text-white">
                I build custom web apps, calculators &amp; business tools too.
              </h2>
              <p className="text-xs text-[#878c8f] leading-relaxed">
                Need automated dynamic QR generation for your SaaS, ticketing platform, or retail catalog? Let&apos;s build a custom solution.
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f52b47] hover:text-[#ff4d6a] pt-1"
              >
                <span>Start a Project</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
