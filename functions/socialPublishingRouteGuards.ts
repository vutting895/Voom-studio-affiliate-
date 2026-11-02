import { socialWorkflowDisabled } from "./socialPublishingGuard.ts";

type ResponseLike = {
  status(code: number): ResponseLike;
  json(payload: unknown): unknown;
};

/** The legacy publish endpoint is closed for every request shape, including post_id and project_id. */
export function rejectAllPublishPost(_req: unknown, res: ResponseLike) {
  return res.status(409).json(socialWorkflowDisabled());
}

export function rejectDirectPublishDuePosts(
  _req: unknown,
  res: ResponseLike,
) {
  return res.status(409).json(socialWorkflowDisabled());
}

export function createPublishWorkflowControlHandler(
  getWorkflow: () => Record<string, unknown>,
  disableWorkflow: () => void,
) {
  return (req: { body?: any }, res: ResponseLike) => {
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
