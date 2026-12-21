require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const AppError = require('./utils/AppError');
const { sendSuccess } = require('./utils/response');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const companyRoutes = require('./routes/companyRoutes');
const experienceRoutes = require('./routes/experienceRoutes');
const bookmarkRoutes = require('./routes/bookmarkRoutes');
const profileRoutes = require('./routes/profileRoutes');

const app = express();

if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

app.use(helmet());

const allowedOrigin = process.env.CLIENT_URL
    ? process.env.CLIENT_URL.replace(/\/+$/, '')
    : null;

app.use(
    cors({
        origin: (origin, callback) => {
            // Allow non-browser clients (Postman, curl, server-to-server)
            if (!origin) {
                return callback(null, true);
            }

            if (allowedOrigin && origin.replace(/\/+$/, '') === allowedOrigin) {
                return callback(null, true);
            }

            return callback(new AppError('Not allowed by CORS', 403));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization']
    })
);

app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
    return sendSuccess(res, 200, 'TraceEX API is running.', { status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/experiences', experienceRoutes);
app.use('/api/bookmarks', bookmarkRoutes);
app.use('/api/profile', profileRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`TraceEX server running on port ${PORT}`);
    });
}

module.exports = app;
