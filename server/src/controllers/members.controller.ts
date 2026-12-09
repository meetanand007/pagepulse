import type { NextFunction, Request, Response } from 'express';
import type { ListMembersQuery } from '../schemas/circulation.schema';
import type { UpdateUserStatusInput } from '../schemas/user.schema';
import { getMemberById, listMembers, updateMemberStatus } from '../services/members.service';
import { sendPaginated, sendSuccess } from '../utils/response';

export async function listMembersController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListMembersQuery;
    const { items, meta } = await listMembers(query);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function getMemberController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const member = await getMemberById(Number(req.params.id));
    sendSuccess(res, { member }, 200);
  } catch (error) {
    next(error);
  }
}

export async function updateMemberStatusController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as UpdateUserStatusInput;
    const member = await updateMemberStatus(Number(req.params.id), body.isActive);
    sendSuccess(res, { member }, 200);
  } catch (error) {
    next(error);
  }
}
