import { socialWorkflowDisabled } from "./socialPublishingGuard.ts";

type RequestLike = { body?: Record<string, unknown> };
type ResponseLike = {
  status(code: number): ResponseLike;
  json(payload: unknown): unknown;
};
type Next = () => void;

export function rejectBulkPublishPost(
  req: RequestLike,
  res: ResponseLike,
  next: Next,
) {
  if (req.body?.due_only || req.body?.run_due) {
    return res.status(409).json(socialWorkflowDisabled());
  }
  return next();
}

export function rejectDirectPublishDuePosts(
  _req: RequestLike,
  res: ResponseLike,
) {
  return res.status(409).json(socialWorkflowDisabled());
}

export function createPublishWorkflowControlHandler(
  getWorkflow: () => Record<string, unknown>,
  disableWorkflow: () => void,
) {
  return (req: RequestLike, res: ResponseLike) => {
    if (
      req.body?.enabled === true ||
      req.body?.run_now === true ||
      req.body?.force_all_queued === true
    ) {
      return res.status(409).json({
        ...socialWorkflowDisabled(),
        workflow: getWorkflow(),
      });
    }

    disableWorkflow();
    return res.status(200).json({
      ...socialWorkflowDisabled(),
      workflow: getWorkflow(),
    });
  };
}
