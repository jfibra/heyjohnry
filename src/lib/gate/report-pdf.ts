import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { siteConfig } from "../../data/siteConfig.ts";
import type { ToolResultEmailInput } from "./email-templates.ts";

const styles = StyleSheet.create({
  page: { padding: 36, backgroundColor: "#ffffff", color: "#111827", fontFamily: "Helvetica", fontSize: 10 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 2, borderBottomColor: "#e40a2d", paddingBottom: 10, marginBottom: 18 },
  brand: { fontSize: 16, fontWeight: "bold", color: "#0d0d0d" },
  brandAccent: { color: "#e40a2d" },
  meta: { fontSize: 9, color: "#6b7280", textAlign: "right" },
  summaryBox: { backgroundColor: "#f9fafb", borderLeftWidth: 4, borderLeftColor: "#e40a2d", padding: 14, marginBottom: 16 },
  score: { fontSize: 22, fontWeight: "bold", color: "#0d0d0d", marginBottom: 4 },
  headline: { fontSize: 12, fontWeight: "bold", color: "#111827", marginBottom: 4 },
  sub: { fontSize: 9, color: "#4b5563" },
  sectionTitle: { fontSize: 11, fontWeight: "bold", color: "#e40a2d", textTransform: "uppercase", marginTop: 12, marginBottom: 6 },
  card: { borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 4, padding: 10, marginBottom: 8 },
  cardTitle: { fontSize: 10, fontWeight: "bold", color: "#111827", marginBottom: 3 },
  cardLine: { fontSize: 9, color: "#374151", lineHeight: 1.4, marginBottom: 2 },
  footer: { marginTop: 20, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#e5e7eb", fontSize: 8, color: "#6b7280" },
});

/** Generates a branded PDF report buffer (kept well under 2 MB) for Group A URL tools. */
export async function buildToolReportPdf(input: ToolResultEmailInput): Promise<Buffer> {
  const dateStr = (input.generatedAt || new Date()).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const issues = (input.issues || []).filter(
    (i) => i.severity === "critical" || i.severity === "warning"
  );

  const doc = React.createElement(
    Document,
    { title: `${input.toolName} — ${input.domain || "Report"}`, author: siteConfig.author },
    React.createElement(
      Page,
      { size: "A4", style: styles.page },
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(
          Text,
          { style: styles.brand },
          "HEY",
          React.createElement(Text, { style: styles.brandAccent }, "JOHNRY")
        ),
        React.createElement(
          Text,
          { style: styles.meta },
          `${input.toolName}\n${dateStr}`
        )
      ),
      React.createElement(
        View,
        { style: styles.summaryBox },
        typeof input.score === "number"
          ? React.createElement(
              Text,
              { style: styles.score },
              `${input.score}/100${input.grade ? ` (${input.grade})` : ""}`
            )
          : null,
        input.headline
          ? React.createElement(Text, { style: styles.headline }, input.headline)
          : null,
        React.createElement(
          Text,
          { style: styles.sub },
          [
            input.checkedUrl || input.domain,
            input.counts
              ? `Critical: ${input.counts.critical} · Warnings: ${input.counts.warning} · Passed: ${input.counts.passed}`
              : null,
          ]
            .filter(Boolean)
            .join(" — ")
        )
      ),
      issues.length > 0
        ? React.createElement(
            View,
            null,
            React.createElement(
              Text,
              { style: styles.sectionTitle },
              `Issues & Fixes (${issues.length})`
            ),
            ...issues.slice(0, 30).map((item, idx) =>
              React.createElement(
                View,
                { key: idx, style: styles.card, wrap: false },
                React.createElement(
                  Text,
                  { style: styles.cardTitle },
                  `[${item.severity.toUpperCase()}] ${item.title}`
                ),
                item.found
                  ? React.createElement(Text, { style: styles.cardLine }, `Found: ${item.found}`)
                  : null,
                item.why
                  ? React.createElement(Text, { style: styles.cardLine }, `Why it matters: ${item.why}`)
                  : null,
                item.fix
                  ? React.createElement(Text, { style: styles.cardLine }, `How to fix: ${item.fix}`)
                  : null
              )
            )
          )
        : null,
      input.passedSummary && input.passedSummary.length > 0
        ? React.createElement(
            View,
            null,
            React.createElement(
              Text,
              { style: styles.sectionTitle },
              `Passed Checks (${input.passedSummary.length})`
            ),
            React.createElement(
              Text,
              { style: styles.cardLine },
              input.passedSummary.slice(0, 20).map((p) => `• ${p}`).join("\n")
            )
          )
        : null,
      React.createElement(
        View,
        { style: styles.footer },
        React.createElement(
          Text,
          null,
          `${siteConfig.author} · ${siteConfig.name} · ${siteConfig.email} · ${siteConfig.url}`
        ),
        input.shareUrl
          ? React.createElement(Text, null, `Interactive report: ${input.shareUrl}`)
          : null
      )
    )
  );

  return Buffer.from(await renderToBuffer(doc));
}

/** Neutralizes spreadsheet formula injection (=, +, -, @) and RFC-4180 escapes CSV cells. */
function escapeCsvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsvBuffer(headers: string[], rows: (string | number | null | undefined)[][]): Buffer {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return Buffer.from(lines.join("\r\n"), "utf8");
}
