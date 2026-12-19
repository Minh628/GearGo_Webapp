/**
 * chatbotApi.ts - API khách hàng kết nối Backend Proxy Chatbot (POST /api/chatbot/messages).
 * Khớp contract ChatMessageRequest / ChatMessageResponse ở backend/Models/DTOs/Chatbot/ChatbotDTOs.cs.
 */

import { apiClient } from "../apiClient";
import { unwrapResult } from "./apiHelpers";

export interface ChatMessageRequest {
  sessionId: string;
  message: string;
}

export interface ChatProductCardDto {
  maSanPham: number;
  tenSanPham: string;
  giaThueNgay: number;
  tienCoc: number;
  hinhAnh: string;
  duongDan: string;
}

export interface ChatMessageResponse {
  reply: string;
  quickReplies: string[];
  products: ChatProductCardDto[];
  fallback: boolean;
}

/**
 * Gửi tin nhắn tư vấn tới Backend Proxy Chatbot.
 * Chỉ gửi đúng 2 trường allowlist (sessionId, message) theo thiết kế bảo mật TASK-05.
 */
export async function sendChatMessage(
  req: ChatMessageRequest
): Promise<ChatMessageResponse> {
  const { data } = await apiClient.post<ChatMessageResponse>("/api/chatbot/messages", {
    sessionId: req.sessionId,
    message: req.message,
  });
  return unwrapResult<ChatMessageResponse>(data);
}
