import "server-only";
import { Document, Font, Image, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { CATEGORY_LABELS, type AuditReport, type Check } from "./types";
import { sortChecks, topFixes } from "./score";
import { LOGO_PNG } from "./pdf-logo";
import { RATING_LABEL, SOURCE_LABEL, VITALS_NOTE, vitalTiles } from "./vitals";

const RED = "#e40a2d";
const INK = "#111111";
const MUTED = "#555555";
const LINE = "#dddddd";
const STATUS_COLOR = { critical: "#b00020", warning: "#8a5a00", pass: "#1e6b3a", info: "#555555" } as const;
const STATUS_LABEL = { critical: "Critical", warning: "Warning", pass: "Passed", info: "Note" } as const;

// The built-in Helvetica covers Windows-1252 only: swap the few symbols outside it.
const pdfText = (s: string) => s.replace(/→/g, ">").replace(/⋯/g, "...").replace(/[^\u0000-\u024F\u2013-\u2026\u20AC\u2122]/g, "");

// No automatic hyphenation: "warn-ings" in a narrow card reads badly.
Font.registerHyphenationCallback((word) => [word]);

const styles = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 44, fontFamily: "Helvetica", fontSize: 10, color: INK, lineHeight: 1.4 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  logo: { width: 30, height: 30, marginRight: 10 },
  brand: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  brandSub: { fontSize: 9, color: MUTED },
  title: { fontSize: 20, fontFamily: "Helvetica-Bold", lineHeight: 1.2, marginBottom: 4 },
  url: { fontSize: 10, color: MUTED, marginBottom: 14 },
  scoreRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: LINE, borderRadius: 6, padding: 14, marginBottom: 14 },
  scoreBig: { fontSize: 34, fontFamily: "Helvetica-Bold", color: RED, marginRight: 14 },
  grade: { fontSize: 13, fontFamily: "Helvetica-Bold" },
  summary: { fontSize: 10, color: MUTED, maxWidth: 360 },
  cats: { flexDirection: "row", marginBottom: 16 },
  cat: { flex: 1, borderWidth: 1, borderColor: LINE, borderRadius: 4, padding: 8, marginRight: 6 },
  catLabel: { fontSize: 8, color: MUTED, textTransform: "uppercase" },
  catScore: { fontSize: 16, fontFamily: "Helvetica-Bold" },
  h2: { fontSize: 13, fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 6 },
  check: { borderBottomWidth: 1, borderBottomColor: LINE, paddingVertical: 7 },
  checkHead: { flexDirection: "row", alignItems: "center" },
  badge: { fontSize: 8, fontFamily: "Helvetica-Bold", marginRight: 6, width: 52 },
  checkTitle: { fontSize: 10.5, fontFamily: "Helvetica-Bold", flex: 1 },
  checkCat: { fontSize: 8, color: MUTED },
  body: { marginLeft: 58, marginTop: 2 },
  label: { fontFamily: "Helvetica-Bold" },
  small: { fontSize: 9, color: MUTED },
  step: { marginTop: 1 },
  passed: { fontSize: 9, color: MUTED, marginBottom: 2 },
  cta: { marginTop: 16, padding: 12, backgroundColor: "#fbe7ea", borderRadius: 6 },
  ctaTitle: { fontSize: 12, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  link: { color: RED, textDecoration: "none" },
  footer: { position: "absolute", bottom: 24, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: MUTED },
});

function CheckBlock({ check }: { check: Check }) {
  return (
    <View style={styles.check} wrap={false}>
      <View style={styles.checkHead}>
        <Text style={[styles.badge, { color: STATUS_COLOR[check.status] }]}>{STATUS_LABEL[check.status].toUpperCase()}</Text>
        <Text style={styles.checkTitle}>{pdfText(check.title)}</Text>
        <Text style={styles.checkCat}>{CATEGORY_LABELS[check.category]}</Text>
      </View>
      <View style={styles.body}>
        <Text>
          <Text style={styles.label}>Found: </Text>
          {pdfText(check.found)}
        </Text>
        <Text style={styles.small}>
          <Text style={styles.label}>Why it matters: </Text>
          {pdfText(check.why)}
        </Text>
        {check.fix.map((step, i) => (
          <Text key={i} style={styles.step}>
            {`${i + 1}. ${pdfText(step)}`}
          </Text>
        ))}
        {check.platforms?.wordpress ? <Text style={styles.small}>{`WordPress: ${pdfText(check.platforms.wordpress)}`}</Text> : null}
        {check.platforms?.shopify ? <Text style={styles.small}>{`Shopify: ${pdfText(check.platforms.shopify)}`}</Text> : null}
        {check.platforms?.wix ? <Text style={styles.small}>{`Wix: ${pdfText(check.platforms.wix)}`}</Text> : null}
      </View>
    </View>
  );
}

export interface PdfOptions {
  shareUrl: string;
  callUrl: string;
  callLabel: string;
}

function AuditPdf({ report, opts }: { report: AuditReport; opts: PdfOptions }) {
  const sorted = sortChecks(report.checks);
  const issues = sorted.filter((c) => c.status === "critical" || c.status === "warning");
  const passed = sorted.filter((c) => c.status === "pass");
  const top = topFixes(report.checks);
  const date = new Date(report.createdAt).toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Manila" });
  return (
    <Document title={`Website audit: ${report.domain}`} author="HeyJohnry" subject="Website audit report" creator="heyjohnry.com" producer="heyjohnry.com">
      <Page size="A4" style={styles.page}>
        <View style={styles.header} fixed>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img */}
          <Image src={LOGO_PNG} style={styles.logo} />
          <View>
            <Text style={styles.brand}>HeyJohnry</Text>
            <Text style={styles.brandSub}>Free website audit · heyjohnry.com/tools/website-audit</Text>
          </View>
        </View>

        <Text style={styles.title}>{pdfText(`Website audit: ${report.domain}`)}</Text>
        <Text style={styles.url}>{pdfText(`${report.finalUrl} · ${date}`)}</Text>

        <View style={styles.scoreRow}>
          <Text style={styles.scoreBig}>{report.scores.overall}</Text>
          <View>
            <Text style={styles.grade}>{`Grade ${report.scores.grade} · out of 100`}</Text>
            <Text style={styles.summary}>{pdfText(report.scores.summary)}</Text>
          </View>
        </View>

        <View style={styles.cats}>
          {report.scores.categories.map((c) => (
            <View key={c.category} style={styles.cat}>
              <Text style={styles.catLabel}>{c.label}</Text>
              <Text style={styles.catScore}>{c.score === null ? "–" : c.score}</Text>
              <Text style={styles.small}>{`${c.critical} critical`}</Text>
              <Text style={styles.small}>{`${c.warnings} ${c.warnings === 1 ? "warning" : "warnings"}`}</Text>
            </View>
          ))}
        </View>

        {report.mode === "full" && report.pagespeed !== "done" ? (
          <Text style={styles.small}>{pdfText(`Google PageSpeed results aren't included: ${report.pagespeedNote ?? "they weren't available for this run."}`)}</Text>
        ) : null}

        {report.vitals ? (
          <View wrap={false}>
            <Text style={styles.h2}>PageSpeed and Core Web Vitals</Text>
            <View style={styles.cats}>
              {vitalTiles(report.vitals).map((t) => (
                <View key={t.key} style={styles.cat}>
                  <Text style={styles.catLabel}>{t.short}</Text>
                  <Text style={styles.catScore}>{t.value}</Text>
                  <Text style={styles.small}>{RATING_LABEL[t.vital.status]}</Text>
                  <Text style={styles.small}>{SOURCE_LABEL[t.vital.source]}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.small}>{pdfText(VITALS_NOTE)}</Text>
          </View>
        ) : null}

        {top.length ? (
          <View>
            <Text style={styles.h2}>Top 3 fixes</Text>
            {top.map((c, i) => (
              <Text key={c.id} style={styles.step}>{`${i + 1}. ${pdfText(c.title)}: ${pdfText(c.fix[0] ?? c.found)}`}</Text>
            ))}
          </View>
        ) : null}

        <Text style={styles.h2}>{issues.length ? `Issues to fix (${issues.length})` : "No issues found"}</Text>
        {issues.map((c) => (
          <CheckBlock key={c.id} check={c} />
        ))}

        <Text style={styles.h2}>{`Passed (${passed.length})`}</Text>
        {passed.map((c) => (
          <Text key={c.id} style={styles.passed}>{`${pdfText(c.title)}: ${pdfText(c.found)}`}</Text>
        ))}

        <View style={styles.cta} wrap={false}>
          <Text style={styles.ctaTitle}>Want these fixed?</Text>
          <Text>
            {"I'm Johnry Fibra, a full-stack web developer in Cebu. "}
            <Link src={opts.callUrl} style={styles.link}>
              {opts.callLabel}
            </Link>
            {" and we'll go through this report together."}
          </Text>
          <Text style={[styles.small, { marginTop: 4 }]}>
            {"Online version (30 days): "}
            <Link src={opts.shareUrl} style={styles.link}>
              {opts.shareUrl}
            </Link>
          </Text>
        </View>

        <View style={styles.footer} fixed>
          <Text>{pdfText(`HeyJohnry website audit · ${report.domain}`)}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function auditPdf(report: AuditReport, opts: PdfOptions): Promise<Buffer> {
  return renderToBuffer(<AuditPdf report={report} opts={opts} />);
}
