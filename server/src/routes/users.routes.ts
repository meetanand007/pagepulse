import { Router } from 'express';
import {
  createUserController,
  listUsersController,
  updateUserStatusController,
} from '../controllers/users.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  createUserSchema,
  listUsersQuerySchema,
  updateUserStatusSchema,
  userIdParamSchema,
} from '../schemas/user.schema';

const router = Router();

router.use(authenticate, requireRole('admin'));

router.get('/', validate({ query: listUsersQuerySchema }), listUsersController);
router.post('/', validate({ body: createUserSchema }), createUserController);
router.patch(
  '/:id/status',
  validate({ params: userIdParamSchema, body: updateUserStatusSchema }),
  updateUserStatusController
);

export default router;
