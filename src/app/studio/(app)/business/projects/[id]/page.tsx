import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import type { ProjectFinancials, ProjectMilestone, ProjectPayment } from "@/lib/studio/types";
import { formatCurrency, formatDate, formatDateTime, formatPercent, safeRatio, toNumber } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { loadClientOptions, loadFinancials, loadOpenFollowUps, loadProject } from "@/lib/studio/queries/business";
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  KeyValue,
  Meter,
  Notice,
  PageHeader,
  StatusBadge,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { StatCard } from "@/components/studio/ui/stat";
import { StudioIcon } from "@/components/studio/icons";
import {
  OPEN_PROJECT_STATUSES,
  PAYMENT_RECORD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  safeHttpUrl,
} from "@/components/studio/business/constants";
import { derivePaymentStatus } from "@/components/studio/business/money";
import { businessToday, daysUntil, isPastDate } from "@/components/studio/business/dates";
import { idSchema } from "@/components/studio/business/validation";
import { ProjectForm } from "@/components/studio/business/ProjectForm";
import { FollowUpsPanel } from "@/components/studio/business/FollowUpsPanel";
import {
  addMilestone,
  addPayment,
  deleteMilestone,
  deletePayment,
  deleteProject,
  markPaymentPaid,
  moveMilestone,
  setMilestoneCompleted,
  syncProjectPaymentStatus,
  updateMilestone,
  updatePayment,
  updateProject,
} from "../actions";
import { ProjectStatusSelect } from "./ProjectStatusSelect";
import { AddMilestoneForm, EditMilestoneButton } from "./MilestoneForms";
import { EditPaymentButton, NewPaymentButton } from "./PaymentForms";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params }: StudioPageProps<{ id: string }>) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const project = await loadProject(supabase, id);
  if (!project) notFound();

  const [milestonesResult, paymentsResult, financials, followUps, clients] = await Promise.all([
    supabase
      .from("project_milestones")
      .select("*")
      .eq("project_id", id)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true })
      .overrideTypes<ProjectMilestone[], { merge: false }>(),
    supabase
      .from("project_payments")
      .select("*")
      .eq("project_id", id)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true })
      .overrideTypes<ProjectPayment[], { merge: false }>(),
    loadFinancials(supabase, { projectIds: [id] }),
    loadOpenFollowUps(supabase, "project_id", id),
    loadClientOptions(supabase),
  ]);
  if (milestonesResult.error) throw new Error(`Milestones could not be loaded: ${milestonesResult.error.message}`);
  if (paymentsResult.error) throw new Error(`Payments could not be loaded: ${paymentsResult.error.message}`);
  const milestones = milestonesResult.data ?? [];
  const payments = paymentsResult.data ?? [];

  const fin: ProjectFinancials = financials[0] ?? {
    project_id: project.id,
    client_id: project.client_id,
    name: project.name,
    status: project.status,
    currency: project.currency,
    budget: project.budget ?? 0,
    paid_total: 0,
    scheduled_total: 0,
    overdue_total: 0,
    outstanding: project.budget ?? 0,
  };
  const cur = project.currency;
  const budget = toNumber(fin.budget);
  const paid = toNumber(fin.paid_total);
  const suggested = derivePaymentStatus(fin);
  const showSync = project.payment_status !== "not_applicable" && suggested !== project.payment_status;

  const today = businessToday();
  const isOpen = OPEN_PROJECT_STATUSES.includes(project.status);
  const daysLeft = project.deadline ? daysUntil(project.deadline, today) : null;
  const late = isOpen && daysLeft !== null && daysLeft < 0;
  const completedMilestones = milestones.filter((m) => m.completed_at).length;
  const repo = safeHttpUrl(project.repository_url);
  const prod = safeHttpUrl(project.production_url);

  return (
    <>
      <PageHeader
        title={project.name}
        breadcrumbs={[{ label: "Business" }, { label: "Projects", href: "/studio/business/projects" }, { label: project.name }]}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {project.client ? (
              <Link href={`/studio/business/clients/${project.client.id}`} className="inline-flex items-center gap-1 hover:text-studio">
                <StudioIcon name="Building2" className="h-3.5 w-3.5" /> {project.client.company || project.client.name}
              </Link>
            ) : (
              <span>No client linked</span>
            )}
            <StatusBadge status={PAYMENT_STATUS_TONE[project.payment_status]} label={PAYMENT_STATUS_LABELS[project.payment_status]} />
            {late && (
              <span className="inline-flex items-center gap-1 font-medium text-red-700">
                <StudioIcon name="AlertTriangle" className="h-3.5 w-3.5" /> Past deadline by {Math.abs(daysLeft!)} day{Math.abs(daysLeft!) === 1 ? "" : "s"}
              </span>
            )}
          </span>
        }
        actions={<ProjectStatusSelect key={project.status} projectId={project.id} status={project.status} />}
      />

      {showSync && (
        <Notice tone="warning" title={`Payments suggest “${PAYMENT_STATUS_LABELS[suggested]}”`} className="mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              The project is marked “{PAYMENT_STATUS_LABELS[project.payment_status]}”, but its payment schedule says otherwise (for example, a payment became
              overdue overnight).
            </span>
            <ActionButton action={syncProjectPaymentStatus.bind(null, project.id)} size="sm">
              Update payment status
            </ActionButton>
          </div>
        </Notice>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard label="Budget" icon="Briefcase" value={budget > 0 ? formatCurrency(budget, cur) : "—"} hint={budget > 0 ? undefined : "No budget set"} />
        <StatCard label="Paid" icon="Wallet" value={formatCurrency(paid, cur)} hint={budget > 0 ? `${formatPercent(safeRatio(paid, budget), 0)} of budget` : undefined} />
        <StatCard label="Scheduled" icon="CalendarClock" value={formatCurrency(fin.scheduled_total, cur)} hint="Pending + overdue" />
        <StatCard label="Overdue" icon="AlertTriangle" value={formatCurrency(fin.overdue_total, cur)} hint={toNumber(fin.overdue_total) > 0 ? "Follow up with the client" : "Nothing overdue"} />
        <StatCard label="Outstanding" icon="DollarSign" value={formatCurrency(fin.outstanding, cur)} hint="Budget − paid" />
      </div>
      {budget > 0 && (
        <div className="mb-6">
          <div className="mb-1.5 flex justify-between text-xs text-zinc-600">
            <span>Paid of budget</span>
            <span className="tabular-nums">
              {formatCurrency(paid, cur)} / {formatCurrency(budget, cur)}
            </span>
          </div>
          <Meter value={paid} max={budget} tone="green" className="h-2" />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          {/* Milestones */}
          <Card>
            <CardHeader
              title="Milestones"
              description={milestones.length ? `${completedMilestones} of ${milestones.length} completed` : "Break the project into deliverables with due dates."}
            />
            {milestones.length > 0 && (
              <ol className="divide-y divide-zinc-100">
                {milestones.map((m, index) => {
                  const done = Boolean(m.completed_at);
                  const overdue = !done && isPastDate(m.due_date, today);
                  return (
                    <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                      <ActionButton
                        action={setMilestoneCompleted.bind(null, m.id, !done)}
                        variant="ghost"
                        size="icon"
                        className={cn("h-7 w-7 rounded-full border", done ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-zinc-300 text-zinc-400")}
                        title={done ? `Reopen milestone ${m.title}` : `Mark milestone ${m.title} complete`}
                      >
                        <StudioIcon name="Check" className="h-3.5 w-3.5" />
                      </ActionButton>
                      <div className="min-w-0 flex-1">
                        <p className={cn("text-sm", done ? "text-zinc-500 line-through" : "text-zinc-900")}>{m.title}</p>
                        <p className={cn("flex items-center gap-1 text-xs", overdue ? "font-medium text-red-700" : "text-zinc-500")}>
                          {overdue && <StudioIcon name="AlertTriangle" className="h-3 w-3" />}
                          {done
                            ? `Completed ${formatDate(m.completed_at)}`
                            : m.due_date
                              ? `${overdue ? "Overdue · due" : "Due"} ${formatDate(m.due_date)}`
                              : "No due date"}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <ActionButton action={moveMilestone.bind(null, m.id, "up")} variant="ghost" size="icon" className="h-7 w-7" disabled={index === 0} title={`Move ${m.title} up`}>
                          <StudioIcon name="ArrowUp" className="h-3.5 w-3.5" />
                        </ActionButton>
                        <ActionButton
                          action={moveMilestone.bind(null, m.id, "down")}
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={index === milestones.length - 1}
                          title={`Move ${m.title} down`}
                        >
                          <StudioIcon name="ArrowDown" className="h-3.5 w-3.5" />
                        </ActionButton>
                        <EditMilestoneButton action={updateMilestone.bind(null, m.id)} milestone={m} />
                        <ActionButton
                          action={deleteMilestone.bind(null, m.id)}
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-zinc-400 hover:text-red-600"
                          confirm={`Delete the milestone “${m.title}”?`}
                          title={`Delete milestone ${m.title}`}
                        >
                          <StudioIcon name="Trash2" className="h-3.5 w-3.5" />
                        </ActionButton>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            <div className={cn("px-5 py-4", milestones.length > 0 && "border-t border-zinc-100")}>
              <AddMilestoneForm action={addMilestone.bind(null, project.id)} />
            </div>
          </Card>

          {/* Payments */}
          <Card>
            <CardHeader
              title="Payments"
              description={`Payment schedule in ${cur}. Totals above come from these records.`}
              actions={<NewPaymentButton action={addPayment.bind(null, project.id)} currency={cur} />}
            />
            {payments.length === 0 ? (
              <EmptyState
                icon="Wallet"
                title="No payments recorded"
                description="Add scheduled instalments (deposit, milestones, final) or payments already received. Overdue reminders are sent automatically."
              />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH align="right">Amount</TH>
                    <TH>Status</TH>
                    <TH>Due</TH>
                    <TH>Paid on</TH>
                    <TH>Method / reference</TH>
                    <TH>
                      <span className="sr-only">Actions</span>
                    </TH>
                  </tr>
                </THead>
                <TBody>
                  {payments.map((pay) => (
                    <TR key={pay.id}>
                      <TD align="right" className="font-medium text-zinc-900">
                        {formatCurrency(pay.amount, pay.currency)}
                      </TD>
                      <TD>
                        <StatusBadge status={pay.status} label={PAYMENT_RECORD_LABELS[pay.status]} />
                      </TD>
                      <TD className="whitespace-nowrap text-xs">
                        {pay.due_date ? (
                          <span className={pay.status === "overdue" ? "inline-flex items-center gap-1 font-medium text-red-700" : "text-zinc-600"}>
                            {pay.status === "overdue" && <StudioIcon name="AlertTriangle" className="h-3.5 w-3.5" />}
                            {formatDate(pay.due_date)}
                          </span>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </TD>
                      <TD className="whitespace-nowrap text-xs text-zinc-600" title={pay.paid_at ? formatDateTime(pay.paid_at) : undefined}>
                        {pay.paid_at ? formatDate(pay.paid_at) : <span className="text-zinc-400">—</span>}
                      </TD>
                      <TD className="max-w-48 text-xs text-zinc-600">
                        <span className="block truncate">{[pay.method, pay.reference].filter(Boolean).join(" · ") || "—"}</span>
                        {pay.notes && <span className="block truncate text-zinc-400">{pay.notes}</span>}
                      </TD>
                      <TD>
                        <div className="flex items-center justify-end gap-0.5">
                          {(pay.status === "pending" || pay.status === "overdue") && (
                            <ActionButton
                              action={markPaymentPaid.bind(null, pay.id)}
                              size="sm"
                              variant="outline"
                              className="mr-1 h-7 px-2 text-xs"
                              title={`Mark ${formatCurrency(pay.amount, pay.currency)} as paid today`}
                            >
                              <StudioIcon name="CheckCircle2" className="h-3.5 w-3.5" /> Mark paid
                            </ActionButton>
                          )}
                          <EditPaymentButton action={updatePayment.bind(null, pay.id)} payment={pay} />
                          <ActionButton
                            action={deletePayment.bind(null, pay.id)}
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-zinc-400 hover:text-red-600"
                            confirm={`Delete this ${formatCurrency(pay.amount, pay.currency)} payment?`}
                            title={`Delete payment of ${formatCurrency(pay.amount, pay.currency)}`}
                          >
                            <StudioIcon name="Trash2" className="h-3.5 w-3.5" />
                          </ActionButton>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>

          <Card>
            <CardHeader title="Edit project" />
            <CardBody>
              <ProjectForm key={project.updated_at} action={updateProject.bind(null, project.id)} project={project} clients={clients} submitLabel="Save project" full />
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <KeyValue
                className="sm:grid-cols-1"
                items={[
                  {
                    label: "Client",
                    value: project.client ? (
                      <Link href={`/studio/business/clients/${project.client.id}`} className="hover:text-studio">
                        {project.client.name}
                        {project.client.company ? ` · ${project.client.company}` : ""}
                      </Link>
                    ) : null,
                  },
                  { label: "Category", value: project.category },
                  { label: "Start date", value: project.start_date ? formatDate(project.start_date) : null },
                  {
                    label: "Deadline",
                    value: project.deadline ? (
                      <span className={late ? "inline-flex items-center gap-1 font-medium text-red-700" : undefined}>
                        {late && <StudioIcon name="AlertTriangle" className="h-3.5 w-3.5" />}
                        {formatDate(project.deadline)}
                        {isOpen && daysLeft !== null && (
                          <span className={late ? "" : "text-zinc-500"}>
                            {" "}
                            · {late ? `${Math.abs(daysLeft)}d overdue` : daysLeft === 0 ? "due today" : `${daysLeft}d left`}
                          </span>
                        )}
                      </span>
                    ) : null,
                  },
                  { label: "Completed", value: project.completed_at ? formatDate(project.completed_at) : null },
                  {
                    label: "Technologies",
                    value: project.technologies.length ? (
                      <span className="flex flex-wrap gap-1">
                        {project.technologies.map((t) => (
                          <Badge key={t}>{t}</Badge>
                        ))}
                      </span>
                    ) : null,
                  },
                  {
                    label: "Links",
                    value:
                      repo || prod ? (
                        <span className="flex flex-col gap-1">
                          {prod && (
                            <a href={prod} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all hover:text-studio">
                              <StudioIcon name="Globe" className="h-3.5 w-3.5 shrink-0" /> Production
                            </a>
                          )}
                          {repo && (
                            <a href={repo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all hover:text-studio">
                              <StudioIcon name="Code2" className="h-3.5 w-3.5 shrink-0" /> Repository
                            </a>
                          )}
                        </span>
                      ) : null,
                  },
                  { label: "Description", value: project.description ? <span className="whitespace-pre-wrap text-[13px]">{project.description}</span> : null },
                  {
                    label: "Internal notes",
                    value: project.internal_notes ? <span className="whitespace-pre-wrap text-[13px] text-zinc-700">{project.internal_notes}</span> : null,
                  },
                ]}
              />
            </CardBody>
          </Card>

          <FollowUpsPanel followUps={followUps} link={{ project_id: project.id, client_id: project.client_id }} />

          <Card>
            <CardHeader title="Delete project" description="Its milestones, payments and follow-ups are deleted with it and its revenue disappears from reports." />
            <CardBody>
              <ActionButton
                action={deleteProject.bind(null, project.id)}
                variant="danger"
                size="sm"
                confirm={`Delete “${project.name}” with its ${milestones.length} milestone(s) and ${payments.length} payment(s)? This cannot be undone.`}
              >
                <StudioIcon name="Trash2" className="h-4 w-4" /> Delete project
              </ActionButton>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
