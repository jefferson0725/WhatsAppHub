import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import hubspotRoutes from '../app/routes/hubspot.routes.js';
import authRoutes from '../app/routes/auth.routes.js';
import whatsappRoutes from '../app/routes/whatsapp.routes.js';
import connectionsRoutes from '../app/routes/connections.routes.js';
import logsRoutes from '../app/routes/logs.routes.js';


dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// CORS configurado para permitir cookies desde el frontend
const frontendOrigin = process.env.FRONTEND_URL || 'http://localhost:3001';
app.use(cors({ origin: frontendOrigin, credentials: true }));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/', hubspotRoutes);
app.use('/', authRoutes);
app.use('/', whatsappRoutes);
app.use('/', connectionsRoutes);
app.use('/', logsRoutes);


// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Error interno del servidor',
    message: err.message
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Endpoint no encontrado',
    path: req.originalUrl
  });
});


export default app;