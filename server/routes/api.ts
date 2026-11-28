import { Router } from 'express';
import { validateOrderPricing, validateOrderTransition } from '../controllers/orderController.ts';
import { validateReservationRequest } from '../controllers/reservationController.ts';
import { verifyFirebaseToken, type AuthenticatedRequest } from '../middleware/auth.ts';

const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'FoodEase API',
    time: new Date().toISOString(),
  });
});

apiRouter.post('/auth/verify', verifyFirebaseToken, (req: AuthenticatedRequest, res) => {
  res.status(200).json({
    authenticated: true,
    user: req.authUser,
  });
});

apiRouter.post('/orders/validate', verifyFirebaseToken, validateOrderPricing);
apiRouter.post('/orders/transition-check', verifyFirebaseToken, validateOrderTransition);
apiRouter.post('/reservations/validate', verifyFirebaseToken, validateReservationRequest);

apiRouter.use((_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

export default apiRouter;
