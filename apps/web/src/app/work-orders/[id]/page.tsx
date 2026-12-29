'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { WorkOrderDetail } from '@aiopsxpert/api-client';
import { useAuth } from '@/context/AuthContext';
import { woClient, auditClient } from '@/lib/api';
import { readAnswer } from '@/lib/calibration-schedule-form';
import { readWorkOrderFailure, type WorkOrderFailure } from '@/lib/work-order-load';
import { AuditTimeline, type AuditLogDto } from '@/components/audit/AuditTimeline';
import { TravelLogPanel } from '@/components/field-service/TravelLogPanel';
import { WorkOrderStatus, WoTaskStatus, WorkOrderPriority, WorkOrderType } from '@aiopsxpert/domain';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  ChevronLeft,
  RefreshCcw,
  UserPlus,
  CheckCircle2,
  Clock,
  AlertCircle,
  Play,
  Pause,
  AlertTriangle,
  History,
  MoreVertical,
  ClipboardList,
  Star,
  RotateCcw,
  Camera,
  MessageSquare,
  Shuffle,
} from 'lucide-react';
import { ReassignModal } from '@/components/reassign/ReassignModal';

/** The API saves the audit entries of a work order under exactly this name. */
const WORK_ORDER_AUDIT_ENTITY_TYPE = 'WORK_ORDER';

type LoadState = 'loading' | 'ready' | WorkOrderFailure;

export default function WorkOrderDetailPage() {
  const { id } = useParams<{ id: string }>()!;
  const router = useRouter();
  const tDetail = useTranslations('workOrderDetail');
  const tCommon = useTranslations('common');
  const { user, loading: signInLoading } = useAuth();

  const [workOrder, setWorkOrder] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  /** Undefined when the entries could not be loaded. */
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>();
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Review state
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [showReopenForm, setShowReopenForm] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  // Reassignment state
  const [reassignTask, setReassignTask] = useState<any>(null);

  /** Never fails: the page shows what went wrong. The work order that is on the page stays there until the answer is in. */
  const loadPage = useCallback(async () => {
    try {
      const [workOrderAnswer, savedLogs] = await Promise.all([woClient.getWorkOrder(id), loadAuditLogs(id)]);
      setWorkOrder(workOrderAnswer.data);
      setTasks(workOrderAnswer.data?.tasks ?? []);
      setAuditLogs(savedLogs);
      setLoadState('ready');
    } catch (error) {
      setLoadState(readWorkOrderFailure(error));
    }
  }, [id]);

  const openPage = useCallback(async () => {
    setLoadState('loading');
    await loadPage();
  }, [loadPage]);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  // A new token can belong to someone with other access, so it loads the page again.
  useEffect(() => {
    if (!signInLoading) void openPage();
  }, [signInLoading, user?.token, openPage]);

  const handleGenerateTasks = async () => {
    setActionLoading('generate');
    try {
      await woClient.generateTasks(id as string, { checklistCategoryId: 'breakdown-cat' });
      await loadPage();
    } catch (error) {
    } finally {
      setActionLoading(null);
    }
  };

  const handleAssignTask = async (taskId: string) => {
    setActionLoading(taskId);
    try {
      await woClient.assignTask(taskId, { supervisorTriggered: true });
      await loadPage();
    } catch (error) {
    } finally {
      setActionLoading(null);
    }
  };

  const handleApprove = async () => {
    setActionLoading('approve');
    try {
      await woClient.approveWorkOrder(id as string, { byUserId: 'supervisor-1', reason: 'Verified by supervisor' });
      await loadPage();
    } catch (error) {
    } finally {
      setActionLoading(null);
    }
  };

  const handleSubmitReview = async () => {
    if (reviewRating === 0) return;
    setActionLoading('review');
    try {
      await woClient.reviewWorkOrder(id as string, {
        byUserId: 'supervisor-1',
        rating: reviewRating,
        reviewComment: reviewComment || undefined,
      });
      await loadPage();
    } catch (error) {
    } finally {
      setActionLoading(null);
    }
  };

  const handleReopen = async () => {
    if (!reopenReason) return;
    setActionLoading('reopen');
    try {
      await woClient.reopenWorkOrder(id as string, {
        byUserId: 'supervisor-1',
        reason: reopenReason,
      });
      await loadPage();
      setShowReopenForm(false);
      setReopenReason('');
    } catch (error) {
    } finally {
      setActionLoading(null);
    }
  };

  if (loadState === 'loading') {
    return (
      <div role="status" className="flex items-center justify-center min-h-screen text-foreground">
        {tCommon('loading')}
      </div>
    );
  }
  if (loadState !== 'ready') {
    return (
      <div role="alert" className="flex flex-col items-center justify-center gap-4 min-h-screen px-4 text-center text-foreground">
        <p>{tDetail(loadState)}</p>
        {loadState === 'failed' && (
          <Button variant="outline" className="min-h-11" onClick={openPage}>
            {tDetail('retry')}
          </Button>
        )}
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
      case 'created':
        return <Badge className="bg-blue-500/10 text-blue-400 border-blue-500/20 uppercase text-[10px]">Open</Badge>;
      case 'assigned':
        return <Badge className="bg-violet-500/10 text-violet-400 border-violet-500/20 uppercase text-[10px]">Assigned</Badge>;
      case 'in_progress':
        return <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20 uppercase text-[10px]">In Progress</Badge>;
      case 'completed':
        return (
          <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 uppercase text-[10px]">Completed</Badge>
        );
      case 'approved':
        return <Badge className="bg-primary/10 text-primary border-primary/20 uppercase text-[10px]">Approved</Badge>;
      case 'reopened':
        return <Badge className="bg-orange-500/10 text-orange-400 border-orange-500/20 uppercase text-[10px]">Reopened</Badge>;
      default:
        return (
          <Badge variant="outline" className="uppercase text-[10px]">
            {status}
          </Badge>
        );
    }
  };

  return (
    <div className="page-container max-w-7xl mx-auto py-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="hover:bg-white/10">
            <ChevronLeft size={20} />
          </Button>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono text-muted-foreground">WO-#{id?.toString().slice(0, 8)}</span>
              {getStatusBadge(workOrder.status)}
            </div>
            <h1 className="text-3xl font-bold text-foreground font-heading tracking-tight">
              {workOrder.title || 'Work Order Detail'}
            </h1>
            {workOrder.description && <p className="text-sm text-muted-foreground mt-1">{workOrder.description}</p>}
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={loadPage} className="gap-2">
            <RefreshCcw size={16} className={actionLoading ? 'animate-spin' : ''} /> Refresh
          </Button>
          {workOrder.status === 'completed' && (
            <Button onClick={handleApprove} disabled={!!actionLoading} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
              <CheckCircle2 size={16} /> Approve Work
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <BreakdownReasonCard workOrder={workOrder} />

          {/* Completion Evidence Section */}
          {(workOrder.completionRemarks || workOrder.actualBreakdownReason || workOrder.completionPhotoUrls?.length > 0) && (
            <Card className="glass border-emerald-500/20 bg-emerald-500/5 overflow-hidden">
              <CardHeader className="bg-emerald-500/5 border-b border-emerald-500/10 py-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-500" />
                  <CardTitle className="text-lg text-foreground">Completion Evidence</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                {/* Free text, still accepted until the mobile app has the reason picker; shown as notes, so that it is not mistaken for the picked reason. */}
                {workOrder.actualBreakdownReason && (
                  <div className="p-4 bg-background rounded-xl border border-border">
                    <p className="text-[10px] uppercase text-muted-foreground mb-1">{tDetail('notes')}</p>
                    <p className="text-foreground text-sm leading-relaxed">{workOrder.actualBreakdownReason}</p>
                  </div>
                )}
                {workOrder.completionRemarks && (
                  <div className="p-4 bg-background rounded-xl border border-border">
                    <p className="text-[10px] uppercase text-muted-foreground mb-1 flex items-center gap-1">
                      <MessageSquare size={12} /> Mechanic&apos;s Remarks
                    </p>
                    <p className="text-foreground text-sm leading-relaxed">{workOrder.completionRemarks}</p>
                  </div>
                )}
                {workOrder.completionPhotoUrls?.length > 0 && (
                  <div className="p-4 bg-background rounded-xl border border-border">
                    <p className="text-[10px] uppercase text-muted-foreground mb-2 flex items-center gap-1">
                      <Camera size={12} /> Photos Attached
                    </p>
                    <div className="flex gap-2 flex-wrap">
                      {workOrder.completionPhotoUrls.map((url: string, i: number) => (
                        <div
                          key={i}
                          className="w-20 h-20 rounded-lg bg-white/10 border border-border flex items-center justify-center"
                        >
                          <Camera size={20} className="text-muted-foreground" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Review & Rating Section */}
          {(workOrder.status === 'completed' || workOrder.status === 'approved') && !workOrder.reviewRating && (
            <Card className="glass border-amber-500/20 bg-amber-500/5 overflow-hidden">
              <CardHeader className="bg-amber-500/5 border-b border-amber-500/10 py-4">
                <div className="flex items-center gap-2">
                  <Star size={18} className="text-amber-400" />
                  <CardTitle className="text-lg text-foreground">Rate & Review</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="flex gap-2 justify-center">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} onClick={() => setReviewRating(star)} className="p-1 hover:scale-125 transition-transform">
                      <Star
                        size={32}
                        className={star <= reviewRating ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground'}
                      />
                    </button>
                  ))}
                </div>
                {reviewRating > 0 && <p className="text-center text-amber-400 text-sm font-bold">{reviewRating}/5 stars</p>}
                <Input
                  placeholder="Any feedback for the mechanic... (optional)"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="bg-background border-border"
                />
                <div className="flex gap-3">
                  <Button
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 gap-2"
                    onClick={handleSubmitReview}
                    disabled={reviewRating === 0 || !!actionLoading}
                  >
                    <CheckCircle2 size={16} /> Approve & Submit Review
                  </Button>
                  <Button
                    variant="outline"
                    className="gap-2 border-orange-500/30 text-orange-400 hover:bg-orange-500/10"
                    onClick={() => setShowReopenForm(!showReopenForm)}
                  >
                    <RotateCcw size={16} /> Reopen
                  </Button>
                </div>

                {showReopenForm && (
                  <div className="p-4 mt-2 bg-rose-500/5 border border-rose-500/20 rounded-xl space-y-3">
                    <p className="text-sm text-rose-400 font-bold">This will send the work order back for rework.</p>
                    <Input
                      placeholder="Reason for reopening..."
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      className="bg-background border-rose-500/20"
                    />
                    <Button
                      className="w-full bg-rose-600 hover:bg-rose-700 gap-2"
                      onClick={handleReopen}
                      disabled={!reopenReason || !!actionLoading}
                    >
                      <RotateCcw size={16} /> Confirm Reopen
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Existing Review Display */}
          {workOrder.reviewRating && (
            <Card className="glass border-emerald-500/20 bg-emerald-500/5 overflow-hidden">
              <CardHeader className="py-4 border-b border-emerald-500/10">
                <div className="flex items-center gap-2">
                  <Star size={18} className="text-amber-400 fill-amber-400" />
                  <CardTitle className="text-lg text-foreground">Review</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="flex gap-1 mb-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={20}
                      className={star <= workOrder.reviewRating ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground'}
                    />
                  ))}
                  <span className="text-amber-400 font-bold ml-2">{workOrder.reviewRating}/5</span>
                </div>
                {workOrder.reviewComment && <p className="text-sm text-muted-foreground">{workOrder.reviewComment}</p>}
                <p className="text-[10px] text-muted-foreground mt-2">
                  Reviewed by {workOrder.reviewedBy} at {new Date(workOrder.reviewedAt).toLocaleString()}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Tasks Section */}
          <Card className="glass border-border overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-border flex flex-row items-center justify-between py-4">
              <div className="flex items-center gap-2">
                <ClipboardList size={18} className="text-primary" />
                <CardTitle className="text-lg text-foreground">Execution Tasks</CardTitle>
              </div>
              {tasks.length === 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleGenerateTasks}
                  disabled={!!actionLoading}
                  className="text-xs text-primary hover:bg-primary/10"
                >
                  {actionLoading === 'generate' ? 'Generating...' : 'Auto-Generate Tasks'}
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {tasks.length === 0 ? (
                <div className="py-12 flex flex-col items-center text-center">
                  <div className="w-12 h-12 rounded-full bg-background flex items-center justify-center mb-4">
                    <AlertCircle className="text-muted-foreground" size={24} />
                  </div>
                  <p className="text-sm text-muted-foreground">No tasks generated for this work order yet.</p>
                  <Button variant="link" onClick={handleGenerateTasks} className="text-primary mt-2">
                    Initialize breakdown checklist
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {tasks.map((task, idx) => (
                    <div key={task.id} className="p-6 hover:bg-white/[0.01] transition-colors group">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-start gap-4">
                          <div className="w-8 h-8 rounded-lg bg-background flex items-center justify-center text-xs font-bold border border-border group-hover:bg-primary/20 transition-colors">
                            {idx + 1}
                          </div>
                          <div>
                            <p className="text-base font-bold text-foreground mb-1">{task.name}</p>
                            <p className="text-xs text-muted-foreground line-clamp-1 max-w-md">{task.description}</p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          {task.status === 'assigned' && (
                            <Badge variant="secondary" className="text-[9px] uppercase">
                              Assigned
                            </Badge>
                          )}
                          {task.status === 'in_progress' && (
                            <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 text-[9px] uppercase animate-pulse">
                              Running
                            </Badge>
                          )}
                          {task.status === 'completed' && (
                            <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[9px] uppercase">
                              Done
                            </Badge>
                          )}
                          {task.status === 'waiting_for_parts' && (
                            <Badge className="bg-violet-500/10 text-violet-500 border-violet-500/20 text-[9px] uppercase">
                              Waiting Parts
                            </Badge>
                          )}
                          {task.status === 'unable_to_fix' && (
                            <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20 text-[9px] uppercase">Unable</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex items-center gap-6">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Clock size={14} className="text-primary" />
                            SLA: {task.slaMinutes}m
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <AlertTriangle size={14} className={task.slaBreached ? 'text-rose-500' : 'text-emerald-500'} />
                            {task.slaBreached ? 'Breached' : 'Within SLA'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {(task.status === 'assigned' ||
                            task.status === 'in_progress' ||
                            task.status === 'waiting_for_parts') && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-[10px] font-bold uppercase text-amber-400 hover:bg-amber-500/10"
                              onClick={() => setReassignTask(task)}
                            >
                              <Shuffle size={14} className="mr-1" /> Reassign
                            </Button>
                          )}
                          {task.status === 'assigned' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-[10px] font-bold uppercase text-primary hover:bg-primary/10"
                              onClick={() => handleAssignTask(task.id)}
                            >
                              <UserPlus size={14} className="mr-2" /> Dispatch
                            </Button>
                          )}
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground">
                            <MoreVertical size={14} />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Travel & GPS Trail */}
          <TravelLogPanel workOrderId={String(id)} />

          {/* Activity Timeline */}
          <Card className="glass border-border">
            <CardHeader className="py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <History size={18} className="text-primary" />
                <CardTitle className="text-lg text-foreground">Activity Timeline</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {auditLogs ? (
                <AuditTimeline logs={auditLogs} />
              ) : (
                <p role="alert" className="text-sm text-foreground">
                  {tDetail('timelineFailed')}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-8">
          <Card className="glass border-border bg-primary/5">
            <CardHeader>
              <CardTitle className="text-sm font-bold uppercase tracking-widest text-primary">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground mb-1">Priority</p>
                  <p className={`text-sm font-bold ${workOrder.priority === 'critical' ? 'text-rose-500' : 'text-foreground'}`}>
                    {workOrder.priority?.toUpperCase()}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground mb-1">Progress</p>
                  <p className="text-sm font-bold text-foreground">{workOrder.progressPercentage}%</p>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-[10px] uppercase text-muted-foreground">Created By</p>
                <p className="text-sm text-foreground font-medium">{workOrder.createdBy}</p>
              </div>
              <div className="space-y-2">
                <p className="text-[10px] uppercase text-muted-foreground">Type</p>
                <Badge variant="outline" className="text-[10px] bg-background uppercase">
                  {workOrder.type}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card className="glass border-border">
            <CardHeader>
              <CardTitle className="text-sm font-bold uppercase tracking-widest text-foreground">Metrics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-background rounded-xl border border-border space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-muted-foreground">Total Tasks</span>
                  <span className="text-xs font-bold text-foreground">{tasks.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-muted-foreground">Completed</span>
                  <span className="text-xs font-bold text-emerald-400">
                    {tasks.filter((t) => t.status === 'completed').length}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-muted-foreground">SLA Breaches</span>
                  <span className="text-xs font-bold text-rose-400">{tasks.filter((t) => t.slaBreached).length}</span>
                </div>
                <div className="w-full bg-background h-1.5 rounded-full overflow-hidden mt-2">
                  <div
                    className="bg-emerald-500 h-full transition-all duration-500"
                    style={{ width: `${workOrder.progressPercentage}%` }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      {/* Reassign Modal */}
      {reassignTask && (
        <ReassignModal
          isOpen={true}
          onClose={() => setReassignTask(null)}
          taskId={reassignTask.id}
          taskName={reassignTask.name}
          currentVersion={reassignTask.version || 0}
          assignedRole={reassignTask.assignedRole || ''}
          onReassigned={() => {
            setReassignTask(null);
            void loadPage();
          }}
        />
      )}
    </div>
  );
}

/** A failed load of the history must not hide the work order: undefined makes the timeline say so. */
async function loadAuditLogs(workOrderId: string): Promise<AuditLogDto[] | undefined> {
  try {
    return readAnswer<AuditLogDto[]>(await auditClient.getEntityLogs(WORK_ORDER_AUDIT_ENTITY_TYPE, workOrderId));
  } catch {
    return undefined;
  }
}

/** The reason picked from the tenant's list; it can be there before the work is completed. Only breakdowns have one. */
function BreakdownReasonCard({ workOrder }: { workOrder: WorkOrderDetail }) {
  const t = useTranslations('workOrderDetail');
  if (workOrder.type !== WorkOrderType.Breakdown) return null;

  return (
    <Card className="glass border-border">
      <CardContent className="p-6">
        <h2 className="text-sm text-muted-foreground mb-1">{t('breakdownReason')}</h2>
        <p className="text-foreground font-bold text-lg [overflow-wrap:anywhere]">
          {workOrder.breakdownReasonName ?? t('unspecified')}
        </p>
      </CardContent>
    </Card>
  );
}
