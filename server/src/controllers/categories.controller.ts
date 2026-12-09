import type { NextFunction, Request, Response } from 'express';
import type { CreateCategoryInput, UpdateCategoryInput } from '../schemas/taxonomy.schema';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../services/categories.service';
import { sendSuccess } from '../utils/response';

export async function listCategoriesController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const categories = await listCategories();
    sendSuccess(res, categories, 200);
  } catch (error) {
    next(error);
  }
}

export async function createCategoryController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const category = await createCategory(req.body as CreateCategoryInput);
    sendSuccess(res, { category }, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateCategoryController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const category = await updateCategory(Number(req.params.id), req.body as UpdateCategoryInput);
    sendSuccess(res, { category }, 200);
  } catch (error) {
    next(error);
  }
}

export async function deleteCategoryController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deleteCategory(Number(req.params.id));
    sendSuccess(res, { message: 'Category deleted' }, 200);
  } catch (error) {
    next(error);
  }
}
