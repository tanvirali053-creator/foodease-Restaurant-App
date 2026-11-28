import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';

interface ValidateReservationBody {
  date?: string;
  timeSlot?: string;
  guests?: number;
  tableId?: string;
  tableCapacity?: number;
  tableActive?: boolean;
  existingSlotBooked?: boolean;
}

export function validateReservationRequest(req: AuthenticatedRequest, res: Response) {
  const body = (req.body || {}) as ValidateReservationBody;
  const { date, timeSlot, guests, tableId, tableCapacity, tableActive, existingSlotBooked } = body;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: 'Please select a valid reservation date (YYYY-MM-DD).' });
    return;
  }

  if (!timeSlot || typeof timeSlot !== 'string' || timeSlot.trim().length < 3) {
    res.status(400).json({ error: 'Please select a valid dining time slot.' });
    return;
  }

  if (!tableId || typeof tableId !== 'string') {
    res.status(400).json({ error: 'Please select a dining table.' });
    return;
  }

  if (tableActive === false) {
    res.status(400).json({ error: 'The selected table is currently unavailable.' });
    return;
  }

  const guestCount = Number(guests);
  const capacity = Number(tableCapacity ?? 0);
  if (!Number.isInteger(guestCount) || guestCount < 1) {
    res.status(400).json({ error: 'Party size must be at least 1 guest.' });
    return;
  }

  if (capacity > 0 && guestCount > capacity) {
    res.status(400).json({
      error: `Selected table seats up to ${capacity} guests. Please pick a larger table.`,
    });
    return;
  }

  if (existingSlotBooked) {
    res.status(409).json({
      error: 'This table is already reserved for the chosen date and time slot.',
    });
    return;
  }

  const slotKey = `${tableId}_${date}_${timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
  res.status(200).json({
    valid: true,
    slotId: slotKey,
    verifiedBy: req.authUser?.uid ?? 'server',
  });
}
