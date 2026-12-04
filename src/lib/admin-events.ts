import { EventEmitter } from "events";

export interface AdminInquiryNotificationPayload {
  id: string;
  title: string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt: string;
  meta: {
    enquiryId: string;
    enquiryNumber: string;
    customerName: string;
    customerPhone: string;
    venueName: string;
    eventType: string;
    eventDate: string;
    submittedAt: string;
  };
}

declare global {
  // eslint-disable-next-line no-var
  var __venuzaAdminBus: EventEmitter | undefined;
}

const adminEventBus: EventEmitter =
  globalThis.__venuzaAdminBus || new EventEmitter();

adminEventBus.setMaxListeners(100);

if (!globalThis.__venuzaAdminBus) {
  globalThis.__venuzaAdminBus = adminEventBus;
}

export const ADMIN_INQUIRY_EVENT = "admin:new_enquiry";

export function emitAdminInquiryNotification(
  payload: AdminInquiryNotificationPayload
) {
  adminEventBus.emit(ADMIN_INQUIRY_EVENT, payload);
}

export function subscribeAdminInquiryNotifications(
  listener: (payload: AdminInquiryNotificationPayload) => void
) {
  adminEventBus.on(ADMIN_INQUIRY_EVENT, listener);
  return () => {
    adminEventBus.off(ADMIN_INQUIRY_EVENT, listener);
  };
}
