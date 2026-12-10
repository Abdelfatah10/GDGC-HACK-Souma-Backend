import { expireReservations } from '../modules/shopping/shopping.service.js';

export const runReservationExpiryJob = (now = new Date()) => expireReservations(undefined, now);

export default runReservationExpiryJob;
