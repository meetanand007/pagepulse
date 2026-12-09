import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { closePool } from '../src/db/pool';
import { executeStatement } from '../src/db/query';

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'PagePulse@123';

describe('Categories, Authors, Books (Archiving), and Copies API', () => {
  let adminToken = '';
  let librarianToken = '';
  let studentToken = '';

  const createdCopyIds: number[] = [];
  const createdBookIds: number[] = [];
  const createdAuthorIds: number[] = [];
  const createdCategoryIds: number[] = [];

  beforeAll(async () => {
    const [adminRes, libRes, stuRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({
        email: 'admin@pagepulse.edu',
        password: DEMO_PASSWORD,
      }),
      request(app).post('/api/v1/auth/login').send({
        email: 'rajesh.lib@pagepulse.edu',
        password: DEMO_PASSWORD,
      }),
      request(app).post('/api/v1/auth/login').send({
        email: 'aarav.s@pagepulse.edu',
        password: DEMO_PASSWORD,
      }),
    ]);

    adminToken = adminRes.body.data.token as string;
    librarianToken = libRes.body.data.token as string;
    studentToken = stuRes.body.data.token as string;
  });

  afterAll(async () => {
    for (const copyId of createdCopyIds) {
      await executeStatement('DELETE FROM book_copies WHERE copy_id = ?', [copyId]);
    }
    for (const bookId of createdBookIds) {
      await executeStatement('DELETE FROM book_authors WHERE book_id = ?', [bookId]);
      await executeStatement('DELETE FROM books WHERE book_id = ?', [bookId]);
    }
    for (const authorId of createdAuthorIds) {
      await executeStatement('DELETE FROM authors WHERE author_id = ?', [authorId]);
    }
    for (const categoryId of createdCategoryIds) {
      await executeStatement('DELETE FROM categories WHERE category_id = ?', [categoryId]);
    }
    await closePool();
  });

  it('enforces category/author CRUD and admin-only unreferenced category delete', async () => {
    const suffix = Date.now();

    // Student cannot create category
    const stuCatRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ categoryName: `Student Cat ${suffix}` });
    expect(stuCatRes.status).toBe(403);

    // Librarian creates and updates category + author
    const catRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ categoryName: `Test Category ${suffix}`, description: 'Temp test category' });
    expect(catRes.status).toBe(201);
    const categoryId = catRes.body.data.category.categoryId as number;
    createdCategoryIds.push(categoryId);

    const catUpdate = await request(app)
      .patch(`/api/v1/categories/${categoryId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ description: 'Updated test category' });
    expect(catUpdate.status).toBe(200);
    expect(catUpdate.body.data.category.description).toBe('Updated test category');

    // Librarian cannot delete category (admin-only)
    const libDeleteCat = await request(app)
      .delete(`/api/v1/categories/${categoryId}`)
      .set('Authorization', `Bearer ${librarianToken}`);
    expect(libDeleteCat.status).toBe(403);

    // Admin cannot delete referenced category 1
    const adminDeleteReferenced = await request(app)
      .delete('/api/v1/categories/1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDeleteReferenced.status).toBe(409);

    // Admin deletes unreferenced category
    const adminDeleteUnref = await request(app)
      .delete(`/api/v1/categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDeleteUnref.status).toBe(200);
    createdCategoryIds.pop();

    // Author create & update
    const authRes = await request(app)
      .post('/api/v1/authors')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ authorName: `Test Author ${suffix}` });
    expect(authRes.status).toBe(201);
    const authorId = authRes.body.data.author.authorId as number;
    createdAuthorIds.push(authorId);

    const authPatch = await request(app)
      .patch(`/api/v1/authors/${authorId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ authorName: `Updated Author ${suffix}` });
    expect(authPatch.status).toBe(200);
    expect(authPatch.body.data.author.authorName).toBe(`Updated Author ${suffix}`);
  });

  it('creates books, blocks hard delete when copies exist, supports archive/restore, and protects issued copies', async () => {
    const suffix = Date.now();

    // Create book with 0 copies first, verify clean hard delete works
    const tempBookRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({
        isbn: `978-${String(suffix).slice(-9)}`,
        title: `Deletable Book ${suffix}`,
        categoryId: 1,
        authorIds: [1],
      });
    expect(tempBookRes.status).toBe(201);
    const tempBookId = tempBookRes.body.data.book.bookId as number;
    createdBookIds.push(tempBookId);

    const hardDeleteEmpty = await request(app)
      .delete(`/api/v1/books/${tempBookId}`)
      .set('Authorization', `Bearer ${librarianToken}`);
    expect(hardDeleteEmpty.status).toBe(200);
    createdBookIds.pop();

    // Create book + copy
    const bookRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({
        isbn: `979-${String(suffix).slice(-9)}`,
        title: `Test Catalogue Book ${suffix}`,
        publisher: 'Test Press',
        publicationYear: 2024,
        categoryId: 2,
        authorIds: [1, 2],
      });
    expect(bookRes.status).toBe(201);
    const bookId = bookRes.body.data.book.bookId as number;
    createdBookIds.push(bookId);

    const copyRes = await request(app)
      .post(`/api/v1/books/${bookId}/copies`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ accessionNumber: `ACC-T-${suffix}`, status: 'available' });
    expect(copyRes.status).toBe(201);
    const copyId = copyRes.body.data.copy.copyId as number;
    createdCopyIds.push(copyId);

    // Hard delete blocked with 409 because copy exists
    const hardDeleteWithCopy = await request(app)
      .delete(`/api/v1/books/${bookId}`)
      .set('Authorization', `Bearer ${librarianToken}`);
    expect(hardDeleteWithCopy.status).toBe(409);
    expect(hardDeleteWithCopy.body.error.code).toBe('BOOK_HAS_COPIES');

    // Archive hides book from student catalogue
    const archiveRes = await request(app)
      .patch(`/api/v1/books/${bookId}/archive`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ isArchived: true });
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.book.isArchived).toBe(true);

    const stuGetArchived = await request(app)
      .get(`/api/v1/books/${bookId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(stuGetArchived.status).toBe(404);

    const staffGetArchived = await request(app)
      .get(`/api/v1/books?includeArchived=true&search=${encodeURIComponent(`Test Catalogue Book ${suffix}`)}`)
      .set('Authorization', `Bearer ${librarianToken}`);
    expect(staffGetArchived.status).toBe(200);
    expect(staffGetArchived.body.data.length).toBe(1);

    // Restore makes book visible to student again
    const restoreRes = await request(app)
      .patch(`/api/v1/books/${bookId}/archive`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ isArchived: false });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.book.isArchived).toBe(false);

    const stuGetRestored = await request(app)
      .get(`/api/v1/books/${bookId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(stuGetRestored.status).toBe(200);

    // Copy status update works for available -> maintenance, blocked for issued copy 2
    const patchCopy = await request(app)
      .patch(`/api/v1/copies/${copyId}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: 'maintenance' });
    expect(patchCopy.status).toBe(200);
    expect(patchCopy.body.data.copy.status).toBe('maintenance');

    const patchIssuedCopy = await request(app)
      .patch('/api/v1/copies/2/status')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: 'maintenance' });
    expect(patchIssuedCopy.status).toBe(409);
    expect(patchIssuedCopy.body.error.code).toBe('COPY_HAS_ACTIVE_LOAN');
  });
});
