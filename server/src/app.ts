import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { corsOptions } from './config/cors';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import analyticsRoutes from './routes/analytics.routes';
import authRoutes from './routes/auth.routes';
import authorsRoutes from './routes/authors.routes';
import booksRoutes from './routes/books.routes';
import categoriesRoutes from './routes/categories.routes';
import copiesRoutes from './routes/copies.routes';
import healthRoutes from './routes/health.routes';
import loansRoutes from './routes/loans.routes';
import membersRoutes from './routes/members.routes';
import reportsRoutes from './routes/reports.routes';
import usersRoutes from './routes/users.routes';
import visitsRoutes from './routes/visits.routes';

const app = express();

if (env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/categories', categoriesRoutes);
app.use('/api/v1/authors', authorsRoutes);
app.use('/api/v1/books', booksRoutes);
app.use('/api/v1/copies', copiesRoutes);
app.use('/api/v1/members', membersRoutes);
app.use('/api/v1/loans', loansRoutes);
app.use('/api/v1/visits', visitsRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/reports', reportsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
